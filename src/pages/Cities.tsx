import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import type { City } from "../types";

// City management. Until now cities were create-only (inline in the shop form),
// so a typo was permanent and silently split every shop under it. Here a city
// can be renamed, merged into another (which reassigns its shops), or deleted
// once empty.
export default function Cities() {
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newName, setNewName] = useState("");

  const load = useCallback(() => {
    setLoading(true);
    api<{ cities: City[] }>("/api/admin/cities")
      .then((r) => setCities(r.cities))
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);
  useEffect(load, [load]);

  function run(p: Promise<unknown>) {
    setError("");
    p.then(load).catch((e) => setError(e instanceof Error ? e.message : "Failed"));
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    run(api("/api/admin/cities", { method: "POST", body: { name: newName.trim() } }));
    setNewName("");
  }

  function rename(city: City) {
    const name = prompt(`Rename “${city.name}” to:`, city.name);
    if (!name || name.trim() === city.name) return;
    run(api(`/api/admin/cities/${city.id}`, { method: "PATCH", body: { name: name.trim() } }));
  }

  function remove(city: City) {
    if ((city.shopCount ?? 0) > 0) {
      setError(`${city.name} still has shops. Merge it into another city first.`);
      return;
    }
    if (!confirm(`Delete “${city.name}”?`)) return;
    run(api(`/api/admin/cities/${city.id}`, { method: "DELETE" }));
  }

  function merge(city: City) {
    const others = cities.filter((c) => c.id !== city.id);
    if (others.length === 0) {
      setError("There is no other city to merge into.");
      return;
    }
    const list = others.map((c, i) => `${i + 1}. ${c.name}`).join("\n");
    const pick = prompt(
      `Merge “${city.name}” (${city.shopCount ?? 0} shop${city.shopCount === 1 ? "" : "s"}) into which city?\n\n${list}\n\nEnter a number:`,
    );
    if (pick === null) return;
    const idx = Number(pick) - 1;
    const into = others[idx];
    if (!into) {
      setError("That wasn't one of the listed cities.");
      return;
    }
    if (!confirm(`Move every shop from “${city.name}” into “${into.name}”, then delete “${city.name}”?`)) {
      return;
    }
    run(api(`/api/admin/cities/${city.id}/merge`, { method: "POST", body: { intoId: into.id } }));
  }

  return (
    <>
      <div className="toolbar">
        <div>
          <h1 className="page-title">Cities</h1>
          <p className="page-sub" style={{ marginBottom: 0 }}>
            The list customers filter by. Renaming fixes a typo everywhere at once.
          </p>
        </div>
        <form onSubmit={add} style={{ display: "flex", gap: 8 }}>
          <input
            aria-label="New city name"
            placeholder="New city name…"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            style={{ width: 200 }}
          />
          <button className="btn-gold" disabled={!newName.trim()}>Add</button>
        </form>
      </div>
      {error && <div className="error-box">{error}</div>}
      <table>
        <thead>
          <tr>
            <th>City</th>
            <th>Slug</th>
            <th>Shops</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {loading && (
            <tr>
              <td colSpan={4} className="muted">Loading…</td>
            </tr>
          )}
          {!loading && cities.map((c) => (
            <tr key={c.id}>
              <td><strong>{c.name}</strong></td>
              <td className="mono">{c.slug}</td>
              <td className="mono">{c.shopCount ?? 0}</td>
              <td style={{ whiteSpace: "nowrap" }}>
                <button className="btn-ghost btn-sm" onClick={() => rename(c)}>Rename</button>{" "}
                <button className="btn-ghost btn-sm" onClick={() => merge(c)}>Merge…</button>{" "}
                <button
                  className="btn-danger btn-sm"
                  onClick={() => remove(c)}
                  disabled={(c.shopCount ?? 0) > 0}
                  title={(c.shopCount ?? 0) > 0 ? "Merge its shops away first" : "Delete city"}
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
          {!loading && cities.length === 0 && (
            <tr>
              <td colSpan={4} className="muted">No cities yet.</td>
            </tr>
          )}
        </tbody>
      </table>
    </>
  );
}
