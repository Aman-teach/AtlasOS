---
name: Atlas app architecture
description: Full stack decisions for the Atlas Personal Intelligence OS app
---

# Atlas Architecture

## Tech Stack
- Frontend: Expo/React Native (artifacts/atlas), expo-router v6, Expo Go compatible
- Auth: Appwrite Cloud (react-native-appwrite), email/password sessions
- Data: AsyncStorage via artifacts/atlas/services/storage.ts — all keys user-scoped
- AI: OpenRouter (claude-3-haiku) via artifacts/api-server/src/routes/atlas.ts
  - Routes: POST /api/atlas/chat, /understand, /brief
  - Never exposed to Expo client — API key is server-side only
- Navigation: Custom 6-tab bar (CustomTabBar.tsx) with raised center Capture FAB

## Route structure
- app/_layout.tsx — root: AuthProvider + GestureHandler + KeyboardProvider + SafeAreaProvider
- app/(auth)/_layout.tsx — redirects to tabs if already logged in
- app/(tabs)/_layout.tsx — redirects to login if not auth; wraps with AtlasProvider
- app/(tabs)/index.tsx — Home (Atlas brief + today's plan)
- app/(tabs)/tasks.tsx — Tasks CRUD + add modal
- app/(tabs)/capture.tsx — Fast text capture → understandCapture → ReviewCard modal
- app/(tabs)/atlas.tsx — Chat thread with Atlas AI (inverted FlatList)
- app/(tabs)/brain.tsx — Life area grid + memory search
- app/(tabs)/reflect.tsx — Daily close + journal + mood
- app/task/[id].tsx — Task detail + Pomodoro focus timer (15/25/45/60m)
- app/memory/[id].tsx — Memory detail

## Design tokens
- Warm amber/cream theme: bg #FAF7F2, primary #C87941, accent #9B5E3A
- Dark mode supported via colors.ts dark key
- Font: Inter (400/500/600/700) via @expo-google-fonts/inter
- Custom tab bar with blur bg on iOS, solid on Android/web

**Why:** Single-user Android-first app. Appwrite handles auth+identity, AsyncStorage for local speed in M0. AI routes server-side in api-server to protect OpenRouter key.
