import {
  add,
  dayOf,
  full,
  hhmm,
  local,
  minutes,
  now,
  stamp,
  today,
  validDate,
  weekdays,
} from "./clock";
import { Problem, type DB } from "./db";
import type { Action, Doctor, Proposal, Slot, Visit } from "./types";
export type Stage = (message: string) => void;
export async function listDoctors(db: DB): Promise<Doctor[]> {
  const { rows } =
    await db.query(`select d.id,d.name,speciality,array_agg(weekday::int order by weekday) as days,
 to_char(min(opens),'HH24:MI') as opens,to_char(max(closes),'HH24:MI') as closes
 from doctors d join schedules s on s.doctor_id=d.id group by d.id order by min(opens)`);
  return rows;
}
export async function getMyAppointments(db: DB, uid: string): Promise<Visit[]> {
  return (
    await db.query(
      "select id,doctor_id as doctor,starts_at,status,reason from appointments where patient_id=$1 and status='BOOKED' and starts_at >= $2 order by starts_at",
      [uid, stamp(now)],
    )
  ).rows.map(({ starts_at, ...v }) => ({ ...v, start: local(starts_at) }));
}
export function requireDoctor(doctors: Doctor[], id: string) {
  const doc = doctors.find((d) => d.id === id);
  if (!doc) throw new Problem("Choose a doctor on the clinic schedule.");
  return doc;
}
function validate(doc: Doctor, date: string, t?: string) {
  const dow = dayOf(date);
  if (date < today || (t && date + "T" + t < now))
    return "That time is in the past.";
  if (!dow || dow === 6) return "The clinic is closed on weekends.";
  if (!doc.days.includes(dow))
    return (
      doc.name +
      " does not work on " +
      weekdays[dow] +
      "s. Working days are " +
      doc.days.map((n) => weekdays[n]).join(", ") +
      "."
    );
  if (t) {
    if (!/^([01]\d|2[0-3]):(00|30)$/.test(t))
      return "Choose a valid 30-minute slot, starting on the hour or half hour.";
    if (t < doc.opens || minutes(t) + 30 > minutes(doc.closes))
      return (
        doc.name +
        " works from " +
        doc.opens +
        " to " +
        doc.closes +
        ". The last start is " +
        hhmm(minutes(doc.closes) - 30) +
        "."
      );
  }
  return "";
}
export async function getAvailableSlots(
  db: DB,
  doc: Doctor,
  date: string,
  t?: string,
  stage?: Stage,
) {
  if (!validDate(date))
    throw new Problem("Please choose a valid calendar date.");
  const issue = validate(doc, date, t);
  const first = date < today ? today : date;
  stage?.("Checking available slots for " + doc.name + " · " + full(first));
  const { rows } = await db.query(
    "select starts_at from appointments where doctor_id=$1 and status='BOOKED' and starts_at>=$2 and starts_at<$3",
    [doc.id, stamp(first + "T00:00"), stamp(add(first, 60) + "T00:00")],
  );
  const busy = new Set<string | null>(rows.map((r) => local(r.starts_at)));
  const slots: Slot[] = [];
  for (let offset = 0; offset < 60; offset++) {
    const day = add(first, offset);
    if (!doc.days.includes(dayOf(day))) continue;
    for (let n = minutes(doc.opens); n + 30 <= minutes(doc.closes); n += 30) {
      const start = day + "T" + hhmm(n);
      if (start >= now && !busy.has(start))
        slots.push({ doctor: doc.id, start });
    }
    if (slots.length >= 6 || (!t && slots.length)) break;
  }
  if (t)
    slots.sort(
      (a, b) =>
        Math.abs(Date.parse(a.start + "Z") - Date.parse(date + "T" + t + "Z")) -
        Math.abs(Date.parse(b.start + "Z") - Date.parse(date + "T" + t + "Z")),
    );
  const free = !!t && !issue && slots.some((s) => s.start === date + "T" + t);
  const reason =
    issue ||
    (t && !free
      ? "That slot is already booked."
      : !t && !slots.some((s) => s.start.startsWith(date))
        ? "There are no open slots that day."
        : "");
  return { reason, free, slots: slots.slice(0, t ? 4 : 6) };
}
function asProposal(p: Record<string, any>): Proposal {
  return {
    id: p.id,
    doctor: p.doctor_id,
    action: p.action,
    old: local(p.old_start),
    next: local(p.new_start),
  };
}
export async function pending(db: DB, uid: string) {
  const p = (
    await db.query(
      "select * from proposals where patient_id=$1 and state='pending' and expires_at>clock_timestamp()",
      [uid],
    )
  ).rows[0];
  return p ? asProposal(p) : null;
}
export async function rejectProposal(db: DB, uid: string, id?: string) {
  const r = await db.query(
    "update proposals set state=case when expires_at<=clock_timestamp() then 'expired' else 'rejected' end where patient_id=$1 and state='pending' and ($2::uuid is null or id=$2) returning state",
    [uid, id ?? null],
  );
  if (id && r.rows[0]?.state !== "rejected")
    throw new Problem(
      "This proposal is no longer active. Refresh and try again.",
      409,
    );
}
async function propose(
  db: DB,
  uid: string,
  action: Action,
  doctor: string,
  next: string | null,
  visit?: Visit,
) {
  const r = await db.query(
    "insert into proposals(patient_id,action,doctor_id,appointment_id,old_start,new_start) values($1,$2,$3,$4,$5,$6) returning *",
    [
      uid,
      action,
      doctor,
      visit?.id ?? null,
      stamp(visit?.start ?? null),
      stamp(next),
    ],
  );
  return asProposal(r.rows[0]);
}
// Called only with a verified free slot and/or a visit from getMyAppointments.
export const proposeBooking = (
  db: DB,
  uid: string,
  doctor: string,
  next: string,
) => propose(db, uid, "book", doctor, next);
export const proposeReschedule = (
  db: DB,
  uid: string,
  v: Visit,
  next: string,
) => propose(db, uid, "move", v.doctor, next, v);
export const proposeCancellation = (db: DB, uid: string, v: Visit) =>
  propose(db, uid, "cancel", v.doctor, null, v);

