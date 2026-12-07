# MedMind — Review & Next Steps

## What was refined
- Core flows: add medicine, daily checklist, local notifications, refill warning, history.
- Expo-web support added for quick browser smoke tests (`react-dom`, `react-native-web`).
- Store identifiers set (`com.afeez.medmind`).

## Systematic review (remaining / recommended)

### Product & UX
- [ ] Edit medicine flow (currently add/delete only).
- [ ] Snooze / "remind me in 10 min" action on notification.
- [ ] Per-medicine schedule (specific days, multiple times/day).
- [ ] Caregiver share (read-only summary link/export).
- [ ] Onboarding screen explaining privacy (data stays on device).
- [ ] Accessibility pass (screen reader labels, larger tap targets, contrast).

### Data & reliability
- [ ] Timezone/DST-safe scheduling validation on real devices.
- [ ] Backup/export/import (JSON) so users don't lose data.
- [ ] Migration/versioning for local storage schema.
- [ ] Streak/adherence analytics (weekly %).

### Notifications
- [ ] Permission-denied UX with settings deep link.
- [ ] Android notification channel configuration.
- [ ] iOS notification categories/actions ("Taken", "Snooze").

### Quality
- [ ] Unit tests for time parsing, progress, log reducer.
- [ ] E2E smoke test (Detox/Maestro) for add -> mark taken -> history.
- [ ] Empty/edge states (midnight, duplicate names, 0 pills).

### Store readiness
- [ ] App icon/splash branding (replace Expo defaults).
- [ ] Privacy policy page (local-only data statement).
- [ ] EAS profiles (`eas.json`) + production build.
- [ ] Play Store Data Safety / App Store privacy labels.
- [ ] Screenshots and store listing copy.

### Engineering
- [ ] Extract state into a small store/hook; add types (TypeScript).
- [ ] Error boundary + crash reporting (opt-in).
- [ ] CI lint/test workflow.
