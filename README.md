# GymOS

**Offline-first workout & nutrition tracker — no account, no cloud.**

An Android app (Expo / React Native) that logs strength training and nutrition
entirely **on-device** in SQLite. No sign-up, no server, fully usable offline in
the gym.

## Highlights

- **Offline-first architecture** — 13-table SQLite via Drizzle ORM, zero server;
  schema migrations run on-device at launch (`drizzle-kit` + `useMigrations`).
- **Workout logger** — routines with per-set schemes, supersets, rest timer,
  plate calculator, and automatic PR detection. In-progress sessions survive an
  app restart (Zustand persisted to AsyncStorage).
- **Nutrition** — calorie/macro goals (Mifflin–St Jeor TDEE), meal planner, and
  barcode scanning + food search via OpenFoodFacts & USDA, cached on-device.
- **Analytics** — anatomical muscle-volume & recovery map, strength progression,
  workout stats.
- **Polish** — Light / Dark / AMOLED themes, ~24 screens, one codebase, 100%
  offline.

## Stack

TypeScript 5.9 (strict) · React Native 0.81 / React 19 · Expo SDK 54 ·
Drizzle ORM + expo-sqlite · Zustand · React Navigation · Reanimated · Skia ·
victory-native · EAS Build + EAS Update · Jest (47 unit tests).

## Repo layout

- `src/` — the app: screens, Zustand stores, Drizzle schema/queries/migrations, UI
- `website/` — promotional site
- `video/` — Remotion source for the portfolio video (`cd video && npm run render`
  → `out/gymos-portfolio.mp4`)

## Status

In active development; sideloaded Android build via EAS Build. Solo project.

---

Designed & built by **Adith** · [portfolio](https://adith-senthil-kumar.github.io/my-portfolio/)
