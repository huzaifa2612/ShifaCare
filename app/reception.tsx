import { useRef, useState } from "react";
import {
  CalendarCheck2,
  CalendarDays,
  CalendarX2,
  History,
  RefreshCw,
  RotateCcw,
  ClipboardList,
  X,
} from "lucide-react";
import { full } from "@/lib/clock";
import { ErrorBox, initials, json, type ScreenProps } from "./shared";
import { Portrait } from "./art";

const action = { book: "Booked", move: "Rescheduled", cancel: "Cancelled" };
export default function Reception({ data, update, reload }: ScreenProps) {
  const [doctor, select] = useState(""),
    [date, setDate] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const { visits, changes, doctors, today } = data;
  const visible = visits.filter(
    (v) => (!doctor || v.doctor === doctor) && v.start.startsWith(date),
  );
  const booked = visits.filter((v) => v.status === "BOOKED");
  const doc = (id: string) => doctors.find((d) => d.id === id)!;
  const metrics = [
    { Icon: CalendarCheck2, label: "Total booked", n: booked.length },
    {
      Icon: CalendarDays,
      label: "Today’s visits",
      n: booked.filter((v) => v.start.startsWith(today)).length,
    },
    { Icon: CalendarX2, label: "Cancelled", n: visits.length - booked.length },
  ];
  async function reset() {
    dialog.current?.close();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const r = await fetch("/api/dashboard", json({ action: "reset" }));
      const result = await r.json();
      if (!r.ok) throw Error(result.error);
      update(result);
      setDate("");
      select("");
      setNotice("Demo reset complete. Three original appointments restored.");
    } catch {
      setError("Could not reset the demo. Please refresh and retry.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="reception">
      <div className="metrics">
        {metrics.map(({ Icon, label, n }) => (
          <div className="panel metric" key={label}>
            <span>
              <Icon size={24} />
            </span>
            <div>
              {label}
              <b>{n}</b>
            </div>
          </div>
        ))}
      </div>
      <ErrorBox message={error} />
      {notice && (
        <button className="notice" onClick={() => setNotice("")}>
          {notice}
          <X size={16} />
        </button>
      )}
      <section className="panel registry">
        <div className="panel-title">
          <ClipboardList size={21} />
          <h2>All appointments</h2>
          <span className="count">{visible.length}</span>
          <button
            className="outline"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              await reload();
              setBusy(false);
            }}
          >
            <RefreshCw className={busy ? "spin" : ""} size={15} />
            Refresh
          </button>
        </div>
        <div className="filters">
          <select
            aria-label="Filter by doctor"
            value={doctor}
            onChange={(e) => select(e.target.value)}
          >
            <option value="">All doctors</option>
            {doctors.map((d) => (
              <option value={d.id} key={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <input
            type="date"
            aria-label="Filter by date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          {(date || doctor) && (
            <button
              onClick={() => {
                select("");
                setDate("");
              }}
            >
              Clear filters
            </button>
          )}
          <small>Auto-refresh every 5 seconds</small>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {["Patient", "Doctor", "Date", "Time", "Status"].map((h) => (
                  <th key={h}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((v) => (
                <tr key={v.id}>
                  <td>
                    <div className="doc">
                      <span
                        className={
                          "avatar " + v.patient?.split(" ")[0].toLowerCase()
                        }
                      >
                        {initials(v.patient!)}
                      </span>
                      <div>
                        <b>{v.patient}</b>
                        {v.reason && <small>{v.reason}</small>}
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="doc">
                      <Portrait id={v.doctor} />
                      <div>
                        <b>{doc(v.doctor).name}</b>
                        <small>{doc(v.doctor).speciality}</small>
                      </div>
                    </div>
                  </td>
                  <td>{full(v.start.slice(0, 10))}</td>
                  <td>{v.start.slice(11)}</td>
                  <td>
                    <span className={"status " + v.status}>
                      {v.status === "BOOKED" ? "Booked" : "Cancelled"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visible.length && (
          <div className="empty">No appointments match these filters.</div>
        )}
      </section>
      <section className="panel history">
        <div className="panel-title">
          <History size={21} />
          <h2>Change history</h2>
          <span className="count">{changes.length}</span>
        </div>
        {!changes.length && (
          <p>
            Confirmed bookings, reschedules and cancellations will appear here.
          </p>
        )}
        {changes.map((c) => (
          <article key={c.id}>
            <div>
              <strong>{action[c.action]}</strong> · {c.patient} with{" "}
              {doc(c.doctor).name}
              <small>
                By {c.actor} · {full(c.at)} PKT
              </small>
            </div>
            <div>
              {c.old && <div>Previous · {full(c.old)}</div>}
              {c.next && <div>New · {full(c.next)}</div>}
            </div>
          </article>
        ))}
      </section>
      <div className="end">
        <button
          className="outline red"
          disabled={busy}
          onClick={() => dialog.current?.showModal()}
        >
          <RotateCcw size={16} />
          Reset demo data
        </button>
      </div>
      <dialog ref={dialog} aria-labelledby="reset-title">
        <h2 id="reset-title">Reset demo data?</h2>
        <p>
          This clears all conversations, proposals and changes for everyone and
          restores the original three appointments.
        </p>
        <div className="flex justify-end gap-2">
          <button className="outline" onClick={() => dialog.current?.close()}>
            Keep data
          </button>
          <button className="primary danger" disabled={busy} onClick={reset}>
            Reset demo data
          </button>
        </div>
      </dialog>
    </div>
  );
}