export async function confirmProposal(
  db: DB,
  uid: string,
  id: string,
  stage: Stage,
) {
  const r = await db.query(
    "select * from proposals where id=$1 and patient_id=$2 and state='pending' and expires_at>clock_timestamp() for update",
    [id, uid],
  );
  if (!r.rowCount)
    throw new Problem(
      "Proposal expired or already handled. Refresh your appointments.",
      409,
    );
  const row = r.rows[0],
    p = asProposal(row);
  const doc = requireDoctor(await listDoctors(db), p.doctor);
  if (p.old) {
    const owned = await db.query(
      "select 1 from appointments where id=$1 and patient_id=$2 and doctor_id=$3 and starts_at=$4 and status='BOOKED' for update",
      [row.appointment_id, uid, doc.id, row.old_start],
    );
    if (!owned.rowCount || p.old < now)
      throw new Problem(
        "The original appointment has changed. Please refresh.",
        409,
      );
  }
  async function unavailable() {
    await db.query("update proposals set state='conflict' where id=$1", [p.id]);
    const a = await getAvailableSlots(
      db,
      doc,
      p.next!.slice(0, 10),
      p.next!.slice(11),
      stage,
    );
    return { p, doc, alternatives: a.slots };
  }
  if (p.next) {
    const check = await getAvailableSlots(
      db,
      doc,
      p.next.slice(0, 10),
      p.next.slice(11),
      stage,
    );
    if (!check.free) return unavailable();
  }
  stage(
    p.action === "cancel"
      ? "Saving your confirmed cancellation"
      : "Saving your confirmed appointment",
  );
  const active = await db.query(
    "update proposals set state='accepted' where id=$1 and expires_at>clock_timestamp()",
    [id],
  );
  if (!active.rowCount)
    throw new Problem("Proposal expired. Please request a fresh check.", 409);
  // A collision on the partial index rolls back just the attempted write.
  await db.query("savepoint mutation");
  let visit = row.appointment_id;
  try {
    if (p.action === "book")
      visit = (
        await db.query(
          "insert into appointments(patient_id,doctor_id,starts_at) values($1,$2,$3) returning id",
          [uid, doc.id, row.new_start],
        )
      ).rows[0].id;
    else
      await db.query(
        "update appointments set starts_at=coalesce($1,starts_at),status=$2 where id=$3 and patient_id=$4",
        [
          row.new_start,
          p.action === "cancel" ? "CANCELLED" : "BOOKED",
          visit,
          uid,
        ],
      );
  } catch (e) {
    if ((e as { constraint?: string }).constraint !== "one_booked_slot")
      throw e;
    await db.query("rollback to mutation");
    return unavailable();
  }
  await db.query(
    "insert into changes(appointment_id,action,actor_id,patient_id,doctor_id,old_start,new_start) values($1,$2,$3,$3,$4,$5,$6)",
    [visit, p.action, uid, doc.id, row.old_start, row.new_start],
  );
  return { p, doc, alternatives: null };
}
