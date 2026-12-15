import { authorize } from "./auth";
import { local, today, time } from "./clock";
import { transaction, type DB } from "./db";
import { getMyAppointments, listDoctors, pending } from "./engine";
import type { Dashboard, User } from "./types";
export async function dashboard(db: DB, user: User): Promise<Dashboard> {
  const base = { user, today, time, doctors: await listDoctors(db) };
  if (user.role === "patient") {
    const visits = await getMyAppointments(db, user.id);
    const messages = (
      await db.query(
        "select body from chat_messages where patient_id=$1 order by id desc limit 60",
        [user.id],
      )
    ).rows
      .reverse()
      .map((r) => r.body);
    return {
      ...base,
      visits,
      messages,
      pending: (await pending(db, user.id))?.id ?? null,
      changes: [],
    };
  }
  const visits = (
    await db.query(
      "select a.id,u.name patient,a.doctor_id doctor,a.starts_at,a.status,a.reason from appointments a join users u on u.id=a.patient_id order by starts_at,doctor_id",
    )
  ).rows.map(({ starts_at, ...v }) => ({ ...v, start: local(starts_at) }));
  const changes = (
    await db.query(`select c.id,c.action,u.name patient,a.name actor,c.doctor_id doctor,c.old_start,c.new_start,c.changed_at
 from changes c join users u on u.id=c.patient_id join users a on a.id=c.actor_id order by c.id desc`)
  ).rows.map(({ old_start, new_start, changed_at, ...v }) => ({
    ...v,
    old: local(old_start),
    next: local(new_start),
    at: local(changed_at),
  }));
  return { ...base, visits, changes, messages: [], pending: null };
}
export async function reset() {
  return transaction(async (db) => {
    const user = await authorize(db, "reception");
    await db.query(
      "delete from proposals; delete from chat_messages; delete from conversation_state; delete from changes; delete from appointments; select shifa.restore_visits()",
    );
    return dashboard(db, user);
  }, true);
}
