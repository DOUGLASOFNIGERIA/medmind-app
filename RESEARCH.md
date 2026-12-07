# MedMind — User Needs Research & Feature Translation

## Research inputs (lightweight, source-backed)
- **WHO (Medication Without Harm / adherence context):** medication errors and poor adherence are common; people need support remembering doses, understanding medicines, and tracking issues.
- **MedlinePlus (NIH/NLM) drug information model:** users need clear access to drug uses, dosage, precautions, side effects, and interactions from trusted sources.
- **Common patient needs observed in medication apps / care journeys:** remember to take meds, avoid allergies/interactions, know side effects, prepare for appointments, share test results, ask a pharmacist/doctor questions, and review how a drug works for them.

## User needs -> product features

| User need | Pain point | MedMind feature (translated) | MVP now | Later |
|---|---|---|---|---|
| "Don't let me miss doses" | Forgetfulness, complex schedules | Reminders + Today checklist + adherence history | ✅ | Smart schedules, snooze actions |
| "Is this medicine safe for me?" | Allergy/condition risk | Allergy & condition profile; allergy warning when med name matches | ✅ (profile + warning banner) | Clinical interaction API |
| "What are side effects / what is this drug?" | Confusion, leaflets lost | Trusted drug-info links (MedlinePlus/DailyMed search) + side-effect log | ✅ | In-app drug DB integration |
| "I feel something after taking it" | Side effects untracked | Side-effect report (symptom, severity, med, date, notes) | ✅ | Export to clinician/PDF |
| "I need to talk to a professional" | Questions between visits | Care messages/notes to share with pharmacist/doctor + call/email link | ✅ (local message log + contact link) | Real-time secure chat/telehealth backend |
| "I need to see my doctor" | Missed appointments | Appointment scheduler with reminder | ✅ | Calendar sync, provider directory |
| "I have lab/test results" | Scattered documents | Medical test upload (document picker) + notes | ✅ (local attachment record) | Secure cloud storage/sharing |
| "Does this drug work for others/me?" | Uncertainty | Personal drug review/rating & notes | ✅ | Community reviews (moderated) |
| "I want my data private" | Sensitive health data | Local-first storage, explicit disclaimer, export/share control | ✅ | Encrypted backup, auth |

## Safety / compliance notes (important)
- MedMind is a **personal health organizer**, not a medical device/diagnostic tool.
- No diagnosis, no dosing changes, no emergency handling. Show "call emergency services / contact your clinician" guidance.
- Drug info is linked to trusted sources (MedlinePlus/DailyMed), not invented.
- "Chat" in MVP is a **message note log / contact shortcut**, not real-time clinical care.
- Real clinical chat, e-prescribing, EHR integration, or diagnosis requires backend, identity, consent, and regulatory review (HIPAA/GDPR/local).

## MVP feature set implemented in this iteration
1. Today (reminders/checklist/progress)
2. My Meds (add/edit/delete, refill, drug info link, personal review)
3. Health (allergy profile, side-effect reports, medical test uploads/records)
4. Care (appointments with reminders, pharmacist/doctor message log + contact shortcut)
5. Profile & safety (profile, emergency note, data export, disclaimers)

## Metrics to validate
- % doses marked taken per week
- Reminder permission enabled rate
- Side-effect reports created
- Appointments scheduled / kept
- User-reported confidence understanding meds
