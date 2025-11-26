/* firebase-init.js — modular initializer for Firebase (Auth + Firestore)
   This file dynamically loads a local 'firebase-config.js' (created by you from the example) and
   initializes Firebase. If no config exists the script silently falls back and leaves
   window.firebaseAvailable = false.

   Make sure you create `firebase-config.js` by copying firebase-config.example.js and filling in values.
*/

// Immediately-invoked async to allow await top-level behavior
(async function(){
  try{
    // Try to import user-supplied config. This will fail if the file doesn't exist.
    const cfgModule = await import('./firebase-config.js');
    const { firebaseConfig } = cfgModule;
    if(!firebaseConfig || !firebaseConfig.apiKey){
      console.warn('firebase-config.js present but missing values — Firebase will not be initialized.');
      window.firebaseAvailable = false;
      return;
    }

    // Import Firebase modular SDK
    const appMod = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-app.js');
    const authMod = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-auth.js');
    const firestoreMod = await import('https://www.gstatic.com/firebasejs/9.22.1/firebase-firestore.js');

    // Initialize
    const app = appMod.initializeApp(firebaseConfig);
    const auth = authMod.getAuth(app);
    const db = firestoreMod.getFirestore(app);

    // Expose small API surface for script.js
    window.firebaseAvailable = true;
    window.__FIREBASE = {
      app,
      auth,
      db,
      authMod, // useful exports like signInWithEmailAndPassword
      firestoreMod
    };

    // Optional: set up onAuthStateChanged listener so pages can react
    authMod.onAuthStateChanged(auth, user => {
      window.__FIREBASE.currentUser = user || null;
      // dispatch a simple event to notify the app
      window.dispatchEvent(new CustomEvent('fb-auth-change', { detail: { user } }));
    });

    console.info('Firebase initialized — Auth + Firestore available.');
  }catch(err){
    console.warn('No firebase-config.js or Firebase failed to initialize. Firebase remains disabled.', err);
    window.firebaseAvailable = false;
  }
})();
