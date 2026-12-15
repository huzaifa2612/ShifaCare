import { useEffect, useRef, useState } from "react";
import {
  ArrowUp,
  ArrowUpRight,
  CalendarCheck2,
  CalendarClock,
  CalendarDays,
  CalendarPlus,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Languages,
  LoaderCircle,
  Search,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  X,
} from "lucide-react";
import type { Command, Doctor, Message, Visit } from "@/lib/types";
import { full, weekdays } from "@/lib/clock";
import { Portrait } from "./art";
import { ErrorBox, json, type ScreenProps } from "./shared";
function DoctorInfo({ doc }: { doc: Doctor }) {
  return (
    <div className="doc">
      <Portrait id={doc.id} />
      <div>
        <b>{doc.name}</b>
        <small>{doc.speciality}</small>
      </div>
    </div>
  );
}
const actions = {
  book: "Book appointment",
  move: "Reschedule appointment",
  cancel: "Cancel appointment",
};
type ChatProps = {
  doctors: Doctor[];
  active: boolean;
  send: (c: Command) => void;
  msg: Message;
  current: boolean;
};
function ChatMessage({ doctors, active, send, msg, current }: ChatProps) {
  const doc = (id: string) => doctors.find((d) => d.id === id)!;
  if (msg.role === "user") return <div className="mine">{msg.text}</div>;
  const p = msg.proposal;
  return (
    <div className="reply" data-latest={current || undefined}>
      <span className="mini">
        <Sparkles size={17} />
      </span>
      <div className="min-w-0">
        <div className={"answer " + (msg.tone ?? "")}>
          {msg.tone === "success" && <CheckCircle2 size={17} />}
          {msg.text}
        </div>
        {p && (
          <div className={"proposal " + (!active ? "inactive" : "")}>
            <h3>
              <CalendarCheck2 size={17} />
              {actions[p.action]}
            </h3>
            <DoctorInfo doc={doc(p.doctor)} />
            {p.old && (
              <div className="when">
                <small>Current appointment</small>
                {full(p.old)}
              </div>
            )}
            {p.next && (
              <div className="when proposed">
                <small>{p.old ? "New appointment" : "Proposed time"}</small>
                {full(p.next)}
              </div>
            )}
            {active ? (
              <div className="flex gap-2">
                <button
                  className="primary"
                  onClick={() => send({ kind: "confirm", id: p.id })}
                >
                  <Check size={17} />
                  Confirm
                </button>
                <button
                  className="outline"
                  onClick={() => send({ kind: "reject", id: p.id })}
                >
                  Cancel
                </button>
              </div>
            ) : (
              <small>Proposal closed</small>
            )}
          </div>
        )}
        {current && msg.slots?.length ? (
          <div className="options">
            {msg.slots.map((s) => (
              <button
                key={s.start}
                onClick={() => send({ kind: "slot", ...s })}
              >
                <Clock3 size={15} />
                {full(s.start)}
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        ) : null}
        {current &&
          msg.choices?.map((v) => (
            <button
              className="choice"
              key={v.id}
              onClick={() => send({ kind: "choose", id: v.id })}
            >
              {doc(v.doctor).name} · {full(v.start)}
            </button>
          ))}
        {msg.source && (
          <small className="source">
            {msg.source === "fallback"
              ? "AI unavailable · Basic language mode"
              : msg.source + " · AI interpretation"}
          </small>
        )}
      </div>
    </div>
  );
}
export default function Patient({ data, update, reload }: ScreenProps) {
  const { doctors, visits, messages, pending, today } = data;
  const [text, setText] = useState(""),
    [stage, progress] = useState(""),
    [error, setError] = useState(""),
    [outgoing, setOutgoing] = useState("");
  const [checked, setChecked] = useState("");
  const [doctor, select] = useState(doctors[0].id),
    [date, setDate] = useState(today),
    [move, setMove] = useState<Visit>();
  const log = useRef<HTMLDivElement>(null),
    dialog = useRef<HTMLDialogElement>(null),
    card = useRef<HTMLElement>(null);
  const busy = !!stage;
  const last = messages.at(-1);
  useEffect(() => {
    const el = log.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    // On phones a list of slots may be taller than the chat viewport.
    // Keep the reason for a conflict visible above the first alternative.
    if (!busy && !error && (last?.slots?.length || last?.choices?.length)) {
      const top = el
        .querySelector("[data-latest]")
        ?.getBoundingClientRect().top;
      if (top !== undefined)
        el.scrollTop += Math.min(0, top - el.getBoundingClientRect().top - 10);
    }
  }, [
    messages.length,
    last?.text,
    busy,
    error,
    last?.slots?.length,
    last?.choices?.length,
  ]);
  function browse(id = doctors[0].id, visit?: Visit) {
    select(id);
    setDate(visit?.start.slice(0, 10) ?? today);
    setMove(visit);
    dialog.current?.showModal();
  }
  async function send(cmd: Command) {
    if (busy) return;
    setChecked("");
    setError("");
    progress(
      cmd.kind === "text"
        ? "Understanding your request"
        : cmd.kind === "reject"
          ? "Closing proposal"
          : "Checking your appointment",
    );
    if (cmd.kind === "text") {
      setOutgoing(cmd.text);
      setText("");
    }
    if (window.innerWidth < 900)
      card.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    try {
      const res = await fetch("/api/chat", json(cmd));
      if (!res.ok || !res.body) throw Error((await res.json()).error);
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "",
        complete = false,
        availabilityChecked = false;
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += chunk.value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.stage) {
            progress(event.stage);
            if (event.stage.startsWith("Checking available slots"))
              availabilityChecked = true;
          }
          if (event.error) throw Error(event.error);
          if (event.data) {
            update(event.data);
            if (availabilityChecked)
              setChecked(event.data.messages.at(-1).text);
            complete = true;
          }
        }
      }
      if (!complete)
        throw Error(
          "Connection interrupted. Check your appointments before retrying.",
        );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Please try again.");
      await reload();
    } finally {
      progress("");
      setOutgoing("");
    }
  }
  function ask(s: string) {
    if (s.trim()) void send({ kind: "text", text: s.trim(), pending });
  }
  const prompts = [
    {
      icon: CalendarClock,
      label: visits.length
        ? "Reschedule my appointment"
        : "Book a general checkup",
      text: visits.length
        ? "Reschedule my appointment"
        : "Book Dr. Nadia tomorrow",
    },
    {
      icon: Search,
      label: "Check dentist availability",
      text: "Is the dentist available tomorrow?",
    },
    {
      icon: Languages,
      label: "Kal ka time dikha dein",
      text: "Kal Dr. Nadia ke khali slots dikha dein",
    },
  ];
  return (
    <div className="patient-grid">
      <section className="panel assistant" ref={card}>
        <div className="panel-title">
          <span className="badge-icon">
            <Sparkles size={20} />
          </span>
          <h2>Appointment assistant</h2>
          <button
            className="outline browse"
            disabled={busy}
            onClick={() => browse()}
          >
            <CalendarDays size={16} />
            Browse slots
          </button>
        </div>
        <div
          className="log"
          role="log"
          aria-label="Appointment chat"
          aria-live="polite"
          tabIndex={0}
          ref={log}
        >
          <fieldset disabled={busy} className="thread">
            {!messages.length && !busy && (
              <div className="welcome">
                <div className="orb">
                  <Sparkles size={31} />
                </div>
                <h2>How can I help you today?</h2>
                <p>
                  Book, reschedule or cancel a visit.
                  <br />
                  Chat in English or Roman Urdu.
                </p>
                <div className="prompts">
                  {prompts.map(({ icon: Icon, label, text }) => (
                    <button key={label} onClick={() => ask(text)}>
                      <Icon size={18} />
                      {label}
                      <ArrowUpRight size={17} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            {messages.map((msg, index) => (
              <ChatMessage
                key={index}
                msg={msg}
                doctors={doctors}
                active={!!pending && pending === msg.proposal?.id}
                current={index === messages.length - 1}
                send={send}
              />
            ))}
            {checked === last?.text && !busy && (
              <small className="checked">
                <Check size={15} /> Doctor’s schedule and availability checked
              </small>
            )}
            {outgoing && <div className="mine">{outgoing}</div>}
            {stage && (
              <div className="stage" role="status">
                <LoaderCircle className="spin" size={17} />
                {stage}…
              </div>
            )}
            <ErrorBox message={error} />
          </fieldset>
        </div>
        <div className="compose">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <input
              aria-label="Message the assistant"
              disabled={busy}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Ask about an appointment…"
              maxLength={600}
            />
            <button
              className="primary"
              aria-label="Send message"
              disabled={busy || !text.trim()}
            >
              <ArrowUp size={22} />
            </button>
          </form>
          <small>
            <ShieldCheck size={15} /> You’ll review and confirm before anything
            changes.
          </small>
        </div>
      </section>
      <aside>
        <section className="panel appointments">
          <div className="panel-title">
            <CalendarCheck2 size={21} />
            <h2>My appointments</h2>
            <span className="count">{visits.length}</span>
          </div>
          {visits.length ? (
            visits.map((v) => (
              <div className="visit" key={v.id}>
                <div className="flex justify-between items-start gap-2">
                  <DoctorInfo doc={doctors.find((d) => d.id === v.doctor)!} />
                  <span className="status">Booked</span>
                </div>
                {v.reason && <small className="reason">{v.reason}</small>}
                <div className="visit-time">
                  <CalendarDays size={17} />
                  {full(v.start.slice(0, 10))}
                  <span>
                    <Clock3 size={16} />
                    {v.start.slice(11)}
                  </span>
                </div>
                <div className="flex gap-2">
                  <button
                    disabled={busy}
                    className="outline grow"
                    onClick={() => browse(v.doctor, v)}
                  >
                    <CalendarClock size={16} />
                    Reschedule
                  </button>
                  <button
                    disabled={busy}
                    className="outline red"
                    onClick={() => send({ kind: "cancel", id: v.id })}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ))
          ) : (
            <div className="empty">
              <CalendarPlus size={32} />
              <b>No upcoming appointments</b>
              <button
                className="outline"
                disabled={busy}
                onClick={() => browse()}
              >
                Find a time
              </button>
            </div>
          )}
        </section>
        <section className="panel doctors">
          <div className="panel-title">
            <Stethoscope size={21} />
            <h2>Our doctors</h2>
          </div>
          {doctors.map((d) => (
            <button disabled={busy} key={d.id} onClick={() => browse(d.id)}>
              <DoctorInfo doc={d} />
              <span className="schedule">
                {d.days.length === 5
                  ? "Mon – Fri"
                  : d.days.map((n) => weekdays[n].slice(0, 3)).join(", ")}
                <small>
                  {d.opens} – {d.closes}
                </small>
              </span>
              <ChevronRight size={17} />
            </button>
          ))}
        </section>
        <p className="aside-foot">
          30-minute visits · Closed Saturday and Sunday
        </p>
      </aside>
      <dialog ref={dialog} aria-labelledby="browse-title">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            dialog.current?.close();
            void send(
              move
                ? { kind: "move", id: move.id, date }
                : { kind: "schedule", doctor, date },
            );
          }}
        >
          <div className="flex items-center justify-between">
            <h2 id="browse-title">
              {move ? "Reschedule appointment" : "Browse slots"}
            </h2>
            <button
              type="button"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X size={21} />
            </button>
          </div>
          {move ? (
            <p className="muted">Current visit · {full(move.start)}</p>
          ) : null}
          <label>
            Doctor
            <select
              disabled={!!move}
              value={doctor}
              onChange={(e) => select(e.target.value)}
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
            <small className="mt-1">
              {doctors.find((d) => d.id === doctor)?.speciality}
            </small>
          </label>
          <label>
            {move ? "New date" : "Appointment date"}
            <input
              required
              type="date"
              min={today}
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
          <button disabled={busy} className="primary w-full">
            Check available slots <ChevronRight size={18} />
          </button>
        </form>
      </dialog>
    </div>
  );
}
