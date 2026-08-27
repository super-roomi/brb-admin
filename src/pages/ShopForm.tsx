import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import type { City, ShopDetail } from "../types";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

type HourRow = { enabled: boolean; open: string; close: string };
type ServiceRow = {
  id?: string;
  name: string;
  nameAr: string;
  nameCkb: string;
  durationMin: number;
  price: number;
  isActive: boolean;
  // Mirrors Service.isStandard. The backend refuses to deactivate this one even
  // if it is missing from the payload, so removing it here only LOOKED like it
  // worked — the row came back on the next load.
  isStandard?: boolean;
};
type BarberRow = { id?: string; name: string; nameAr: string; nameCkb: string; email: string; isActive: boolean; autoApprove: boolean };

const minutesToTime = (m: number) =>
  `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const timeToMinutes = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};

const defaultHours = (): HourRow[] =>
  WEEKDAYS.map((_, weekday) => ({
    enabled: weekday !== 5, // Friday closed by default
    open: "10:00",
    close: "21:00",
  }));

export default function ShopForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [cities, setCities] = useState<City[]>([]);
  const [name, setName] = useState("");
  const [nameAr, setNameAr] = useState("");
  const [nameCkb, setNameCkb] = useState("");
  const [description, setDescription] = useState("");
  const [descriptionAr, setDescriptionAr] = useState("");
  const [descriptionCkb, setDescriptionCkb] = useState("");
  const [address, setAddress] = useState("");
  const [phone, setPhone] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [cityId, setCityId] = useState("");
  const [newCity, setNewCity] = useState("");
  const [chairCount, setChairCount] = useState(2);
  const [bufferMin, setBufferMin] = useState(0);
  const [referralDiscount, setReferralDiscount] = useState(0);
  // Day count the admin types; persisted as an absolute instant. Blank = leave
  // the shop's current expiry untouched (so an unrelated re-save doesn't reset
  // or extend a running promo).
  const [discountDays, setDiscountDays] = useState("");
  const [loadedDiscountExpiresAt, setLoadedDiscountExpiresAt] = useState<string | null>(null);
  const [latitude, setLatitude] = useState("");
  const [longitude, setLongitude] = useState("");
  const [locationLabel, setLocationLabel] = useState("");
  const [locationLabelAr, setLocationLabelAr] = useState("");
  const [locationLabelCkb, setLocationLabelCkb] = useState("");
  const [instagramUrl, setInstagramUrl] = useState("");
  const [facebookUrl, setFacebookUrl] = useState("");
  const [tiktokUrl, setTiktokUrl] = useState("");
  const [snapchatUrl, setSnapchatUrl] = useState("");
  const [hours, setHours] = useState<HourRow[]>(defaultHours);
  const [services, setServices] = useState<ServiceRow[]>([
    { name: "Classic Haircut", nameAr: "", nameCkb: "", durationMin: 30, price: 15000, isActive: true },
  ]);
  const [barbers, setBarbers] = useState<BarberRow[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [loaded, setLoaded] = useState(!editing);
  // Set once the admin has touched anything, cleared the moment a save starts.
  // A ref, not state: nothing renders from it, and re-rendering the whole form
  // on the first keystroke would be a waste.
  const dirty = useRef(false);

  // This form holds ~25 fields plus services, barbers and opening hours, so
  // discarding it costs real work. The browser's own prompt covers closing the
  // tab and reloading; an expiring session no longer reloads the document at
  // all (see setSessionExpiredHandler in api.ts), which leaves the form mounted
  // and its contents intact.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (!dirty.current) return;
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);

  useEffect(() => {
    api<{ cities: City[] }>("/api/admin/cities")
      .then((r) => {
        setCities(r.cities);
        setCityId((prev) => prev || r.cities[0]?.id || "");
      })
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    if (!id) return;
    api<{ shop: ShopDetail }>(`/api/admin/shops/${id}`)
      .then(({ shop }) => {
        setName(shop.name);
        setNameAr(shop.nameAr ?? "");
        setNameCkb(shop.nameCkb ?? "");
        setDescription(shop.description);
        setDescriptionAr(shop.descriptionAr ?? "");
        setDescriptionCkb(shop.descriptionCkb ?? "");
        setAddress(shop.address);
        setPhone(shop.phone);
        setImageUrl(shop.imageUrl ?? "");
        setCityId(shop.cityId);
        setChairCount(shop.chairCount);
        setBufferMin(shop.bufferMin ?? 0);
        setReferralDiscount(shop.referralDiscount ?? 0);
        setLoadedDiscountExpiresAt(shop.discountExpiresAt);
        // Leave the day box blank on load: blank means "keep the existing end
        // date exactly", so editing an unrelated field never drifts a running
        // promo. Typing a number resets the timer from today.
        setDiscountDays("");
        setLatitude(shop.latitude?.toString() ?? "");
        setLongitude(shop.longitude?.toString() ?? "");
        setLocationLabel(shop.locationLabel ?? "");
        setLocationLabelAr(shop.locationLabelAr ?? "");
        setLocationLabelCkb(shop.locationLabelCkb ?? "");
        setInstagramUrl(shop.instagramUrl ?? "");
        setFacebookUrl(shop.facebookUrl ?? "");
        setTiktokUrl(shop.tiktokUrl ?? "");
        setSnapchatUrl(shop.snapchatUrl ?? "");
        setBarbers(
          shop.barbers
            .filter((b) => b.isActive)
            .map((b) => ({
              id: b.id,
              name: b.name,
              nameAr: b.nameAr ?? "",
              nameCkb: b.nameCkb ?? "",
              email: b.email,
              isActive: true,
              autoApprove: b.autoApprove,
            })),
        );
        setHours(
          WEEKDAYS.map((_, weekday) => {
            const h = shop.openingHours.find((x) => x.weekday === weekday);
            return h
              ? { enabled: true, open: minutesToTime(h.openMinute), close: minutesToTime(h.closeMinute) }
              : { enabled: false, open: "10:00", close: "21:00" };
          }),
        );
        setServices(
          shop.services
            .filter((s) => s.isActive)
            .map((s) => ({
              id: s.id,
              name: s.name,
              nameAr: s.nameAr ?? "",
              nameCkb: s.nameCkb ?? "",
              durationMin: s.durationMin,
              price: s.price,
              isActive: true,
              isStandard: s.isStandard,
            })),
        );
        setLoaded(true);
      })
      .catch((e) => setError(e.message));
  }, [id]);

  const coordsValid = useMemo(() => {
    const latEmpty = latitude.trim() === "";
    const lngEmpty = longitude.trim() === "";
    if (latEmpty && lngEmpty) return true; // location is optional
    if (latEmpty !== lngEmpty) return false; // both or neither
    const lat = Number(latitude);
    const lng = Number(longitude);
    return Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;
  }, [latitude, longitude]);

  const valid = useMemo(
    () =>
      name.trim().length >= 2 &&
      description.trim().length >= 10 &&
      address.trim().length >= 5 &&
      phone.trim().length >= 8 &&
      services.length > 0 &&
      hours.some((h) => h.enabled) &&
      coordsValid,
    [name, description, address, phone, services, hours, coordsValid],
  );

  // Pasting "35.5647, 45.4164" (Google Maps format) into the latitude field
  // fills both coordinates.
  function onLatitudeChange(value: string) {
    const parts = value.split(",");
    if (parts.length === 2 && parts[1].trim() !== "") {
      setLatitude(parts[0].trim());
      setLongitude(parts[1].trim());
    } else {
      setLatitude(value);
    }
  }

  async function addCity() {
    if (newCity.trim().length < 2) return;
    try {
      const r = await api<{ city: City }>("/api/admin/cities", {
        method: "POST",
        body: { name: newCity.trim() },
      });
      setCities((prev) => [...prev, r.city].sort((a, b) => a.name.localeCompare(b.name)));
      setCityId(r.city.id);
      setNewCity("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to add city");
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    dirty.current = false;
    const body = {
      name: name.trim(),
      nameAr: nameAr.trim(),
      nameCkb: nameCkb.trim(),
      description: description.trim(),
      descriptionAr: descriptionAr.trim(),
      descriptionCkb: descriptionCkb.trim(),
      address: address.trim(),
      phone: phone.trim(),
      imageUrl: imageUrl.trim() || null,
      cityId,
      chairCount,
      bufferMin,
      referralDiscount,
      discountExpiresAt:
        referralDiscount <= 0
          ? null
          : discountDays.trim() !== "" && Number(discountDays) > 0
            ? new Date(Date.now() + Number(discountDays) * 86_400_000).toISOString()
            : loadedDiscountExpiresAt,
      latitude: latitude.trim() === "" ? null : Number(latitude),
      longitude: longitude.trim() === "" ? null : Number(longitude),
      locationLabel: locationLabel.trim(),
      locationLabelAr: locationLabelAr.trim(),
      locationLabelCkb: locationLabelCkb.trim(),
      instagramUrl: instagramUrl.trim(),
      facebookUrl: facebookUrl.trim(),
      tiktokUrl: tiktokUrl.trim(),
      snapchatUrl: snapchatUrl.trim(),
      openingHours: hours
        .map((h, weekday) => ({ weekday, openMinute: timeToMinutes(h.open), closeMinute: timeToMinutes(h.close), enabled: h.enabled }))
        .filter((h) => h.enabled)
        .map(({ enabled: _e, ...h }) => h),
      services: services.map((s) => ({
        ...s,
        name: s.name.trim(),
        nameAr: s.nameAr.trim(),
        nameCkb: s.nameCkb.trim(),
      })),
      barbers: barbers
        .filter((b) => b.name.trim() && b.email.trim())
        .map((b) => ({
          ...b,
          name: b.name.trim(),
          nameAr: b.nameAr.trim(),
          nameCkb: b.nameCkb.trim(),
          email: b.email.trim(),
        })),
    };
    try {
      if (editing) {
        await api(`/api/admin/shops/${id}`, { method: "PATCH", body });
      } else {
        await api("/api/admin/shops", { method: "POST", body });
      }
      navigate("/shops");
    } catch (err) {
      dirty.current = true; // the work is still only in the browser
      setError(err instanceof Error ? err.message : "Save failed");
      setBusy(false);
    }
  }

  if (!loaded) return <p className="muted">Loading…</p>;

  return (
    <>
      <h1 className="page-title">{editing ? "Edit barbershop" : "Add barbershop"}</h1>
      <p className="page-sub">
        {editing
          ? "Changes go live immediately for a visible, subscribed shop."
          : "New shops start hidden — assign a subscription and flip visibility to publish."}
      </p>
      {error && <div className="error-box">{error}</div>}

      <form
        onSubmit={submit}
        onInput={() => {
          dirty.current = true;
        }}
        onChange={() => {
          dirty.current = true;
        }}
        style={{ display: "grid", gap: 24, maxWidth: 760 }}
      >
        <div className="card">
          <div className="row">
            <div className="field">
              <label className="label">Name (English)</label>
              <input value={name} onChange={(e) => setName(e.target.value)} required />
              <input
                dir="rtl"
                style={{ marginTop: 6 }}
                aria-label="Name Arabic"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                placeholder="الاسم بالعربية (اختياري)"
              />
              <input
                dir="rtl"
                style={{ marginTop: 6 }}
                aria-label="Name Kurdish"
                value={nameCkb}
                onChange={(e) => setNameCkb(e.target.value)}
                placeholder="ناو بە کوردی (ئارەزوومەندانە)"
              />
            </div>
            <div className="field">
              <label className="label">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+9647501234567"
                required
              />
            </div>
          </div>
          <div className="field">
            <label className="label">Description (English)</label>
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} required />
            <textarea
              dir="rtl"
              style={{ marginTop: 6 }}
              aria-label="Description Arabic"
              value={descriptionAr}
              onChange={(e) => setDescriptionAr(e.target.value)}
              placeholder="الوصف بالعربية (اختياري)"
            />
            <textarea
              dir="rtl"
              style={{ marginTop: 6 }}
              aria-label="Description Kurdish"
              value={descriptionCkb}
              onChange={(e) => setDescriptionCkb(e.target.value)}
              placeholder="وەسف بە کوردی (ئارەزوومەندانە)"
            />
          </div>
          <div className="row">
            <div className="field">
              <label className="label">Address</label>
              <input value={address} onChange={(e) => setAddress(e.target.value)} required />
            </div>
            <div className="field">
              <label className="label">Image URL</label>
              <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…" />
            </div>
          </div>
          <div className="row">
            <div className="field">
              <label className="label">City</label>
              <select value={cityId} onChange={(e) => setCityId(e.target.value)}>
                {cities.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                <input
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="Add new city…"
                />
                <button type="button" className="btn-ghost" onClick={addCity}>
                  Add
                </button>
              </div>
            </div>
            <div className="field">
              <label className="label">Chairs (parallel bookings)</label>
              <input
                type="number"
                min={1}
                max={50}
                value={chairCount}
                onChange={(e) => setChairCount(Number(e.target.value))}
              />
            </div>
          </div>
          <div className="field">
            <label className="label">Grace period between bookings (minutes)</label>
            <input
              type="number"
              min={0}
              max={180}
              step={5}
              value={bufferMin}
              onChange={(e) => setBufferMin(Math.max(0, Number(e.target.value) || 0))}
            />
            <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
              Rest time a barber gets after each booking before the next one can start —
              e.g. 20 means a cut ending 6:30 blocks the same barber until 6:50. 0 allows
              back-to-back bookings. Applies immediately to the slots customers see.
            </p>
          </div>
          <div className="field">
            <label className="label">Bring-a-friend discount (IQD per person)</label>
            <input
              type="number"
              min={0}
              max={1000000}
              step={500}
              value={referralDiscount}
              onChange={(e) => setReferralDiscount(Math.max(0, Number(e.target.value) || 0))}
            />
            <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
              {referralDiscount > 0 ? (
                <>
                  <strong>Live.</strong> Two customers who book this shop, share an invite
                  code and both scan the barber&rsquo;s QR at the chair each get{" "}
                  {referralDiscount.toLocaleString("en-US")} IQD off — so this shop gives away{" "}
                  {(referralDiscount * 2).toLocaleString("en-US")} IQD per pair. The barber
                  funds it: their recorded earnings drop by the same amount.
                </>
              ) : (
                <>
                  <strong>Off.</strong> Set an amount to run the offer at this shop. Existing
                  pairs keep the amount they were promised when they paired.
                </>
              )}
            </p>
            {referralDiscount > 0 && (
              <div style={{ marginTop: 10 }}>
                <label className="label">Run for (days) — blank = until turned off</label>
                <input
                  type="number"
                  min={0}
                  step={1}
                  value={discountDays}
                  onChange={(e) => setDiscountDays(e.target.value.replace(/[^0-9]/g, ""))}
                  placeholder="e.g. 7"
                  style={{ maxWidth: 160 }}
                />
                <p className="muted" style={{ marginTop: 6, fontSize: 13 }}>
                  {discountDays.trim() !== "" && Number(discountDays) > 0
                    ? `Ends automatically ~${discountDays} day${Number(discountDays) === 1 ? "" : "s"} after you save.`
                    : loadedDiscountExpiresAt
                      ? `Currently ends ${new Date(loadedDiscountExpiresAt).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })}. Leave blank to keep that date; enter a number to reset the timer.`
                      : "No end date — runs until you set the discount to 0."}
                </p>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Opening hours</h3>
          <div className="hours-grid">
            {WEEKDAYS.map((day, i) => (
              <HourEditor
                key={day}
                day={day}
                row={hours[i]}
                onChange={(row) => setHours((prev) => prev.map((h, j) => (j === i ? row : h)))}
              />
            ))}
          </div>
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 14 }}>Services</h3>
          {services.map((s, i) => (
            <div key={s.id ?? `new-${i}`} style={{ marginBottom: 12 }}>
              {s.isStandard && (
                <span className="badge gold" style={{ marginBottom: 6 }}>
                  Standard — always offered
                </span>
              )}
              <div className="svc-row">
                <input
                  aria-label="Service name"
                  value={s.name}
                  onChange={(e) => updateSvc(i, { name: e.target.value })}
                  placeholder="Service name (English)"
                  required
                />
                <input
                  aria-label="Duration minutes"
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={s.durationMin}
                  onChange={(e) => updateSvc(i, { durationMin: Number(e.target.value) })}
                />
                <input
                  aria-label="Price IQD"
                  type="number"
                  min={0}
                  step={500}
                  value={s.price}
                  onChange={(e) => updateSvc(i, { price: Number(e.target.value) })}
                />
                <span className="muted">min / IQD</span>
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  aria-label={s.isStandard ? "Standard service cannot be removed" : "Remove service"}
                  onClick={() => setServices((prev) => prev.filter((_, j) => j !== i))}
                  disabled={services.length === 1 || !!s.isStandard}
                  title={
                    s.isStandard
                      ? "The standard combo stays on every shop — quick booking preselects it. Rename or reprice it instead."
                      : "Remove service"
                  }
                >
                  ✕
                </button>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <input
                  dir="rtl"
                  style={{ flex: 1 }}
                  aria-label="Service name Arabic"
                  value={s.nameAr}
                  onChange={(e) => updateSvc(i, { nameAr: e.target.value })}
                  placeholder="الاسم بالعربية (اختياري)"
                />
                <input
                  dir="rtl"
                  style={{ flex: 1 }}
                  aria-label="Service name Kurdish"
                  value={s.nameCkb}
                  onChange={(e) => updateSvc(i, { nameCkb: e.target.value })}
                  placeholder="ناو بە کوردی (ئارەزوومەندانە)"
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() =>
              setServices((prev) => [
                ...prev,
                { name: "", nameAr: "", nameCkb: "", durationMin: 30, price: 10000, isActive: true },
              ])
            }
          >
            + Add service
          </button>
          {editing && (
            <p className="muted" style={{ marginTop: 10 }}>
              Removing a service deactivates it (existing bookings keep their history).
            </p>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Barbers</h3>
          <p className="muted" style={{ marginBottom: 14 }}>
            Customers can pick a specific barber when booking. Each barber signs into the
            mobile app with this Google account email to see their own stats.
          </p>
          {barbers.map((b, i) => (
            <div key={b.id ?? `new-${i}`} style={{ marginBottom: 12 }}>
              <div className="svc-row" style={{ gridTemplateColumns: "2fr 2fr 36px" }}>
                <input
                  aria-label="Barber name"
                  value={b.name}
                  onChange={(e) => updateBarber(i, { name: e.target.value })}
                  placeholder="Barber name (English)"
                />
                <input
                  aria-label="Barber email"
                  value={b.email}
                  onChange={(e) => updateBarber(i, { email: e.target.value })}
                  placeholder="barber@gmail.com"
                />
                <button
                  type="button"
                  className="btn-danger btn-sm"
                  aria-label="Remove barber"
                  onClick={() => setBarbers((prev) => prev.filter((_, j) => j !== i))}
                >
                  ✕
                </button>
              </div>
              <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
                <input
                  dir="rtl"
                  style={{ flex: 1 }}
                  aria-label="Barber name Arabic"
                  value={b.nameAr}
                  onChange={(e) => updateBarber(i, { nameAr: e.target.value })}
                  placeholder="الاسم بالعربية (اختياري)"
                />
                <input
                  dir="rtl"
                  style={{ flex: 1 }}
                  aria-label="Barber name Kurdish"
                  value={b.nameCkb}
                  onChange={(e) => updateBarber(i, { nameCkb: e.target.value })}
                  placeholder="ناو بە کوردی (ئارەزوومەندانە)"
                />
              </div>
              <label style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={b.autoApprove}
                  onChange={(e) => updateBarber(i, { autoApprove: e.target.checked })}
                  style={{ width: 16, height: 16 }}
                />
                <span>
                  Auto-approve bookings
                  <span className="muted"> — confirm instantly instead of leaving requests PENDING</span>
                </span>
              </label>
            </div>
          ))}
          <button
            type="button"
            className="btn-ghost btn-sm"
            onClick={() =>
              setBarbers((prev) => [...prev, { name: "", nameAr: "", nameCkb: "", email: "", isActive: true, autoApprove: false }])
            }
          >
            + Add barber
          </button>
          {editing && (
            <p className="muted" style={{ marginTop: 10 }}>
              Removing a barber deactivates them (past bookings and earnings are kept).
            </p>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Location on map</h3>
          <p className="muted" style={{ marginBottom: 14 }}>
            Shown as a map with a pin on the shop page in the app. In Google Maps,
            right-click the shop and click the coordinates to copy them — then paste
            into the latitude field (both fields fill automatically).
          </p>
          {!coordsValid && (
            <div className="error-box">
              Enter both latitude (−90…90) and longitude (−180…180), or leave both empty.
            </div>
          )}
          <div className="row">
            <div className="field">
              <label className="label">Latitude</label>
              <input
                value={latitude}
                onChange={(e) => onLatitudeChange(e.target.value)}
                placeholder="35.5647"
                inputMode="decimal"
              />
            </div>
            <div className="field">
              <label className="label">Longitude</label>
              <input
                value={longitude}
                onChange={(e) => setLongitude(e.target.value)}
                placeholder="45.4164"
                inputMode="decimal"
              />
            </div>
          </div>
          <div className="field" style={{ marginTop: 14 }}>
            <label className="label">Location label (English) — e.g. landmark or area</label>
            <input
              value={locationLabel}
              onChange={(e) => setLocationLabel(e.target.value)}
              placeholder="Near Family Mall"
            />
            <input
              dir="rtl"
              style={{ marginTop: 6 }}
              aria-label="Location label Arabic"
              value={locationLabelAr}
              onChange={(e) => setLocationLabelAr(e.target.value)}
              placeholder="الموقع بالعربية (اختياري)"
            />
            <input
              dir="rtl"
              style={{ marginTop: 6 }}
              aria-label="Location label Kurdish"
              value={locationLabelCkb}
              onChange={(e) => setLocationLabelCkb(e.target.value)}
              placeholder="ناونیشان بە کوردی (ئارەزوومەندانە)"
            />
          </div>
          {coordsValid && latitude.trim() !== "" && (
            <a
              href={`https://www.openstreetmap.org/?mlat=${latitude.trim()}&mlon=${longitude.trim()}#map=17/${latitude.trim()}/${longitude.trim()}`}
              target="_blank"
              rel="noreferrer"
            >
              <button type="button" className="btn-ghost btn-sm">Preview on OpenStreetMap ↗</button>
            </a>
          )}
        </div>

        <div className="card">
          <h3 style={{ marginBottom: 4 }}>Social media</h3>
          <p className="muted" style={{ marginBottom: 14 }}>
            Shown on the shop page in the app. Leave blank to hide.
          </p>
          <div className="row">
            <div className="field">
              <label className="label">Instagram URL</label>
              <input value={instagramUrl} onChange={(e) => setInstagramUrl(e.target.value)} placeholder="https://instagram.com/…" />
            </div>
            <div className="field">
              <label className="label">Facebook URL</label>
              <input value={facebookUrl} onChange={(e) => setFacebookUrl(e.target.value)} placeholder="https://facebook.com/…" />
            </div>
          </div>
          <div className="row">
            <div className="field">
              <label className="label">TikTok URL</label>
              <input value={tiktokUrl} onChange={(e) => setTiktokUrl(e.target.value)} placeholder="https://tiktok.com/@…" />
            </div>
            <div className="field">
              <label className="label">Snapchat URL</label>
              <input value={snapchatUrl} onChange={(e) => setSnapchatUrl(e.target.value)} placeholder="https://snapchat.com/add/…" />
            </div>
          </div>
        </div>

        <div style={{ display: "flex", gap: 12 }}>
          <button className="btn-gold" disabled={!valid || busy}>
            {busy ? "Saving…" : editing ? "Save changes" : "Create barbershop"}
          </button>
          <Link to="/shops">
            <button type="button" className="btn-ghost">Cancel</button>
          </Link>
        </div>
      </form>
    </>
  );

  function updateSvc(i: number, patch: Partial<ServiceRow>) {
    setServices((prev) => prev.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  }

  function updateBarber(i: number, patch: Partial<BarberRow>) {
    setBarbers((prev) => prev.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  }
}

function HourEditor({
  day,
  row,
  onChange,
}: {
  day: string;
  row: HourRow;
  onChange: (r: HourRow) => void;
}) {
  return (
    <>
      <span style={{ fontSize: 14 }}>{day}</span>
      <input
        type="checkbox"
        aria-label={`Open on ${day}`}
        checked={row.enabled}
        onChange={(e) => onChange({ ...row, enabled: e.target.checked })}
        style={{ width: 16, height: 16 }}
      />
      <input
        type="time"
        aria-label={`${day} opening time`}
        value={row.open}
        disabled={!row.enabled}
        onChange={(e) => onChange({ ...row, open: e.target.value })}
      />
      <input
        type="time"
        aria-label={`${day} closing time`}
        value={row.close}
        disabled={!row.enabled}
        onChange={(e) => onChange({ ...row, close: e.target.value })}
      />
    </>
  );
}
