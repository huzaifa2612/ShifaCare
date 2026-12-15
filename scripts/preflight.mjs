
import { existsSync } from 'node:fs';
import { scryptSync, timingSafeEqual } from 'node:crypto';
import pg from 'pg';
import { connectionOptions } from '../lib/connection.mjs';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');

let failed = 0;

const check = (ok, label) => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
  if (!ok) failed++;
};

const env = process.env;

check(
  (env.SESSION_SECRET || '').length >= 32,
  'Session secret configured'
);

check(
  (env.CLINIC_TODAY || '2026-12-15') === '2026-12-15' &&
  (env.CLINIC_TIME || '09:00') === '09:00',
  'Official demo clock'
);

let client;
let stage = 'Database configuration';

try {
  const url = new URL(env.DATABASE_URL || '');

  if (
    !['postgres:', 'postgresql:'].includes(url.protocol) ||
    !url.password ||
    /PROJECT|PASSWORD|HOST/i.test(url.hostname)
  ) {
    throw Object.assign(
      new Error('Invalid database configuration'),
      { code: 'INVALID_DB_CONFIG' }
    );
  }

  stage = 'Database connection';

  client = new pg.Client({
    ...connectionOptions(env.DATABASE_URL),
    connectionTimeoutMillis: 10000,
    query_timeout: 10000
  });

  await client.connect();

  console.log('INFO PostgreSQL connection successful');

  stage = 'Read-only transaction';

  await client.query('BEGIN READ ONLY');

  stage = 'Clinic schema verification';

  const { rows: [schema] } = await client.query(
    "select to_regnamespace('shifa') is not null as installed"
  );

  check(
    schema.installed,
    'Database connected; clinic schema exists'
  );

  if (schema.installed) {
    stage = 'Demo accounts verification';

    const { rows: users } = await client.query(
      'select id,email,role,password_hash from shifa.users'
    );

    for (const id of [
      'bilal',
      'usama',
      'rabia',
      'hira',
      'reception'
    ]) {
      const u = users.find(x => x.id === id);

      let valid = false;

      if (u) {
        const [salt, hash] = u.password_hash.split(':');
        const expected = Buffer.from(hash || '', 'hex');

        valid =
          expected.length === 64 &&
          timingSafeEqual(
            scryptSync('Demo123!', salt, 64),
            expected
          ) &&
          u.email === `${id}@shifacare.example` &&
          u.role === (
            id === 'reception' ? 'reception' : 'patient'
          );
      }

      check(valid, `${id} demo account and password hash`);
    }

    stage = 'Doctor schedules verification';

    const { rows: schedules } = await client.query(
      `select doctor_id, weekday,
       opens::text, closes::text
       from shifa.schedules
       order by doctor_id, weekday`
    );

    const expected = [
      ['amna', [2, 4], '11:00:00', '14:00:00'],
      ['kashif', [1, 3, 5], '15:00:00', '18:00:00'],
      ['nadia', [1, 2, 3, 4, 5], '10:00:00', '13:00:00']
    ].flatMap(
      ([doctor_id, days, opens, closes]) =>
        days.map(weekday => ({
          doctor_id,
          weekday,
          opens,
          closes
        }))
    );

    check(
      JSON.stringify(schedules) === JSON.stringify(expected),
      'All official doctor schedules'
    );

    stage = 'Double-booking constraint verification';

    const { rows: [index] } = await client.query(`
      select
        i.indisunique,
        i.indisvalid,
        pg_get_indexdef(i.indexrelid) def
      from pg_index i
      join pg_class c on c.oid = i.indexrelid
      join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'shifa'
      and c.relname = 'one_booked_slot'
    `);

    check(
      Boolean(
        index?.indisunique &&
        index?.indisvalid &&
        /doctor_id, starts_at/.test(index.def) &&
        /WHERE.*status.*BOOKED/.test(index.def)
      ),
      'Database unique active-slot constraint'
    );

    stage = 'Reset function verification';

    const { rows: [info] } = await client.query(`
      select
        to_regprocedure('shifa.restore_visits()')
        is not null as reset_ready,
        count(*)::int as booked
      from shifa.appointments
      where status = 'BOOKED'
    `);

    check(info.reset_ready, 'Reset seed function exists');

    stage = 'Appointment seed verification';

    const { rows: visits } = await client.query(`
      select
        patient_id,
        doctor_id,
        to_char(
          starts_at at time zone 'Asia/Karachi',
          'YYYY-MM-DD HH24:MI'
        ) as start,
        status
      from shifa.appointments
      order by patient_id
    `);

    const seed = [
      ['bilal', 'nadia', '2026-12-17 11:00'],
      ['rabia', 'amna', '2026-12-17 11:00'],
      ['usama', 'kashif', '2026-12-16 16:00']
    ];

    const initial =
      visits.length === 3 &&
      seed.every(
        ([p, d, s], i) =>
          visits[i].patient_id === p &&
          visits[i].doctor_id === d &&
          visits[i].start === s &&
          visits[i].status === 'BOOKED'
      );

    console.log(
      initial
        ? 'PASS Exact initial appointment seed'
        : 'INFO Appointments differ from seed; existing data preserved.'
    );
  }

  await client.query('ROLLBACK');

} catch (error) {

  // Report diagnostic information without exposing secrets.

  const rawCode = String(error?.code || error?.name || 'UNKNOWN');

  const errorCode = /^[A-Za-z0-9_]{1,64}$/.test(rawCode)
    ? rawCode
    : 'UNKNOWN';

  console.log('\n----- DATABASE DIAGNOSTICS -----');

  console.log('Failure stage:', stage);
  console.log('Database error code:', errorCode);

  const explanations = {
    INVALID_DB_CONFIG: 'Check DATABASE_URL in .env.local.',
    ERR_INVALID_URL: 'DATABASE_URL is missing or incorrectly formatted.',
    '28P01': 'Incorrect database username or password.',
    '28000': 'Database authorization failed.',
    ENOTFOUND: 'Database hostname or DNS resolution failed.',
    EAI_AGAIN: 'Temporary DNS resolution failure.',
    ETIMEDOUT: 'Database connection timed out.',
    ECONNREFUSED: 'Database connection refused.',
    ECONNRESET: 'Database connection unexpectedly closed.',
    ENETUNREACH: 'Database network is unreachable.',
    '42P01': 'Required database table does not exist.',
    '3F000': 'Required database schema does not exist.',
    '42501': 'Insufficient database permissions.',
    '53300': 'Database connection limit reached.',
    SELF_SIGNED_CERT_IN_CHAIN: 'SSL certificate trust issue.',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'SSL certificate trust issue.',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE: 'SSL certificate verification failed.',
    CERT_HAS_EXPIRED: 'SSL certificate has expired.'
  };

  console.log(
    'Possible cause:',
    explanations[errorCode] ||
    'Database connection or query failed. Further diagnosis required.'
  );

  console.log('No database records were modified.');
  console.log('--------------------------------\n');

  check(false, 'Database preflight failed');

} finally {
  if (client) {
    await client.end().catch(() => {});
  }
}

