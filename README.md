# MedMind (React Native / Expo)

MedMind is a personal medication and care organizer for daily life. It helps people track medicines, keep health records handy, and prepare for conversations with a pharmacist or doctor.

## Problem
People miss doses, lose track of side effects, and struggle to keep medication info, appointments, and test results in one place.

## Solution (v3 MVP)
- **Modern mobile navigation:** bottom navigation bar (Home/Meds/Health/Care/Profile) with quick actions and sectioned screens (no cramped top tabs).
- **Medication reminders & adherence:** add/edit medicines, dose/time, one-tap taken/undo, stock + refill warning, local reminder notifications.
- **Allergy & safety profile:** store allergies/conditions and show a local name-match warning when a medicine may match an allergy entry (not clinical validation).
- **Side-effect log:** record symptom, severity, medicine, and notes to spot patterns and share with a clinician.
- **Trusted drug info:** open MedlinePlus (NIH/NLM) and DailyMed (NLM) searches for a medicine.
- **Personal drug reviews:** record your own rating/notes about how a medicine works for you (private, local).
- **Appointments:** schedule doctor/pharmacy appointments and set a local reminder 1 hour before (when notifications are allowed).
- **Medical test records:** attach/upload a test result/document via the device document picker and keep notes.
- **Pharmacist/doctor message (MVP):** write a message note and send via your device contact channel (email/SMS/share sheet) using the saved contact. This is **not real-time clinical chat/telehealth**; it is a message log + contact shortcut.
- **Privacy & export:** data is stored locally on device (AsyncStorage); export/share a JSON summary.
- **Safety notice:** MedMind does not provide diagnosis, dosing advice, or emergency care.

## Run (testable on Expo)
```bash
npm install
npx expo start
```
Then scan the QR code with **Expo Go** (Android/iOS). Press `w` for web preview.

> Notifications are supported on physical devices (Expo Go/dev build). Web has limited notification support.

## Tech
- Expo / React Native
- AsyncStorage for local persistence
- expo-notifications for reminders
- expo-document-picker for medical test file selection
- expo-linking / Share for contact and export

## Store readiness
- Bundle IDs set: `com.afeez.medmind` (iOS/Android)
- EAS build: `npx eas build -p android` / `npx eas build -p ios` (requires Expo account & signing)

## Safety / scope notes
- No medical diagnosis or treatment recommendations.
- Allergy check is a simple local string match; always confirm with a clinician/pharmacist.
- Real-time clinician chat, e-prescribing, identity verification, and EHR integrations require backend/compliance work and are out of this MVP scope.
