CREATE SCHEMA shifa;
REVOKE ALL ON SCHEMA shifa FROM PUBLIC;
SET LOCAL search_path = shifa, pg_catalog;

CREATE TABLE users(
 id text PRIMARY KEY,
 name text NOT NULL,
 email text UNIQUE NOT NULL,
 password_hash text NOT NULL,
 role text NOT NULL CHECK (role IN ('patient','reception'))
);
CREATE TABLE sessions(
 digest text PRIMARY KEY,
 user_id text NOT NULL REFERENCES users,
 expires_at timestamptz NOT NULL
);
CREATE TABLE doctors(
 id text PRIMARY KEY,
 name text NOT NULL,
 speciality text NOT NULL
);
CREATE TABLE schedules(
 doctor_id text REFERENCES doctors,
 weekday smallint CHECK(weekday BETWEEN 1 AND 5),
 opens time NOT NULL,
 closes time NOT NULL CHECK (closes > opens),
 PRIMARY KEY(doctor_id,weekday)
);
CREATE TABLE appointments(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 patient_id text NOT NULL REFERENCES users,
 doctor_id text NOT NULL REFERENCES doctors,
 starts_at timestamptz NOT NULL,
 status text NOT NULL DEFAULT 'BOOKED' CHECK(status IN ('BOOKED','CANCELLED')),
 reason text,
 CHECK (date_trunc('hour',starts_at) = starts_at OR date_trunc('hour',starts_at) + interval '30 minutes' = starts_at)
);
CREATE UNIQUE INDEX one_booked_slot ON appointments(doctor_id,starts_at) WHERE status='BOOKED';
CREATE INDEX patient_visits ON appointments(patient_id,starts_at);

CREATE TABLE chat_messages(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 patient_id text NOT NULL REFERENCES users,
 body jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
CREATE INDEX chat_by_patient ON chat_messages(patient_id,id DESC);
CREATE TABLE conversation_state(
 patient_id text PRIMARY KEY REFERENCES users,
 context jsonb NOT NULL
);
CREATE TABLE proposals(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 patient_id text NOT NULL REFERENCES users,
 action text NOT NULL CHECK(action IN ('book','move','cancel')),
 appointment_id uuid REFERENCES appointments,
 doctor_id text NOT NULL REFERENCES doctors,
 old_start timestamptz,
 new_start timestamptz,
 expires_at timestamptz NOT NULL DEFAULT clock_timestamp() + interval '15 minutes',
 state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','accepted','rejected','expired','conflict')),
 CHECK ((action='book') = (appointment_id IS NULL)),
 CHECK ((action='book') = (old_start IS NULL)),
 CHECK ((action='cancel') = (new_start IS NULL))
);
CREATE UNIQUE INDEX one_proposal ON proposals(patient_id) WHERE state='pending';
CREATE TABLE changes(
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
 appointment_id uuid NOT NULL REFERENCES appointments,
 action text NOT NULL CHECK(action IN ('book','move','cancel')),
 actor_id text NOT NULL REFERENCES users,
 patient_id text NOT NULL REFERENCES users,
 doctor_id text NOT NULL REFERENCES doctors,
 old_start timestamptz,
 new_start timestamptz,
 changed_at timestamptz NOT NULL DEFAULT clock_timestamp()
);
-- No API role gets table access. Only the private schema owner connects.
DO $$ DECLARE t text; BEGIN
 FOR t IN SELECT tablename FROM pg_tables WHERE schemaname='shifa' LOOP
  EXECUTE format('ALTER TABLE shifa.%I ENABLE ROW LEVEL SECURITY',t);
 END LOOP;
END $$;
