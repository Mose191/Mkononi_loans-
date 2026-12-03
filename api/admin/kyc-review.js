// POST /api/admin/kyc-review  body: { uid, decision: "approve" | "reject", reason }  (owner only)
const { db } = require("../_lib/firebaseAdmin");
const { verifyAdmin } = require("../_lib/admin");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const adminUid = await verifyAdmin(req);
    if (!adminUid) return res.status(403).json({ error: "Not allowed." });

    const { uid, decision, reason } = req.body || {};
    if (!uid || !["approve", "reject"].includes(decision)) return res.status(400).json({ error: "Bad request" });
    if (decision === "reject" && !String(reason || "").trim()) return res.status(400).json({ error: "Please give a reason." });

    const userRef = db.collection("users").doc(String(uid));
    await db.runTransaction(async (t) => {
      const snap = await t.get(userRef);
      if (!snap.exists || snap.data().kycStatus !== "pending") throw Object.assign(new Error("not-pending"), { code: "not-pending" });
      t.set(
        userRef,
        {
          kycStatus: decision === "approve" ? "approved" : "rejected",
          kycReason: decision === "reject" ? String(reason).trim().slice(0, 300) : "",
          kycReviewedAt: Date.now(),
          kycReviewedBy: adminUid,
        },
        { merge: true }
      );
    });
    return res.status(200).json({ ok: true });
  } catch (err) {
    if (err.code === "not-pending") return res.status(409).json({ error: "This submission is no longer pending." });
    console.error("kyc-review error:", err);
    return res.status(500).json({ error: "Something went wrong." });
  }
};
