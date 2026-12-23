"use client";
import { useState } from "react";
import {
  Eye,
  EyeOff,
  ArrowRight,
  GraduationCap,
  ShieldCheck,
} from "lucide-react";
import Brand from "../brand";
import "./login.css";
export default function Form() {
  const [register, setRegister] = useState(false),
    [admin, setAdmin] = useState(false),
    [visible, setVisible] = useState(false),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <main className="login">
      <div className="loginArt" aria-hidden="true" />
      <section>
        <Brand />
        <div className="loginBody">
          <h1>{register ? "Create account" : "Welcome back"}</h1>
          <p>
            {register
              ? "Join your college timetable."
              : "Sign in to access your timetable."}
          </p>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = Object.fromEntries(new FormData(e.currentTarget));
              if (register && data.password !== data.confirm) {
                setError("Passwords do not match.");
                return;
              }
              setBusy(true);
              setError("");
              try {
                const r = await fetch("/api/auth", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    ...data,
                    action: register ? "register" : "login",
                    role: admin ? "admin" : "student",
                  }),
                });
                const result = await r.json();
                if (!r.ok) {
                  setError(result.error ?? "Please try again.");
                  return;
                }
                window.location.replace(result.url);
              } catch {
                setError("Connection failed. Please try again.");
              } finally {
                setBusy(false);
              }
            }}
          >
            <fieldset disabled={busy} key={String(register)}>
              {register && (
                <>
                  <div className="roles">
                    <button
                      type="button"
                      aria-pressed={!admin}
                      onClick={() => {
                        setAdmin(false);
                        setError("");
                      }}
                    >
                      <GraduationCap />
                      Student
                    </button>
                    <button
                      type="button"
                      aria-pressed={admin}
                      onClick={() => {
                        setAdmin(true);
                        setError("");
                      }}
                    >
                      <ShieldCheck />
                      Admin
                    </button>
                  </div>
                  <label>
                    Full name
                    <input
                      required
                      name="name"
                      autoComplete="name"
                      maxLength={70}
                    />
                  </label>
                </>
              )}
              <label>
                Email address
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@college.edu"
                />
              </label>
              <label>
                Password
                <span className="pw">
                  <input
                    required
                    name="password"
                    type={visible ? "text" : "password"}
                    minLength={8}
                    maxLength={128}
                    autoComplete={
                      register ? "new-password" : "current-password"
                    }
                    placeholder={
                      register ? "At least 8 characters" : "Enter password"
                    }
                  />
                  <button
                    type="button"
                    aria-label={visible ? "Hide password" : "Show password"}
                    onClick={() => setVisible(!visible)}
                  >
                    {visible ? <EyeOff /> : <Eye />}
                  </button>
                </span>
              </label>
              {register && (
                <label>
                  Confirm password
                  <input
                    name="confirm"
                    required
                    type={visible ? "text" : "password"}
                    autoComplete="new-password"
                  />
                </label>
              )}
              {register && admin && (
                <div className="adminEntry">
                  <label htmlFor="admin-code">Admin registration code</label>
                  <input
                    id="admin-code"
                    name="code"
                    required
                    type="password"
                    autoCapitalize="none"
                    autoComplete="off"
                    aria-describedby="admin-help"
                  />
                  <small id="admin-help">
                    Contact your college administrator for the registration
                    code. All admins can edit and publish the same college
                    timetable.
                  </small>
                </div>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="btn">
                {busy
                  ? "Please wait…"
                  : register
                    ? "Create account"
                    : "Sign in"}
                <ArrowRight size={19} />
              </button>
            </fieldset>
          </form>
          <div className="switchLogin">
            {register ? "Already registered?" : "New to ClassRescue?"}{" "}
            <button
              disabled={busy}
              onClick={() => {
                setRegister(!register);
                setError("");
                setVisible(false);
                setAdmin(false);
              }}
            >
              {register ? "Sign in" : "Create account"}
            </button>
          </div>
          <div className="demoLogin">
            <button
              type="button"
              className="demoBtn"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  const r = await fetch("/api/auth", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ action: "demo" }),
                  });
                  const result = await r.json();
                  if (!r.ok) {
                    setError(result.error ?? "Unable to start demo.");
                    return;
                  }
                  window.location.replace(result.url);
                } catch {
                  setError("Connection failed. Please try again.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Try demo workspace
              <ArrowRight size={17} />
            </button>
            <small>
              Opens an isolated sandbox timetable without affecting live college
              records.
            </small>
          </div>
        </div>
      </section>
    </main>
  );
}
