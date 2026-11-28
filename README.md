# ⚡ The Circuit
> **A daily four-leg puzzle gauntlet built natively for Reddit on Devvit Web (Interactive Posts).**

One deterministic set of puzzles per UTC day. Four short games played in a fixed sequence, each with its own time budget, adding up to a single **0–1000** score, an emoji share string, badges, and a daily streak.

Built for the **Reddit Developer Platform (Devvit) Hackathon**.

---

## 🎮 The Four Legs

The gauntlet sequence balances cognitive modalities across warm-up, spatial reasoning, logic, information theory, and creative consensus:

| Leg | Name | Category | Budget | Max Points | Core Mechanic |
| :--- | :--- | :--- | :---: | :---: | :--- |
| **01** | **HALVE** | Geometry / Calm | 150s | 250 | Split an irregular polygon into $K$ equal-area pieces with straight cuts while steering clear of hatched forbidden zones. |
| **02** | **THE MACHINE** | Deductive Logic | 120s | 300 | Probe candidate inputs to discover the machine's hidden classification rule. Spare probes earn bonus points. |
| **03** | **FEWER QUESTIONS** | Information Theory | 90s | 250 | Rank items by optimal binary search splits using head-to-head comparisons. |
| **04** | **UNANIMOUS** | Crowd Consensus | 20s | 200 | Draw the prompt silhouette in 6 strokes or fewer. Higher consensus agreement with the crowd earns maximum points. |

**Total Run Time**: ~6.5 minutes. Timers pause between legs and only count while actively playing.

---

## ✨ Key Features & Non-Negotiable Rules

- **Deterministic Daily Content**: Generated from a date seed using a seeded PRNG (`splitmix32`). 365 days of pre-calibrated content—**zero runtime LLM calls**.
- **Server-Authoritative**: Game rules, secret patterns, and answer verifications run on the Devvit Web server backend. The client never receives answer keys.
- **One Scored Run Per Day**: Stored and locked atomically in Redis. Free, unranked practice replays are available after completion.
- **Solid-Color Tactile Game UI**: Restrained editorial typography, solid high-contrast palettes, physical button drops, and zero AI-slop gradients.
- **Dark Mode**: Automatically detects OS color scheme preference with a one-tap manual header toggle and `localStorage` persistence.
- **Mobile-First & Web-Optimized**: Designed for one-thumb play on mobile viewports (360×640) and renders as a centered, solid 560px game cabinet on desktop with no page-level scrolling.
- **No Grind Mechanics**: Zero energy meters, coins, rerolls, lives, or ads.

---

## 🛠️ Architecture & Tech Stack

```
Reddit Interactive Post (Devvit Web)
├── Client (React 18 + TypeScript + Vite)
│   ├── Custom SVG Geometry Engine (polygon clipping, shoelace area, line-circle intersections)
│   ├── Buffered Touch/Pointer Drawing Engine (sub-pixel path capture)
│   └── Solid Color Design System + Dark Mode Tokens
└── Server (Hono + TypeScript + CommonJS)
    ├── Daily Seed Generator (splitmix32 PRNG + Asset Banks)
    ├── Evaluation & Scoring Engines (Server-Authoritative)
    └── Reddit Redis Client (Atomic run locks, percentiles, crowd distributions)
```

- **Framework**: Devvit Web 0.15 (Interactive Posts)
- **Frontend**: React 18, TypeScript, custom SVG vector engines, CSS variables
- **Backend**: Hono serverless router compiled to CommonJS for Devvit runtime
- **Storage**: Devvit Redis (atomic keys, streak tracking, crowd percentiles)
- **Bundler**: Vite 5 (split client SPA and SSR server builds)
- **Testing**: Vitest (156 tests passing across 20 test suites)

---

## 🚀 Getting Started

### Prerequisites
- Node.js 20+
- npm 10+
- Reddit Developer account with [Devvit CLI](https://developers.reddit.com/docs/guides/quickstart)

### 1. Clone & Install
```bash
git clone https://github.com/Vedlovable/Circuit.git
cd Circuit
npm install
```

### 2. Run Tests
```bash
npm test
```
All 156 unit tests across geometry math, logic evaluation, seeded PRNG, server routes, and dark mode will execute:
```text
Test Files  20 passed (20)
Tests       156 passed (156)
```

### 3. Build Client & Server Bundles
```bash
npm run build:client
npm run build:server
```
Outputs:
- `dist/client/`: Webview interactive post bundle (HTML, JS, CSS)
- `dist/server/index.js`: CommonJS serverless bundle for Devvit backend

### 4. Deploy & Playtest on Reddit
1. Log in to your Reddit Developer account:
   ```bash
   npx devvit login
   ```
2. Upload the application:
   ```bash
   npx devvit upload
   ```
3. Install and playtest on your test subreddit:
   ```bash
   npx devvit playtest the_circuit_dev
   ```
4. Navigate to r/the_circuit_dev, click **Create Post**, select **Interactive Post**, and start playing!

---

## 🧪 Simulation & Calibration
To ensure all 365 daily seeds produce solvable, balanced puzzles without human intervention, run the year-long simulation suite:
```bash
npx vitest run tools/sim/__tests__/run365.test.ts
```

---

## 📄 License
BSD-3-Clause
