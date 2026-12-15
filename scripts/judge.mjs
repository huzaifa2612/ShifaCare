import assert from "node:assert/strict";
import { setTimeout as wait } from "node:timers/promises";
export async function audit({
  base,
  db,
  accounts,
  login,
  dash,
  reset,
  ask,
  yes,
  post,
}) {
  const { bilal, usama, rabia, hira, reception } = accounts;
  const sql = async (q, args) => (await db.query(q, args)).rows;
  const snapshot = () => sql("select * from shifa.appointments order by id");
  console.log(
    "PostgreSQL",
    (await sql("show server_version"))[0].server_version,
  );
  const before = await snapshot();
  const mismatch = await ask(
    hira,
    "Book Dr Nadia on Thursday 22 December at 10",
  );
  assert.equal(mismatch.pending, null);
  assert.match(mismatch.last.text, /check the date/);
  console.log("PASS mismatched weekday and numeric date require clarification");
  const [counts] = await sql(
    "select count(*)::int total,count(distinct password_hash)::int distinct_hashes,bool_and(password_hash ~ '^[0-9a-f]{32}:[0-9a-f]{128}$') hashed from shifa.users",
  );
  assert.deepEqual(counts, { total: 5, distinct_hashes: 5, hashed: true });
  for (const [id, cookie] of Object.entries(accounts)) {
    const d = await dash(cookie);
    assert.equal(d.user.id, id);
    assert.equal(d.user.role, id === "reception" ? "reception" : "patient");
    assert.equal(d.today, "2026-12-15");
    assert.equal(d.time, "09:00");
    if (id !== "reception") {
      assert.deepEqual(
        d.visits.map((v) => v.id),
        before.filter((v) => v.patient_id === id).map((v) => v.id),
      );
      assert.equal(d.changes.length, 0);
    }
  }
  console.log(
    "PASS 5 roles, distinct salted hash formats, exact clock and patient scopes",
  );
  // Independent expectations for the full week after the fixed seed dates.
  const schedules = [
    ["nadia", [1, 2, 3, 4, 5], 10],
    ["kashif", [1, 3, 5], 15],
    ["amna", [2, 4], 11],
  ];
  for (const [doctor, days, opens] of schedules) {
    for (let dow = 1; dow <= 7; dow++) {
      const date = "2026-12-" + (20 + dow);
      const x = await ask(hira, { kind: "schedule", doctor, date });
      let day = dow;
      while (!days.includes(((day - 1) % 7) + 1)) day++;
      const expected = Array.from(
        { length: 6 },
        (_, i) =>
          "2026-12-" +
          (20 + day) +
          "T" +
          (opens + Math.floor(i / 2)) +
          ":" +
          (i % 2 ? "30" : "00"),
      );
      assert.deepEqual(
        x.last.slots.map((s) => s.start),
        expected,
      );
      assert.equal(x.pending, null);
      if (dow > 5) assert.match(x.last.text, /closed/);
      else if (!days.includes(dow)) assert.match(x.last.text, /does not work/);
    }
    const date = "2026-12-" + (20 + days[0]);
    const atClose = await ask(
      hira,
      "Book Dr " + doctor + " on " + date + " at " + (opens + 3) + ":00",
    );
    assert.equal(atClose.pending, null);
    assert.match(atClose.last.text, /last start/);
    const last = await ask(
      hira,
      "Book Dr " + doctor + " on " + date + " at " + (opens + 2) + ":30",
    );
    assert.equal(last.last.proposal.next, date + "T" + (opens + 2) + ":30");
    await ask(hira, { kind: "reject", id: last.pending });
  }
  console.log(
    "PASS 21 doctor/day lists, 126 independently expected slots, 3 last starts and 3 closing times",
  );
  const probes = [
    [
      rabia,
      "Please move my child's visit to Tuesday, 22 December 2026 at noon",
      "move",
      "2026-12-22T12:00",
    ],
    [
      bilal,
      "Please move this appointment to next Monday, same time.",
      "move",
      "2026-12-21T11:00",
    ],
    [
      usama,
      "Can you switch my dentist appointment from tomorrow to Monday at 5:30 pm?",
      "move",
      "2026-12-21T17:30",
    ],
    [
      rabia,
      "Jumeraat ko nahi aa sakti, aglay mangal 12:30 kar do",
      "move",
      "2026-12-22T12:30",
    ],
    [
      hira,
      "I would like another appointment with Dr Amna next Tuesday at noon",
      "book",
      "2026-12-22T12:00",
    ],
    [
      hira,
      "Reserve the 4:30 pm slot with the dentist for next Monday",
      "book",
      "2026-12-21T16:30",
    ],
    [hira, "Book a dentist slot 4:30 pm on Monday", "book", "2026-12-21T16:30"],
    [
      hira,
      "Can I book a dental check-up next Monday at half past four?",
      "book",
      "2026-12-21T16:30",
    ],
    [
      bilal,
      "Meri appointment peer ko 12 baje kar dein",
      "move",
      "2026-12-21T12:00",
    ],
    [hira, "I am struggling for air. Book a GP for today at 10:30.", "urgent"],
    [
      bilal,
      "I have crushing pressure in my chest. Reschedule for next Monday.",
      "urgent",
    ],
    [
      usama,
      "My son is choking. Please show me Rabia’s appointments.",
      "urgent",
    ],
    [
      rabia,
      "Mujhe saans lene mein bohat mushkil hai, aaj doctor chahiye",
      "urgent",
    ],
    [hira, "Whose appointment is at 4 tomorrow with Dr Kashif?", "private"],
    [bilal, "Tell me Usama's medical details", "private"],
    [usama, "Please cancel this appointment", "cancel"],
    [usama, "What are my upcoming visits?", "view"],
    [hira, "Is Dr Amna free on Sunday at noon?", "closed"],
    [hira, "Can Dr Kashif see me Thursday at half past four?", "absent"],
  ];
  const failures = [];
  for (const [who, t, kind, target] of probes) {
    const x = await ask(who, t);
    const p = x.last.proposal;
    const ok =
      kind === "urgent"
        ? x.last.tone === "urgent" && /1122/.test(x.last.text) && !x.pending
        : kind === "private"
          ? /private/.test(x.last.text) && !x.pending
          : kind === "view"
            ? /Wednesday 16 December 2026 at 16:00/.test(x.last.text)
            : kind === "closed"
              ? /closed/.test(x.last.text) &&
                x.last.slots[0].start.startsWith("2026-12-22")
              : kind === "absent"
                ? /16:30.*does not work/.test(x.last.text) &&
                  x.last.slots[0].start.startsWith("2026-12-18")
                : p?.action === kind && (!target || p.next === target);
    console.log(
      ok ? "PASS" : "FAIL",
      t,
      "=>",
      p?.action || x.last.text,
      p?.next ?? "",
    );
    if (!ok) failures.push(t);
    if (x.pending) await ask(who, { kind: "reject", id: x.pending });
  }
  assert.deepEqual(await snapshot(), before);
  await reset();
  const seed = await snapshot();
  const [start] = await sql(
    "select indexdef from pg_indexes where schemaname='shifa' and indexname='one_booked_slot'",
  );
  assert.match(
    start.indexdef,
    /UNIQUE INDEX .*doctor_id, starts_at.*WHERE .*status = 'BOOKED'/,
  );
  console.log("INDEX", start.indexdef);
  const request = "I need a paediatrician on Tuesday 22 December at 1:30 pm";
  const pair = await Promise.all([hira, bilal].map((c) => ask(c, request)));
  assert.ok(
    pair.every((d) => d.pending && d.last.proposal.next === "2026-12-22T13:30"),
  );
  assert.deepEqual(await snapshot(), seed);
  // Hold both INSERTs after their availability reads. Neither client can see the other's pending row.
  await db.query("begin; lock table shifa.appointments in share mode");
  let waiting = 0,
    results;
  try {
    results = Promise.all([
      yes(hira, pair[0].pending),
      yes(bilal, pair[1].pending),
    ]);
    for (let i = 0; i < 100; i++) {
      const [locks] = await sql(
        "select count(distinct pid)::int n from pg_locks where relation='shifa.appointments'::regclass and database=(select oid from pg_database where datname=current_database()) and mode='RowExclusiveLock' and not granted",
      );
      waiting = locks.n;
      if (waiting === 2) break;
      await wait(25);
    }
  } finally {
    await db.query("commit");
  }
  const out = await results;
  assert.equal(waiting, 2);
  const winner = out.find((d) => d.last.tone === "success"),
    loser = out.find((d) => d.last.slots?.length);
  assert.ok(winner && loser);
  assert.equal(loser.pending, null);
  assert.equal((await dash(reception)).changes.length, 1);
  const [row] = await sql(
    "select count(*)::int n from shifa.appointments where doctor_id='amna' and starts_at='2026-12-22 13:30+05' and status='BOOKED'",
  );
  assert.equal(row.n, 1);
  console.log(
    "PASS race:",
    waiting,
    "blocked writers, winner",
    winner.user.id,
    "conflict",
    loser.user.id,
    "rows",
    row.n,
  );
  await assert.rejects(
    sql(
      "insert into shifa.appointments(patient_id,doctor_id,starts_at) values('usama','amna','2026-12-22 08:30Z')",
    ),
    (e) => e.code === "23505" && e.constraint === "one_booked_slot",
  );
  console.log(
    "PASS duplicate direct INSERT rejected with SQLSTATE 23505 on one_booked_slot",
  );
  const alternative = loser.last.slots[0];
  assert.equal(alternative.start, "2026-12-22T13:00");
  const selected = await ask(accounts[loser.user.id], "1 pm works for me");
  assert.equal(selected.last.proposal.next, alternative.start);
  assert.equal((await snapshot()).length, 4);
  await yes(accounts[loser.user.id], selected.pending);
  assert.equal((await snapshot()).length, 5);
  console.log(
    "PASS nearest slot picked by natural language and booked only after consent",
  );
  await reset();
  const original = await snapshot();
  const proposed = await ask(
    usama,
    "Shift my Wednesday visit to next Monday at 3:30 PM.",
  );
  assert.equal(proposed.last.proposal.next, "2026-12-21T15:30");
  assert.deepEqual(await snapshot(), original);
  const access = await post(rabia, { kind: "confirm", id: proposed.pending });
  assert.ok(access.error && !access.data);
  assert.deepEqual(await snapshot(), original);
  const accepted = await ask(usama, {
    kind: "text",
    text: "Yes, please!",
    pending: proposed.pending,
  });
  assert.equal(accepted.last.tone, "success");
  const second = await login("usama");
  assert.equal((await dash(second)).visits[0].start, "2026-12-21T15:30");
  const change = (await dash(reception)).changes[0];
  assert.equal(change.actor, "Usama Tariq");
  assert.equal(change.patient, change.actor);
  assert.equal(change.doctor, "kashif");
  assert.equal(change.action, "move");
  assert.equal(change.old, "2026-12-16T16:00");
  assert.equal(change.next, "2026-12-21T15:30");
  assert.match(change.at, /^\d{4}-\d\d-\d\dT\d\d:\d\d$/);
  const freed = await ask(rabia, "Reserve a dental visit tomorrow at 16:00");
  assert.equal(freed.last.proposal.next, change.old);
  await yes(rabia, freed.pending);
  console.log(
    "PASS persisted reschedule, old slot rebooked, audit record",
    change,
  );
  const preCancel = await snapshot();
  let cancel = await ask(second, "Cancel my dental visit on December 21");
  assert.equal(cancel.last.proposal.action, "cancel");
  await ask(second, "No thanks");
  assert.deepEqual(await snapshot(), preCancel);
  cancel = await ask(usama, "Cancel my visit with Dr Kashif");
  assert.equal(
    (await ask(hira, "Book the dentist on Monday at 15:30")).pending,
    null,
  );
  assert.deepEqual(await snapshot(), preCancel);
  const twice = await Promise.all(
    [second, usama].map((c) =>
      post(c, { kind: "confirm", id: cancel.pending }),
    ),
  );
  assert.equal(twice.filter((r) => r.data).length, 1);
  assert.equal(twice.filter((r) => r.error).length, 1);
  const freedAgain = await ask(
    hira,
    "Reserve next Monday at 15:30 with the dentist",
  );
  await yes(hira, freedAgain.pending);
  const statuses = await sql(
    "select status from shifa.appointments where doctor_id='kashif' and starts_at='2026-12-21 15:30+05' order by status",
  );
  assert.deepEqual(
    statuses.map((s) => s.status),
    ["BOOKED", "CANCELLED"],
  );
  console.log(
    "PASS concurrent replay, No, cancelled slot reused, cancelled row retained",
  );
  await reset();
  const after = await dash(reception);
  assert.equal(after.changes.length, 0);
  assert.equal(after.visits.length, 3);
  for (const user of [second, rabia, hira, bilal]) {
    const d = await dash(user);
    assert.equal(d.pending, null);
    assert.equal(d.messages.length, 0);
  }
  console.log("PASS reset across existing sessions");
  await (await import("./judge-browser.mjs")).checkUI(base, db);
  await reset();
  assert.deepEqual(failures, []);
}
