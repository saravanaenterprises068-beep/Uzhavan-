import { getApps, initializeApp } from "firebase/app";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: "uzhavan-8b86a.firebaseapp.com",
  projectId: "uzhavan-8b86a",
  storageBucket: "uzhavan-8b86a.firebasestorage.app",
  messagingSenderId: "1045778972645",
  appId: "1:1045778972645:web:8f6eca385b8e763fc9f90c",
  measurementId: "G-P0JBBZQDCR",
};

// Reuse the default app when Vite reloads this module.
export const firebaseApp = config.apiKey
  ? getApps().find(app => app.name === "[DEFAULT]") ?? initializeApp(config)
  : null;

if (!firebaseApp) {
  console.warn("Set VITE_FIREBASE_API_KEY in the frontend environment to enable Firebase.");
}
