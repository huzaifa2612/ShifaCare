"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowRight,
  CalendarDays,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  ShieldCheck,
  Building2,
} from "lucide-react";
import { Brand, Landscape } from "./art";
import { full } from "@/lib/clock";
import type { Dashboard } from "@/lib/types";
import { initials, ErrorBox, json } from "./shared";
import Patient from "./patient";
import Reception from "./reception";

const demo = [
  ["bilal", "Bilal Hassan"],
  ["usama", "Usama Tariq"],
  ["rabia", "Rabia Anwar"],
  ["hira", "Hira Siddiqui"],
  ["reception", "Reception admin"],
];
function Login({ reload }: { reload: () => Promise<void> }) {
  const [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [visible, toggle] = useState(false);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function login(email: string, password: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(
        "/api/session",
        json({ action: "login", email, password }),
      );
      if (!r.ok) throw Error((await r.json()).error);
      await reload();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Unable to sign in. Try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="login">
      <section className="mural">
        <Brand light />
        <div className="intro">
          <div className="location">
            <MapPin size={17} /> Family Clinic · Islamabad
          </div>
          <div className="slogan">
            Your care,
            <br />
            <em>on your time.</em>
          </div>
          <p>
            Book, reschedule and manage appointments in English or Roman Urdu.
          </p>
        </div>
        <Landscape />
      </section>
      <section className="form-side">
        <div className="login-inner">
          <div className="mobile-brand">
            <Brand />
          </div>
          <h1>Welcome back</h1>
          <p className="muted">Sign in to ShifaCare Family Clinic.</p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void login(email, password);
            }}
          >
            <label htmlFor="email">Email address</label>
            <div className="field">
              <Mail size={19} />
              <input
                id="email"
                placeholder="you@shifacare.example"
                type="email"
                required
                autoComplete="username"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <label htmlFor="password">Password</label>
            <div className="field">
              <LockKeyhole size={19} />
              <input
                id="password"
                type={visible ? "text" : "password"}
                placeholder="Enter your password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button
                type="button"
                aria-label={visible ? "Hide password" : "Show password"}
                onClick={() => toggle(!visible)}
              >
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            <ErrorBox message={error} />
            <button disabled={busy} className="primary sign">
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={18} />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={19} />
                </>
              )}
            </button>
          </form>
          <div className="separator">Quick demo access</div>
          <div className="accounts">
            {demo.map(([id, name]) => (
              <button
                disabled={busy}
                key={id}
                onClick={() =>
                  void login(id + "@shifacare.example", "Demo123!")
                }
              >
                <span className={"avatar " + id}>
                  {id === "reception" ? (
                    <Building2 size={18} />
                  ) : (
                    initials(name)
                  )}
                </span>
                {name}
                <ArrowRight size={15} />
              </button>
            ))}
          </div>
          <small className="hint">
            <ShieldCheck size={16} /> Fictional demo accounts · Select one to
            sign in
          </small>
        </div>
      </section>
    </main>
  );
}
export default function Clinic() {
  const [data, setData] = useState<Dashboard | null>(),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const revision = useRef(0);
  const update = useCallback((d: Dashboard | null) => {
    revision.current++;
    setData(d);
    setError("");
  }, []);
  const reload = useCallback(async () => {
    const version = ++revision.current;
    try {
      const r = await fetch("/api/dashboard", { cache: "no-store" });
      const d = await r.json();
      if (version !== revision.current) return;
      if (r.status === 401) return update(null);
      if (!r.ok) throw Error(d.error);
      update(d);
    } catch {
      if (version === revision.current)
        setError(
          "Cannot load the clinic. Check your connection and try again.",
        );
    }
  }, [update]);
  useEffect(() => {
    void reload();
  }, [reload]);
  const role = data?.user.role;
  useEffect(() => {
    if (!role) return;
    // Slower responses must be allowed to finish before the next poll.
    let refreshing = false;
    const refresh = async () => {
      if (document.visibilityState !== "visible" || refreshing) return;
      refreshing = true;
      try {
        await reload();
      } finally {
        refreshing = false;
      }
    };
    window.addEventListener("focus", refresh);
    const timer = setInterval(refresh, role === "reception" ? 5000 : 25000);
    return () => {
      window.removeEventListener("focus", refresh);
      clearInterval(timer);
    };
  }, [role, reload]);
  async function logout() {
    setBusy(true);
    try {
      const r = await fetch("/api/session", json({ action: "logout" }));
      if (!r.ok) throw Error();
      update(null);
    } catch {
      setError("Unable to sign out. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  if (data === undefined)
    return (
      <main className="splash">
        <Brand />
        {error ? (
          <>
            <ErrorBox message={error} />
            <button className="outline" onClick={reload}>
              Retry
            </button>
          </>
        ) : (
          <Activity size={32} className="pulse" />
        )}
      </main>
    );
  if (!data)
    return (
      <>
        <ErrorBox message={error} />
        <Login reload={reload} />
      </>
    );
  const user = data.user,
    admin = user.role === "reception";
  const props = {
    data,
    update: (next: Dashboard) => {
      // Ignore late streamed responses after a sign-out or account switch.
      revision.current++;
      setData((current) =>
        current?.user.id === next.user.id ? next : current,
      );
    },
    reload,
  };
  return (
    <>
      <header className="top">
        <div className="wrap flex items-center">
          <Brand />
          <div className="address">
            Family Clinic <span>·</span> Islamabad
          </div>
          <div className="profile">
            <span className={"avatar " + user.id}>
              {admin ? <Building2 size={18} /> : initials(user.name)}
            </span>
            <div>
              <b>{user.name}</b>
              <small>{admin ? "Administrator" : "Patient"}</small>
            </div>
          </div>
          <button
            disabled={busy}
            className="logout"
            onClick={logout}
            aria-label="Sign out"
          >
            <LogOut size={18} />
            <span>Sign out</span>
          </button>
        </div>
      </header>
      <main className="wrap main">
        <div className="heading">
          <h1>
            {admin
              ? "Reception dashboard"
              : "Good " +
                (Number(data.time.slice(0, 2)) < 12
                  ? "morning"
                  : Number(data.time.slice(0, 2)) < 17
                    ? "afternoon"
                    : "evening") +
                ", " +
                user.name.split(" ")[0]}
          </h1>
          <div className="date">
            <CalendarDays size={18} />
            <span>Clinic date</span> {full(data.today)} <span>·</span>{" "}
            {data.time} PKT
          </div>
        </div>
        <ErrorBox message={error} />
        {admin ? (
          <Reception {...props} />
        ) : (
          <Patient key={user.id} {...props} />
        )}
      </main>
    </>
  );
}
