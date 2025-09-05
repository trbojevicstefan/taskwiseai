// src/lib/firebase/config.ts
import { initializeApp, getApps, getApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";

// This file provides a robust way to get Firebase services,
// ensuring that Firebase is initialized only once and only on the client-side.

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
};

function initializeFirebase() {
    // This function should only ever be called on the client side.
    if (typeof window === "undefined") {
        return;
    }

    if (!getApps().length) {
        // Check if all required config values are present and not empty strings
        const areAllVarsDefined =
            firebaseConfig.apiKey &&
            firebaseConfig.authDomain &&
            firebaseConfig.projectId;

        if (areAllVarsDefined && !firebaseConfig.apiKey.startsWith("YOUR_")) {
            try {
                app = initializeApp(firebaseConfig);
                auth = getAuth(app);
                db = getFirestore(app);
                console.log("Firebase initialized successfully.");
            } catch (e) {
                console.error("Firebase initialization error:", e);
                console.error("Please ensure your Firebase project is set up correctly and that the environment variables in apphosting.yaml match your Firebase project's web app configuration.");
            }
        } else {
             console.error("Firebase configuration is missing or incomplete. Check your apphosting.yaml file and ensure you have replaced the placeholder values.");
        }
    } else {
        app = getApp();
        auth = getAuth(app);
        db = getFirestore(app);
    }
}

// Initialize on module load on the client.
initializeFirebase();

export const getFirebaseServices = () => {
  // If not initialized (e.g., during server-side rendering), app will be null.
  // The client-side will re-run this and initialize.
  if (!app && typeof window !== "undefined") {
    initializeFirebase();
  }
  return { app, auth, db };
};
