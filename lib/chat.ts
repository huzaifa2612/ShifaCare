import { z } from "zod";
import { full, today, validDate } from "./clock";
import { Problem, type DB } from "./db";
import {
  getMyAppointments,
  confirmProposal,
  rejectProposal,
  listDoctors,
  requireDoctor,
  getAvailableSlots,
  proposeBooking,
  proposeCancellation,
  proposeReschedule,
  type Stage,
} from "./engine";
import {
  blank,
  resolveDate,
  resolveTime,
  type Interpretation,
} from "./language";
import { understand } from "./provider";
import type {
  Action,
  Command,
  Doctor,
  Message,
  Slot,
  Visit,
  User,
} from "./types";

const uuid = z.uuid();
const doctorSchema = z.enum(["nadia", "kashif", "amna"]);
export const command = z.discriminatedUnion("kind", [
  z.strictObject({
    kind: z.literal("text"),
    text: z.string().trim().min(1).max(600),
    pending: uuid.nullish(),
  }),
  z.strictObject({
    kind: z.enum(["confirm", "reject", "cancel", "choose"]),
    id: uuid,
  }),
  z.strictObject({
    kind: z.literal("move"),
    id: uuid,
    date: z.string().refine(validDate).optional(),
  }),
  z.strictObject({
    kind: z.literal("slot"),
    doctor: doctorSchema,
    start: z.string().regex(/^20\d\d-\d\d-\d\dT\d\d:\d\d$/),
  }),
  z.strictObject({
    kind: z.literal("schedule"),
    doctor: doctorSchema,
    date: z.string().refine(validDate),
  }),
]);
type Context = {
  action?: Action | "availability";
  doctor?: string;
  date?: string;
  time?: string;
  visit?: string;
  offered?: Slot[];
  choices?: string[];
};
type Reply = Omit<Message, "role">;
const label = {
  book: "Book",
  move: "Reschedule",
  cancel: "Cancel",
  choose: "Select",
};
const done = { book: "Booked", move: "Rescheduled", cancel: "Cancelled" };
function details(v: Visit, doctors: Doctor[]) {
  return requireDoctor(doctors, v.doctor).name + " · " + full(v.start);
}
export async function chat(db: DB, user: User, cmd: Command, stage: Stage) {
  const uid = user.id;
  const context: Context =
    (
      await db.query(
        "select context from conversation_state where patient_id=$1",
        [uid],
      )
    ).rows[0]?.context ?? {};
  let source: Message["source"],
    request = "",
    i: Interpretation,
    visitId: string | undefined;
  async function reply(data: Reply, next: Context = {}) {
    const output: Message = { role: "assistant", source, ...data };
    await db.query(
      "insert into chat_messages(patient_id,body) values ($1,$2),($1,$3)",
      [uid, { role: "user", text: request }, output],
    );
    await db.query(
      "insert into conversation_state values($1,$2) on conflict(patient_id) do update set context=excluded.context",
      [uid, next],
    );
  }
  if (cmd.kind === "text") {
    stage("Understanding your request");
    request = cmd.text;
    const result = await understand(request, {
      action: context.action,
      doctor: context.doctor,
      date: context.date,
      time: context.time,
      options: context.offered?.map((s) => s.start),
    });
    i = result.value;
    source = result.source;
  } else
    i = blank(
      cmd.kind === "schedule"
        ? "availability"
        : cmd.kind === "slot" || cmd.kind === "choose"
          ? "select"
          : cmd.kind,
    );
  if (i.intent === "confirm") {
    request ||= "Confirm";
    const id =
      cmd.kind === "confirm"
        ? cmd.id
        : cmd.kind === "text"
          ? cmd.pending
          : null;
    if (!id)
      return reply(
        {
          text: "There is no selected proposal to confirm. Please review a time first.",
        },
        context,
      );
    stage("Checking the doctor's schedule");
    const { p, doc, alternatives } = await confirmProposal(db, uid, id, stage);
    if (alternatives)
      return reply(
        {
          text: "That slot is no longer available. Nothing was changed. Please choose another time.",
          slots: alternatives,
        },
        { ...context, offered: alternatives },
      );
    return reply({
      text: done[p.action] + " · " + doc.name + " · " + full(p.next ?? p.old!),
      tone: "success",
    });
  }
  if (i.intent === "reject") {
    request ||= "Cancel proposal";
    const id =
      cmd.kind === "reject"
        ? cmd.id
        : cmd.kind === "text"
          ? cmd.pending
          : undefined;
    await rejectProposal(db, uid, id ?? undefined);
    return reply({ text: "No changes made. Your appointments are unchanged." });
  }
  await rejectProposal(db, uid);
  if (i.intent === "emergency")
    return reply({
      text: "Call 1122 or go to the nearest emergency department immediately. Do not wait for a clinic appointment.",
      tone: "urgent",
    });
  if (i.intent === "private")
    return reply({
      text: "I can only help with your own appointments. Other patients’ information is private.",
    });
  if (i.intent === "medical")
    return reply({
      text: "I can help schedule a visit. Please ask a clinician about symptoms, diagnosis or medication.",
    });
  if (i.intent === "clarify")
    return reply(
      {
        text: "Please name a doctor or speciality, a date and a time. You can also choose Browse slots to see the schedule.",
      },
      context,
    );
  stage("Checking the doctor's schedule");
  const doctors = await listDoctors(db);
  const visits = await getMyAppointments(db, uid);
  if (i.intent === "view")
    return reply({
      text: visits.length
        ? "Your upcoming appointments:\n" +
          visits.map((v) => details(v, doctors)).join("\n")
        : "You have no upcoming appointments.",
    });
  if (cmd.kind === "schedule" || cmd.kind === "slot") {
    i.doctor = doctorSchema.parse(cmd.doctor);
    i.date = cmd.kind === "schedule" ? cmd.date : cmd.start.slice(0, 10);
    i.time = cmd.kind === "slot" ? cmd.start.slice(11) : null;
    request =
      (cmd.kind === "schedule" ? "Check availability · " : "Select · ") +
      requireDoctor(doctors, cmd.doctor).name +
      " · " +
      full(cmd.kind === "schedule" ? cmd.date : cmd.start);
  }
  if (cmd.kind === "move" || cmd.kind === "cancel" || cmd.kind === "choose") {
    const v = visits.find((v) => v.id === cmd.id);
    if (!v) throw new Problem("Appointment not found.", 404);
    if (cmd.kind === "choose" && !context.choices?.includes(v.id))
      throw new Problem("Please choose from the current list.", 409);
    if (cmd.kind === "move" && cmd.date) i.date = cmd.date;
    visitId = v.id;
    request = label[cmd.kind] + " · " + details(v, doctors);
  }
  const follow =
    (i.intent === "select" &&
      (!i.doctor || !context.doctor || i.doctor === context.doctor)) ||
    (i.intent === "book" && !i.doctor && !!context.offered);
  if (!follow && i.intent === "select") i.intent = "book";
  let action = follow
    ? (context.action ?? "book")
    : (i.intent as Context["action"]);
  if (!action) action = "book";
  let doctor = i.doctor ?? (follow ? context.doctor : undefined);
  let date = i.date ? resolveDate(i.date) : undefined;
  let time = i.time ? resolveTime(i.time) : undefined;
  const originalDate = i.originalDate ? resolveDate(i.originalDate) : undefined;
  const originalTime = i.originalTime ? resolveTime(i.originalTime) : undefined;
  if ([date, time, originalDate, originalTime].includes("invalid"))
    return reply(
      {
        text: "Please check the date and time. Use a calendar date and a 24-hour time like 11:30.",
      },
      context,
    );
  if (follow) {
    visitId ??= context.visit;
    if (i.option && context.choices) visitId = context.choices[i.option - 1];
    const offered = context.offered ?? [];
    const choice = i.option
      ? offered[i.option - 1]
      : time
        ? offered.find(
            (s) =>
              s.start.endsWith("T" + time) &&
              (!date || s.start.startsWith(date)),
          )
        : undefined;
    if (i.option && !choice && !visitId)
      return reply(
        { text: "Which of the offered times would you like?" },
        context,
      );
    if (choice) {
      date = choice.start.slice(0, 10);
      time = choice.start.slice(11);
      doctor = choice.doctor;
    }
    date ??= context.date;
    if (!time && (!context.offered?.length || i.date)) time = context.time;
    if (action === "availability" && (time || choice || cmd.kind === "slot"))
      action = "book";
  }
  if (
    cmd.kind === "slot" &&
    !context.offered?.some(
      (s) => s.start === cmd.start && s.doctor === cmd.doctor,
    )
  )
    throw new Problem(
      "Those options have changed. Please check the schedule again.",
      409,
    );
  let visit: Visit | undefined;
  if (action === "move" || action === "cancel") {
    const oldDate = originalDate ?? (action === "cancel" ? date : undefined);
    const oldTime = originalTime ?? (action === "cancel" ? time : undefined);
    const matches = visits.filter(
      (v) =>
        (!visitId || v.id === visitId) &&
        (!doctor || doctor === v.doctor) &&
        (!oldDate || v.start.startsWith(oldDate)) &&
        (!oldTime || v.start.endsWith("T" + oldTime)),
    );
    if (!matches.length)
      return reply({
        text: "I couldn’t find a matching upcoming appointment in your account. Check My appointments or book a new visit.",
      });
    if (matches.length > 1)
      return reply(
        {
          text:
            "Which appointment would you like to " +
            (action === "move" ? "reschedule" : "cancel") +
            "?",
          choices: matches,
        },
        { action, date, time, choices: matches.map((v) => v.id) },
      );
    visit = matches[0];
    doctor = visit.doctor;
    if (action === "cancel")
      return reply(
        {
          text: "Please confirm the cancellation.",
          proposal: await proposeCancellation(db, uid, visit),
        },
        { action, doctor, visit: visit.id },
      );
    if (!date && time && time !== "same") date = visit.start.slice(0, 10);
    if (cmd.kind !== "move" && date && (!time || time === "same"))
      time = visit.start.slice(11);
  }
  const next: Context = { action, doctor, date, time, visit: visit?.id };
  if (!doctor)
    return reply(
      {
        text: "Which doctor would you like? Choose Dr. Nadia (general physician), Dr. Kashif (dentist) or Dr. Amna (paediatrician).",
      },
      next,
    );
  const doc = requireDoctor(doctors, doctor);
  if (!date && action === "availability") date = today;
  if (!date)
    return reply(
      {
        text:
          "Which date would you prefer for " +
          doc.name +
          "? You can say “Friday” or “kal”.",
      },
      next,
    );
  if (time === "same")
    time = context.time === "same" ? undefined : context.time;
  if (visit && visit.start === date + "T" + time)
    return reply(
      {
        text:
          "That is your current time, " +
          full(visit.start) +
          ". Which new date or time would you prefer?",
      },
      next,
    );
  const result = await getAvailableSlots(db, doc, date, time, stage);
  if (!result.free || action === "availability") {
    const when = full(date + (time ? "T" + time : ""));
    const lead = result.reason
      ? when + " · " + result.reason + " "
      : time
        ? when + " is free. "
        : "";
    const text =
      lead +
      (result.slots.length
        ? "Choose an available time with " + doc.name + "."
        : "No free slots found in the next 60 days. Please try another date.");
    return reply(
      { text, slots: result.slots },
      { ...next, date, offered: result.slots },
    );
  }
  const start = date + "T" + time;
  const proposal = visit
    ? await proposeReschedule(db, uid, visit, start)
    : await proposeBooking(db, uid, doctor, start);
  return reply(
    { text: "This time is available. Please review and confirm.", proposal },
    { ...next, date, time },
  );
}
