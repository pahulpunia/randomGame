/* Firebase web config for game accounts (the "Random Games" Firebase project).
   These values are public by design: they end up in every page that signs in. Security comes from the project's
   settings (Authentication: Email/Password and Anonymous, authorized domain pahulpunia.github.io) and the Realtime
   Database's rules (database.rules.json, pasted into the console). null = accounts not set up (the account panel
   says "coming soon"). measurementId: Google Analytics, used by the home screen (Settings → Count my visits). */
window.RG_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB9x-0_duqK9fJQWh4XFdQry4Jt2qYfCdI',
  authDomain: 'random-games-52288.firebaseapp.com',
  projectId: 'random-games-52288',
  databaseURL: 'https://random-games-52288-default-rtdb.firebaseio.com',   // Realtime Database: settings sync (and NetRoom's Firebase route)
  storageBucket: 'random-games-52288.firebasestorage.app',
  messagingSenderId: '614887263127',
  appId: '1:614887263127:web:f36c2192fc1e2b262912d2',
  measurementId: 'G-XRSVC8Q4HX'
};
