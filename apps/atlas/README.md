# Atlas

Atlas is a personal intelligence OS for Android, iOS, and web. It connects your tasks, habits, goals, and thoughts into a single system, then gives you an AI that actually knows your life and can reason about it.

This is not a to-do app with a chatbot glued on top. The AI has full context access to everything you have logged, and uses it when answering questions, writing your daily brief, and generating focus priorities. Every feature is built around the same data layer.

---

## What it does

### Home Command Center

When you open the app, Atlas generates a daily brief. It reads your tasks, habits, goals, and life area scores, then writes a plain-language summary of where your attention should go today. It also pulls in a "Daily Directive," a single sentence that functions as your north star for the day.

The home screen shows:
- Today's top 5 tasks, ranked by leverage score
- Active goals and projects, collapsed but always visible
- Today's habit completion status
- Digital activity summary via ActivityWatch integration
- A direct shortcut to start talking to Atlas

### Atlas AI Chat

The core of the product. Atlas is a conversational AI with read-access to your full personal data — tasks, habits, goals, memories, life area scores, focus session history, and recent captures. When you ask it something, it responds with all of that in context.

The things it handles well: planning your day based on what is actually due, checking progress on a goal, getting accountability for a habit you have been skipping, and brainstorming when you describe what you are working on.

The chat interface has:
- A streaming typewriter animation for incoming responses (60fps character reveal, skips on old messages)
- A collapsible "Thought Process" panel that cleanly renders `<think>` tag outputs from reasoning models like DeepSeek instead of dumping raw text into the chat
- Voice input powered by Deepgram nova-2. Tap the microphone, speak, tap send, and the transcribed text goes straight to Atlas without passing through the text box first
- An animated breathing green status dot in the header to indicate the AI connection is live

### Tasks

Full task management with projects, tags, and life area assignments. Each task gets a leverage score calculated from urgency, deadline proximity, and goal connections. The list sorts by this score by default.

- Kanban and list views
- Link tasks to projects and goals
- Tag system for cross-cutting concerns
- Swipe to complete or delete
- Atlas can create and update tasks directly through the chat

### Goals and Projects

Goals sit at the top. Projects sit below them. Tasks connect to projects. When you complete tasks, the XP flows up through life areas. Goals have a status cycle: active, paused, achieved.

Atlas references your active goals in every AI response it generates, including the daily brief and focus recommendations.

### Habits

Daily habit tracking with streak logging and flexible scheduling (daily, weekly, specific days). Each check-in has a log sheet where you can add context. The habit stats system calculates completion rates and streak lengths, which Atlas uses when coaching you on consistency.

### Brain / Journal

Capture thoughts as raw text. Atlas processes each capture, extracts tasks and memories from it, and asks you to approve or discard them before anything gets filed. Approved tasks go into your task list. Approved memories get stored and are surfaced when Atlas answers related questions later.

This is how the "second brain" part actually works. You write something down, Atlas reads it, and the relevant pieces get filed where they belong automatically.

### Focus Timer (Pomodoro)

A full-screen Pomodoro timer built around the idea that the interface should get out of your way. The background gradually drains as time passes, giving you a passive visual of how much time remains. The timer runs globally, meaning you can leave the screen and it keeps counting. You get a push notification when it completes.

Sessions are logged automatically so Atlas can see your actual focus hours when generating insights.

**Web-only extras:**
- The remaining time (e.g., `24:23 - Atlas`) updates live in the browser tab so you can monitor it from any other tab
- A "Pop Out" button opens a minimal secondary window showing only the countdown, synced in real-time via `BroadcastChannel`. Drag it to a corner and it stays out of the way

### Life Areas

Seven life areas: Health, Career, Craft, Wealth, Mind, Social, and Base. Each one has a momentum score calculated dynamically from task completion, goal progress, and habit streaks within that area. The scores feed into Atlas's reasoning and the home screen radar chart.

### Settings / API Configuration

Atlas routes AI requests through configurable endpoints. The settings screen uses expandable accordion sections, one per provider, so you only see what you are actively configuring.

