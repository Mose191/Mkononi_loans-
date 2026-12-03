// GET /api/admin/kyc-get?uid=...  -> the three photos (owner only)
const { db } = require("../_lib/firebaseAdmin");
const { verifyAdmin } = require("../_lib/admin");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    if (!(await verifyAdmin(req))) return res.status(403).json({ error: "Not allowed." });
    const uid = String((req.query && req.query.uid) || "");
    if (!uid) return res.status(400).json({ error: "Missing uid" });
    const snap = await db.collection("kyc").doc(uid).get();
    if (!snap.exists) return res.status(404).json({ error: "No submission found." });
    const { idFront, idBack, selfie } = snap.data();
    return res.status(200).json({ idFront, idBack, selfie });
  } catch (err) {
    console.error("kyc-get error:", err);
    return res.status(500).json({ error: "Something went wrong." });
  }
};
