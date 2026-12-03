import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { auth } from "./firebase";

// Owner-only page. The server refuses anyone whose UID isn't in ADMIN_UIDS.
export default function AdminKyc() {
  const [items, setItems] = useState(null);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null); // {uid, fullName, ..., images}
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const call = async (path, options = {}) => {
    const token = await auth.currentUser.getIdToken();
    const res = await fetch(path, {
      ...options,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "Request failed");
    return data;
  };

  const load = useCallback(async () => {
    setError("");
    try {
      setItems((await call("/api/admin/kyc-list")).items);
    } catch (e) {
      setItems([]);
      setError(e.message);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openItem = async (item) => {
    setError("");
    setReason("");
    try {
      const images = await call(`/api/admin/kyc-get?uid=${encodeURIComponent(item.uid)}`);
      setOpen({ ...item, images });
    } catch (e) {
      setError(e.message);
    }
  };

  const decide = async (decision) => {
    setBusy(true);
    setError("");
    try {
      await call("/api/admin/kyc-review", { method: "POST", body: JSON.stringify({ uid: open.uid, decision, reason }) });
      setOpen(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const img = { width: "100%", borderRadius: 8, background: "#f1f5f9" };

  return (
    <div style={{ maxWidth: 760, margin: "0 auto", padding: 16 }}>
      <Link to="/dashboard">← Back</Link>
      <h2>ID verification review</h2>
      {error && <p style={{ color: "#dc2626" }}>{error}</p>}

      {!open && (
        <>
          {items === null && <p>Loading...</p>}
          {items && items.length === 0 && !error && <p>No pending submissions.</p>}
          {items && items.map((it) => (
            <div key={it.uid} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: 12, border: "1px solid #e2e8f0", borderRadius: 8, marginBottom: 8 }}>
              <div>
                <strong>{it.fullName || "(no name)"}</strong>
                <div style={{ fontSize: 13, color: "#64748b" }}>ID {it.idNumber} · {it.phone}</div>
              </div>
              <button onClick={() => openItem(it)}>Review</button>
            </div>
          ))}
        </>
      )}

      {open && (
        <div>
          <h3>{open.fullName}</h3>
          <p>ID number typed at sign-up: <strong>{open.idNumber}</strong> · Phone: {open.phone}</p>
          <p style={{ fontSize: 13, color: "#64748b" }}>Check: ID is real and readable, the number matches, and the selfie is the same person as the ID photo.</p>
          <div style={{ display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))" }}>
            <div><p>ID front</p><img style={img} src={open.images.idFront} alt="ID front" /></div>
            <div><p>ID back</p><img style={img} src={open.images.idBack} alt="ID back" /></div>
            <div><p>Selfie</p><img style={img} src={open.images.selfie} alt="Selfie" /></div>
          </div>
          <input
            placeholder="Reason (required if rejecting)"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            style={{ width: "100%", margin: "16px 0 8px", padding: 8 }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button disabled={busy} onClick={() => decide("approve")}>Approve</button>
            <button disabled={busy} onClick={() => decide("reject")}>Reject</button>
            <button disabled={busy} onClick={() => setOpen(null)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