Configurable providers:
- RelayFreeLLM (primary routing server URL)
- OpenRouter API key
- Cerebras API key (fast inference)
- Nvidia NIM API key
- Deepgram API key (voice transcription)

Changes take effect immediately, no restart needed.

---

## Technical stack

| Layer | What's used |
|---|---|
| Framework | React Native 0.81 + Expo 54 |
| Navigation | Expo Router (file-based) |
| State | React Context (AtlasContext) |
| Storage | AsyncStorage (local-first, all data on-device) |
| Animations | React Native Reanimated + native Animated API |
| Voice | Deepgram nova-2 via `expo-av` recording |
| Fonts | Bebas Neue, Instrument Serif, Teko, Inter |
| Icons | Lucide React Native + Ionicons |
| Auth | Appwrite |
| Build | EAS Build (cloud APK/IPA) |
| Platforms | Android, iOS, Web |

---

## Running locally

```bash
# Install dependencies
pnpm install

# Start dev server
npx expo start --port 8082

# Android
npx expo run:android

# iOS
npx expo run:ios
```

Create a `.env` file in the project root with:

```env
EXPO_PUBLIC_DEEPGRAM_API_KEY=your_key
EXPO_PUBLIC_OPENROUTER_API_KEY=your_key
EXPO_PUBLIC_CEREBRAS_API_KEY=your_key
EXPO_PUBLIC_NVIDIA_API_KEY=your_key
```

The relay server URL is configured inside the app's Settings screen, not through the env file.

---

## Building an APK

The project uses EAS with a `preview` profile configured to output a `.apk` directly.

```bash
eas build -p android --profile preview
```

Once the build finishes on EAS servers (around 10-15 minutes), the APK download link appears in your Expo dashboard at expo.dev.

---

## Project structure

```
artifacts/atlas/
├── app/
│   ├── (tabs)/
│   │   ├── index.tsx           # Home command center
│   │   ├── atlas.tsx           # AI chat screen
│   │   ├── tasks/              # Task list + kanban views
│   │   └── brain.tsx           # Journal / captures
│   ├── focus/[id].tsx          # Pomodoro timer
│   ├── mini-timer.tsx          # Web-only pop-out timer window
│   ├── api-settings.tsx        # API provider configuration
│   └── life-area/[id].tsx      # Life area detail + XP breakdown
├── components/
│   ├── atlas/
│   │   └── ChatBubble.tsx      # Typewriter animation + think tag rendering
│   ├── tasks/TaskCard.tsx
│   ├── habits/
│   └── SettingsModal.tsx
├── context/
│   └── AtlasContext.tsx        # All state, AI calls, global timer
├── constants/
│   ├── colors.ts               # Full light/dark token system
│   └── theme.ts                # Fonts, spacing, border radius
└── services/
    └── storage.ts              # AsyncStorage CRUD layer
```

---

## How Atlas thinks

The AI system prompt lives in `ATLAS_WRITING_SOUL` inside `AtlasContext.tsx`. It instructs Atlas to skip common AI writing patterns: no em dashes, no bold markdown, no filler openers, no hedging conclusions.

When giving accountability feedback, it follows a strict sequence:
1. Observation — state the raw fact
2. Reasoning — why it matters
3. Suggestion — what to do about it
4. Evidence — your past data backing it up
5. Your call — gives you agency over the decision

Atlas receives up to 10 recent chat messages plus a full data snapshot (tasks, habits, goals, life areas, memories) injected into every request.

---

## Changes shipped on July 15, 2026

- Settings screen redesigned with expandable accordion sections
- Navigation header redesigned: centered layout, animated breathing status dot, "Your Second Brain" tagline
- App logo replaces the generic "A" circle avatar in chat bubbles and the typing indicator
- Typewriter animation for AI responses, streams characters at 60fps, skips animation for old messages
- Thought Process accordion renders `<think>` tag outputs from reasoning models cleanly
- Voice input: tap mic, speak, tap send, Deepgram transcribes and sends directly to Atlas
- Web Pomodoro features: live browser tab title countdown and BroadcastChannel-synced pop-out timer window

---

## License

Private. All rights reserved.
