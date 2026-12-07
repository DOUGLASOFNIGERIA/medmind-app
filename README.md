# MedMind (React Native / Expo)

MedMind is a simple medication reminder and dose-tracking app for daily life.

## Problem
People miss doses or forget refills because medication schedules are fragmented (notes, alarms, pill packs).

## Solution
- Add medicines with dose, time, and pills-left count
- Daily checklist with one-tap "taken" logging
- Local daily reminder notifications (Expo Notifications)
- Refill warning when stock is low
- Recent adherence history (stored locally on device)

## Run (testable on Expo)
```bash
npm install
npx expo start
```
Then scan the QR code with **Expo Go** (Android/iOS). Press `w` for web preview.

> Notifications are fully supported on physical devices via Expo Go/dev builds.

## Tech
- Expo / React Native
- AsyncStorage for local persistence
- expo-notifications for daily reminders

## Store readiness
- Bundle IDs set: `com.afeez.medmind` (iOS/Android)
- EAS build: `npx eas build -p android` / `npx eas build -p ios` (requires Expo account & signing)
