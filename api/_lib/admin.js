const { auth } = require("./firebaseAdmin");

// Only the Firebase UIDs listed in the ADMIN_UIDS env var (comma-separated) count as the owner.
async function verifyAdmin(req) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return null;
  try {
    const decoded = await auth.verifyIdToken(token);
    const allowed = (process.env.ADMIN_UIDS || "").split(",").map((s) => s.trim()).filter(Boolean);
    return allowed.includes(decoded.uid) ? decoded.uid : null;
  } catch {
    return null;
  }
}

module.exports = { verifyAdmin };
