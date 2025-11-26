# CampusConnect — Firebase Integration Guide

This project includes optional Firebase integration for Authentication and Firestore persistence. The repo ships with a safe example file: `firebase-config.example.js`. Follow the steps below to enable Firebase features in the app.

## What this integration provides
- Sign-up / sign-in using Firebase Email/Password Auth.
- Persistence of post likes and event RSVPs in Firestore.
- Live auth state notifications (pages receive `fb-auth-change` event).

The app is intentionally tolerant: if there's no `firebase-config.js` file, the app will gracefully fall back to the original mock behaviour (localStorage + local UI only) so you can still develop the UI.

## Quick setup (Firebase)
1. Visit https://console.firebase.google.com/ and create a new project.
2. Add a **Web app** to your Firebase project.
3. Copy the configuration object provided by Firebase.
4. In the project root, create a new file called `firebase-config.js` and export the configuration as shown below:

```js
// firebase-config.js (DO NOT commit this to git)
export const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "SENDER_ID",
  appId: "APP_ID",
};
```

5. In Firebase console → Build → Authentication → Sign-in method, enable Email/Password.
6. In Firebase console → Build → Firestore Database, create a Firestore database in test or locked mode (for development choose test, but lock rules later).

## Files added / changed for integration
- `firebase-config.example.js` — example placeholder file (safe to commit).
- `firebase-init.js` — modular initializer that reads `firebase-config.js` and exposes `window.__FIREBASE` and `window.firebaseAvailable`.
- `script.js` — updated to use Firebase Auth for login and Firestore for likes & RSVP when available.
- HTML pages updated to load `firebase-init.js`.

## Security & best-practices
- Do not commit your `firebase-config.js` to source control.
- Set Firestore rules to only allow authorized operations (the demo stores small public-friendly data but you should restrict writes appropriately for production).

## Local dev server (optional)
Run a simple static server to test pages locally (PowerShell):
```powershell
python -m http.server 8000; # then open http://localhost:8000/auth.html
```

If you want, I can help craft secure Firestore rules for the collections used (posts/events) and expand the client to use transactions or server functions for stronger integrity.
