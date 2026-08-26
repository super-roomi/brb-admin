import { useState } from "react";
import { api } from "../api";

// A platform-wide announcement, delivered to every customer's in-app feed and
// as a push. It rides the same paced broadcast engine as Barber of the Week
// (the backend meters the push wave out over minutes), so this form only has to
// collect the copy and hand it off.
export default function Announcements() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sentTo, setSentTo] = useState<number | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (
      !confirm(
        `Send this announcement to every customer?\n\n“${title.trim()}”\n\nIt goes to their in-app feed and as a push notification. This can't be recalled.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError("");
    setSentTo(null);
    try {
      const r = await api<{ ok: boolean; users: number }>("/api/admin/announcements", {
        method: "POST",
        body: { title: title.trim(), body: body.trim() },
      });
      setSentTo(r.users);
      setTitle("");
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="page-title">Announcements</h1>
      <p className="page-sub">
        Send a message to every customer — Eid hours, a new city launch, a promotion. It reaches
        their in-app feed immediately and arrives as a push over the next few minutes.
      </p>

      {error && <div className="error-box">{error}</div>}
      {sentTo !== null && (
        <div className="error-box" style={{ background: "var(--ok-bg)", color: "var(--ok)" }}>
          Sent to {sentTo.toLocaleString()} customer{sentTo === 1 ? "" : "s"}. Pushes are rolling
          out gradually.
        </div>
      )}

      <form className="card" style={{ maxWidth: 560 }} onSubmit={submit}>
        <div className="field">
          <label className="label" htmlFor="title">Title</label>
          <input
            id="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={80}
            minLength={3}
            required
            placeholder="Eid hours"
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="body">Message</label>
          <textarea
            id="body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={300}
            minLength={3}
            required
            placeholder="We're open 10am–4pm during Eid. See you there!"
          />
          <p className="muted" style={{ marginTop: 4 }}>{body.length}/300</p>
        </div>
        <button className="btn-gold" disabled={busy || title.trim().length < 3 || body.trim().length < 3}>
          {busy ? "Sending…" : "Send to all customers"}
        </button>
      </form>
    </>
  );
}
