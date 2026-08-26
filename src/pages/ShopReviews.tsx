import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api, fmtDateTime } from "../api";
import type { ShopReview } from "../types";

type Data = {
  shop: { id: string; name: string; ratingAvg: number; ratingCount: number };
  reviews: ShopReview[];
};

// Moderation view for one shop's reviews. Reviews feed the shop's rating, which
// drives list order in the app and Barber-of-the-Week eligibility, so removing
// an abusive or mistaken one is a real lever. Deleting recomputes the rating
// server-side in the same transaction.
export default function ShopReviews() {
  const { id } = useParams();
  const [data, setData] = useState<Data | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    api<Data>(`/api/admin/shops/${id}/reviews`)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);
  useEffect(load, [load]);

  async function remove(review: ShopReview) {
    if (
      !confirm(
        `Delete this ${review.rating}★ review from ${review.customer}?\n\n“${review.comment}”\n\nThe shop's rating is recalculated. This can't be undone.`,
      )
    ) {
      return;
    }
    setDeleting(review.id);
    setError("");
    try {
      await api(`/api/admin/reviews/${review.id}`, { method: "DELETE" });
      load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to delete");
    } finally {
      setDeleting(null);
    }
  }

  return (
    <>
      <p className="page-sub" style={{ marginBottom: 12 }}>
        <Link to="/shops">← Barbershops</Link>
      </p>
      <h1 className="page-title">{data ? `${data.shop.name} — reviews` : "Reviews"}</h1>
      {data && (
        <p className="page-sub">
          {data.shop.ratingCount > 0
            ? `★ ${data.shop.ratingAvg.toFixed(1)} across ${data.shop.ratingCount} review${data.shop.ratingCount === 1 ? "" : "s"}`
            : "No reviews yet."}
        </p>
      )}
      {error && <div className="error-box">{error}</div>}
      {loading && <p className="muted">Loading…</p>}
      {data && data.reviews.length === 0 && !loading && (
        <div className="card"><p className="muted">This shop has no reviews.</p></div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {data?.reviews.map((r) => (
          <div key={r.id} className="card">
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 6 }}>
              <Stars n={r.rating} />
              <strong>{r.customer}</strong>
              <span className="muted" style={{ marginLeft: "auto" }}>{fmtDateTime(r.createdAt)}</span>
              <button
                className="btn-danger btn-sm"
                onClick={() => remove(r)}
                disabled={deleting === r.id}
              >
                {deleting === r.id ? "Deleting…" : "Delete"}
              </button>
            </div>
            <div>{r.comment}</div>
          </div>
        ))}
      </div>
    </>
  );
}

function Stars({ n }: { n: number }) {
  const clamped = Math.max(0, Math.min(5, n));
  return (
    <span aria-label={`${clamped} out of 5`} title={`${clamped} / 5`}>
      <span style={{ color: "var(--gold, #c5a059)" }}>{"★".repeat(clamped)}</span>
      <span className="muted">{"★".repeat(5 - clamped)}</span>
    </span>
  );
}
