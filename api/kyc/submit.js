// POST /api/kyc/submit   body: { idFront, idBack, selfie }  (JPEG data URLs)
// Saves the images (server-side only) and marks the user's KYC as "pending".
const { db } = require("../_lib/firebaseAdmin");
const { verifyUser } = require("../_lib/verifyUser");

const MAX_LEN = 380000; // ~280 KB per image; 3 images stay well under Firestore's 1 MB document limit
const isJpeg = (s) => typeof s === "string" && s.startsWith("data:image/jpeg;base64,") && s.length <= MAX_LEN && s.length > 2000;

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const uid = await verifyUser(req);
    if (!uid) return res.status(401).json({ error: "Please sign in again." });

    const { idFront, idBack, selfie } = req.body || {};
    if (![idFront, idBack, selfie].every(isJpeg)) {
      return res.status(400).json({ error: "One of the photos is missing or too large. Please retake it." });
    }

    const userRef = db.collection("users").doc(uid);
    const kycRef = db.collection("kyc").doc(uid);

    await db.runTransaction(async (t) => {
      const snap = await t.get(userRef);
      if (!snap.exists) throw Object.assign(new Error("no-profile"), { code: "no-profile" });
      const status = snap.data().kycStatus;
      if (status === "pending" || status === "approved") throw Object.assign(new Error("locked"), { code: "locked", status });
      t.set(kycRef, { uid, idFront, idBack, selfie, submittedAt: Date.now() });
      t.set(userRef, { kycStatus: "pending", kycSubmittedAt: Date.now(), kycReason: "" }, { merge: true });
    });

    return res.status(200).json({ status: "pending" });
  } catch (err) {
    if (err.code === "locked") return res.status(409).json({ error: `Your verification is already ${err.status}.` });
    if (err.code === "no-profile") return res.status(400).json({ error: "Profile not found." });
    console.error("kyc submit error:", err);
    return res.status(500).json({ error: "Something went wrong." });
  }
};
