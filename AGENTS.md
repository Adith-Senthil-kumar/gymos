# GymOS — agent notes

This is an Expo **SDK 54** project (React Native 0.81, React 19, TypeScript strict).
When Expo APIs are involved, consult the versioned docs at
https://docs.expo.dev/versions/v54.0.0/ — APIs move between SDK versions, so do
not rely on memory for expo-* package signatures.

Key constraints:
- Offline-first, single user, no accounts. All data in on-device SQLite via
  Drizzle ORM; migrations are generated with `npm run db:generate` and applied
  on-device at launch via `useMigrations()`.
- Verify changes with `npx tsc --noEmit` and `npx expo export --platform android`.
- Tests: `npm test` (jest-expo; pure-logic units live in `src/**/__tests__/`).
- Commit locally only when explicitly asked; never push to any remote.
