# Medika

Medika is a mobile app that helps you take your medications on time. The interface is in French.

- **Medications:** add each medication with its form (capsule, tablet, bottle or syrup, pill organiser),
  dosage, times of day, and start and end dates.
- **Today:** see the doses to take today, mark them as taken (or undo), and add a note.
- **Reminders:** a notification at each dose time pops up at the top of the screen, even in another app, and
  comes back 15 minutes later if the dose isn't marked as taken. Inside the app, a live pill at the top shows
  the next dose with a countdown and a "Prendre" button.
- **History:** your adherence over the past weeks, with a weekly chart, a streak and a shareable summary.
- **Drug information:** look up a medication's official label (openFDA).
- **Backup:** everything is saved on the phone first, so the app works offline, then backed up to your
  account (Firebase) and restored when you sign in on a new phone.

Built with Expo (React Native), TypeScript, SQLite, Firebase Authentication and Firestore.

## Setup

You need:

- Node.js 22.13 or later (or 24.3 or later)
- The **Expo Go** app on your phone
- A Firebase project

1. Install the dependencies:

   ```powershell
   npm install
   ```

2. Create the environment file and fill it in:

   ```powershell
   copy .env.example .env
   ```

   - `EXPO_PUBLIC_FIREBASE_*`: your web app's config, from the Firebase console under Project settings.
   - `FIREBASE_SERVICE_ACCOUNT_PATH`, `SEED_USER_EMAIL`, `SEED_USER_PASSWORD`: optional, only used by the
     sample data script (`npm run seed`).

3. In the Firebase console, turn on **Email/Password** sign-in under Authentication and create a
   **Firestore** database.

4. Put your Firebase project ID in `.firebaserc`, then deploy the database rules and index:

   ```powershell
   npx firebase login
   npm run deploy:firestore
   ```

5. Start the app and scan the QR code with Expo Go (Android) or the Camera app (iPhone):

   ```powershell
   npx expo start --tunnel
   ```

   If your phone and computer are on the same Wi-Fi network, `npm start` also works. Use `--tunnel` when
   Expo Go shows "Failed to download remote update".