for (const name of ['GEMINI', 'OPENROUTER']) {
  check(
    Boolean(env[`${name}_API_KEY`]),
    `${name} API key present`
  );
}

if (process.argv.includes('--ai')) {

  for (const [name, url, model, key] of [
    [
      'Gemini',
      'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions',
      env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      env.GEMINI_API_KEY
    ],
    [
      'OpenRouter',
      'https://openrouter.ai/api/v1/chat/completions',
      env.OPENROUTER_MODEL || 'openrouter/free',
      env.OPENROUTER_API_KEY
    ]
  ]) {

    if (!key) continue;

    try {
      const response = await fetch(url, {
        method: 'POST',

        headers: {
          Authorization: `Bearer ${key}`,
          'Content-Type': 'application/json'
        },

        signal: AbortSignal.timeout(15000),

        body: JSON.stringify({
          model,

          messages: [
            {
              role: 'system',
              content: 'Extract the appointment intent. Return JSON only.'
            },
            {
              role: 'user',
              content: 'Parson busy hoon, Friday kar do.'
            }
          ],

          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'probe',
              strict: true,
              schema: {
                type: 'object',
                properties: {
                  intent: {
                    type: 'string',
                    enum: ['move', 'book', 'clarify']
                  },
                  date: {
                    type: 'string'
                  }
                },
                required: ['intent', 'date'],
                additionalProperties: false
              }
            }
          },

          temperature: 0
        })
      });

      if (!response.ok) {
        check(
          false,
          `${name} API (HTTP ${response.status})`
        );
        continue;
      }

      const data = await response.json();

      const value = JSON.parse(
        data.choices[0].message.content
      );

      check(
        value.intent === 'move' &&
        /fri/i.test(value.date),
        `${name} structured Roman Urdu intent smoke test`
      );

    } catch {
      check(
        false,
        `${name} API smoke test (timeout or incompatible response)`
      );
    }
  }

} else {
  console.log(
    'INFO Live AI not called; use npm run preflight -- --ai for two synthetic requests.'
  );
}

console.log(
  failed
    ? `${failed} check(s) need attention.`
    : 'All executed preflight checks passed.'
);

process.exitCode = failed ? 1 : 0;
