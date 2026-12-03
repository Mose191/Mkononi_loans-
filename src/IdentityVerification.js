import { useEffect, useRef, useState } from "react";
import { Camera, Check, Upload, ShieldCheck, Clock, XCircle } from "lucide-react";
import { useAuth } from "./AuthContext";
import { auth } from "./firebase";
import { resizeToJpegDataUrl, videoFrameToJpegDataUrl } from "./imageUtils";

// ID front + back + live selfie. Submitted to our server; the owner reviews it.
export default function IdentityVerification({ onApproved }) {
  const { user } = useAuth();
  const status = user?.kycStatus || "none";

  const [idFront, setIdFront] = useState("");
  const [idBack, setIdBack] = useState("");
  const [selfie, setSelfie] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  };

  useEffect(() => stopCamera, []);

  const startCamera = async () => {
    setCameraError("");
    setSelfie("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraError("This browser can't open the camera. Try Chrome or Safari on your phone.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
      streamRef.current = stream;
      setCameraOn(true);
      // the <video> mounts after cameraOn flips, so attach the stream on the next tick
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 0);
    } catch {
      setCameraError("We couldn't use your camera. Allow camera access in your browser settings and try again.");
    }
  };

  const takeSelfie = () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setSelfie(videoFrameToJpegDataUrl(v));
    stopCamera();
  };

  const pickId = (setter) => async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    try {
      setter(await resizeToJpegDataUrl(file));
    } catch (err) {
      setError(err.message);
    }
  };

  const submit = async () => {
    setError("");
    if (!idFront || !idBack || !selfie) {
      setError("Please add the front of your ID, the back of your ID, and take a selfie.");
      return;
    }
    setSending(true);
    try {
      const token = await auth.currentUser.getIdToken();
      const res = await fetch("/api/kyc/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ idFront, idBack, selfie }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't send your photos. Try again.");
      // the profile updates by itself (kycStatus = pending) through the live listener
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (status === "pending") {
    return (
      <div className="card" style={{ textAlign: "center" }}>
        <div className="activate-icon"><Clock /></div>
        <h3 className="activate-title">Verification in review</h3>
        <p className="activate-text">
          We've received your ID and selfie. We'll approve it shortly. This page updates automatically.
        </p>
      </div>
    );
  }

  if (status === "approved") {
    return (
      <div className="card" style={{ textAlign: "center" }}>
        <div className="activate-icon done"><Check /></div>
        <h3 className="activate-title">Identity verified</h3>
        <p className="activate-text">Your identity has been verified. You can now continue.</p>
        <button type="button" className="btn-primary" onClick={onApproved}>Continue</button>
      </div>
    );
  }

  const preview = (src, alt) => (
    <img src={src} alt={alt} style={{ width: "100%", maxHeight: 180, objectFit: "contain", borderRadius: 8, background: "#f1f5f9" }} />
  );

  return (
    <div className="card">
      <div style={{ textAlign: "center", marginBottom: 20 }}>
        <div className="activate-icon"><ShieldCheck /></div>
        <h3 className="activate-title">Verify your identity</h3>
        <p className="activate-text">
          Add clear photos of your national ID and a live selfie. We review every submission before you can apply.
        </p>
      </div>

      {status === "rejected" && (
        <p className="field-error" style={{ marginBottom: 16 }}>
          <XCircle size={14} style={{ verticalAlign: "-2px" }} /> Your last submission was not approved
          {user?.kycReason ? `: ${user.kycReason}` : "."} Please submit again.
        </p>
      )}

      {[
        { label: "ID – front", value: idFront, setter: setIdFront, id: "idFront" },
        { label: "ID – back", value: idBack, setter: setIdBack, id: "idBack" },
      ].map((f) => (
        <div className="form-field" key={f.id}>
          <label htmlFor={f.id}>{f.label}</label>
          {f.value && preview(f.value, f.label)}
          <input id={f.id} type="file" accept="image/*" capture="environment" onChange={pickId(f.setter)} style={{ display: "none" }} />
          <label htmlFor={f.id} className="btn-outline" style={{ display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer", marginTop: 8 }}>
            <Upload size={16} /> {f.value ? "Retake / change" : "Take or upload photo"}
          </label>
        </div>
      ))}

      <div className="form-field">
        <label>Selfie (face scan)</label>
        {cameraOn ? (
          <>
            <video ref={videoRef} playsInline muted style={{ width: "100%", borderRadius: 8, background: "#000", transform: "scaleX(-1)" }} />
            <button type="button" className="btn-primary" onClick={takeSelfie} style={{ marginTop: 8 }}>
              <Camera size={16} /> Capture
            </button>
          </>
        ) : (
          <>
            {selfie && preview(selfie, "Selfie")}
            <button type="button" className="btn-outline" onClick={startCamera} style={{ marginTop: 8 }}>
              <Camera size={16} /> {selfie ? "Retake selfie" : "Open camera"}
            </button>
          </>
        )}
        {cameraError && <p className="field-error">{cameraError}</p>}
        <p className="helper-text">Face the camera in good light, with no hat or sunglasses.</p>
      </div>

      {error && <p className="field-error" style={{ marginBottom: 12 }}>{error}</p>}

      <button type="button" className="btn-primary" onClick={submit} disabled={sending}>
        {sending ? "Sending..." : "Submit for review"}
      </button>
    </div>
  );
}
