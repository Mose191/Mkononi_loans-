// GET /api/admin/kyc-list  -> pending verifications (owner only)
const { db } = require("../_lib/firebaseAdmin");
const { verifyAdmin } = require("../_lib/admin");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  try {
    if (!(await verifyAdmin(req))) return res.status(403).json({ error: "Not allowed." });
    const snap = await db.collection("users").where("kycStatus", "==", "pending").get();
    const items = snap.docs
      .map((d) => {
        const u = d.data();
        return { uid: d.id, fullName: u.fullName || "", phone: u.phone || "", idNumber: u.idNumber || "", submittedAt: u.kycSubmittedAt || 0 };
      })
      .sort((a, b) => a.submittedAt - b.submittedAt);
    return res.status(200).json({ items });
  } catch (err) {
    console.error("kyc-list error:", err);
    return res.status(500).json({ error: "Something went wrong." });
  }
};
