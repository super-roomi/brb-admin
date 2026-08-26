import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, setToken } from "../api";

type FromState = { from?: string; expired?: boolean } | null;

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as FromState;
  // Where the session was interrupted, so signing back in resumes there.
  const from = state?.from && state.from !== "/login" ? state.from : "/";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const res = await api<{ accessToken: string }>("/api/admin/login", {
        method: "POST",
        body: { email, password },
      });
      setToken(res.accessToken);
      navigate(from, { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <h1>
          BARBER<em> / </em>CONTROL
        </h1>
        <p>Administrator access only</p>
        {state?.expired && !error && (
          <div className="notice-box">Your session ended. Sign in to pick up where you left off.</div>
        )}
        {error && <div className="error-box">{error}</div>}
        <div className="field">
          <label className="label" htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="username"
            required
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
          />
        </div>
        <button className="btn-primary" style={{ width: "100%" }} disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
