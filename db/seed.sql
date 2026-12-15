SET LOCAL search_path = shifa, pg_catalog;
INSERT INTO doctors VALUES
 ('nadia','Dr. Nadia Rehman','General Physician'),
 ('kashif','Dr. Kashif Mir','Dentist'),
 ('amna','Dr. Amna Farooq','Paediatrician');
INSERT INTO schedules SELECT 'nadia',d,'10:00','13:00' FROM generate_series(1,5) d;
INSERT INTO schedules SELECT 'kashif',d,'15:00','18:00' FROM unnest(array[1,3,5]) d;
INSERT INTO schedules SELECT 'amna',d,'11:00','14:00' FROM unnest(array[2,4]) d;

-- The installer inserts the five accounts with independent salted hashes.
CREATE FUNCTION shifa.restore_visits() RETURNS void LANGUAGE sql SET search_path=shifa,pg_catalog AS $$
 INSERT INTO appointments (patient_id,doctor_id,starts_at,reason) VALUES
 ('bilal','nadia','2026-12-17 11:00+05',null),
 ('usama','kashif','2026-12-16 16:00+05',null),
 ('rabia','amna','2026-12-17 11:00+05','For her child');
$$;
REVOKE ALL ON FUNCTION shifa.restore_visits() FROM PUBLIC;
SELECT shifa.restore_visits();
