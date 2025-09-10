import functions from "firebase-functions";
import admin from "firebase-admin";
import cors from "cors";

// Initialize Admin SDK once
try { admin.app(); } catch { admin.initializeApp(); }

const corsHandler = cors({ origin: true });

export const saveTranscript = functions.https.onRequest((req, res) => {
  corsHandler(req, res, async () => {
    if (req.method !== "POST") {
      return res.status(405).send("Method not allowed");
    }
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : null;
    if (!token) return res.status(401).send("Missing Authorization header");

    try {
      const decoded = await admin.auth().verifyIdToken(token);
      const uid = decoded.uid;
      const { url = "", transcript = "", createdAt = Date.now() } = req.body || {};

      if (!transcript) return res.status(400).send("Missing transcript text");
      const docRef = await admin.firestore()
        .collection("users").doc(uid)
        .collection("meetingTranscripts").add({ url, transcript, createdAt });

      return res.status(200).json({ ok: true, id: docRef.id });
    } catch (e) {
      console.error("saveTranscript error:", e);
      return res.status(401).send(e.message);
    }
  });
});
