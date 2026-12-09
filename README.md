# OUTSTATION RUN: Kiwi Chase 🚂🐾🎵

**Live Game:** [outstation-run-kiwi-chase.vercel.app](https://outstation-run-kiwi-chase.vercel.app)  
**Created by:** Elina Arora

A mobile-first 3D Indian Railways endless-runner Progressive Web App (PWA) built with **React + Vite + TypeScript + Three.js (`@react-three/fiber`)**, backed by **Neon Serverless PostgreSQL** on **Vercel**.

---

## ✨ Features

- **3D Indian Railways Endless Runner (60fps Mobile & Desktop):**
  - Swipe Left/Right/Up/Down on mobile or use Arrow Keys / WASD / Spacebar on desktop.
  - **7 Indian Railways Zones:** *New Delhi Junction*, *Rail Yard*, *Rural Track*, *Riverside Bridge*, *Mountain Tunnel*, *City Outskirts*, and *Grand Metro Terminal*.
  - Multi-coach Indian Railways trains, overhead station LED boards, trackside chai stalls, golden TTT coin formations, and 4 track power-ups (TTT Magnet, Speed Boost, Shield, ×2 Score Multiplier).
- **5 Playable Characters & Kiwi the Cat:**
  - Pick your runner — **Shayan Pattem**, **Hemaang Pratap Singh**, **Bhuvan Shetty**, **Mashaal Shaikh**, or **Kurien Sebastian** — while **Kiwi** chases right behind you.
- **Spotify Integration (All 12 Songs of *You Are Now Heading: OutStation*):**
  - Embedded 12-song album player, **Spotify OAuth 2.0 PKCE**, **Spotify Connect** controls, and live **Background Spotify App** full-stream tracking (only counts full-length tracks played past 30 seconds — never counts 30s previews).
- **Unlimited Global All-India Leaderboard (Neon Serverless PostgreSQL):**
  - Real-time cloud leaderboard across all 28 Indian States & 8 Union Territories with server-side pagination, search, Top Scores / Top Streams sorting, exact global rank lookup, and cumulative lifetime stream counting.
- **Shareable 1080×1920 Score Card & Standalone HTML Export:**
  - Generates a downloadable vertical score card PNG on Game Over and includes a build script (`scripts/build-standalone-html.mjs`) for a single-file offline HTML bundle.

---

## 🛠️ Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, Zustand, Three.js (`@react-three/fiber`, `@react-three/drei`)
- **Backend / API:** Vercel Serverless Functions (`api/leaderboard.ts`)
- **Database:** Neon Serverless PostgreSQL (`@neondatabase/serverless`)
- **Hosting:** Vercel (`vercel.json`)

---

## 🚀 Local Development

```bash
# 1. Install dependencies
npm install

# 2. Run local dev server
npm run dev

# 3. Type-check and build production bundle
npm run build
```

### Environment Variables (`.env.local` / Vercel)
- `DATABASE_URL` — Neon PostgreSQL connection string for `/api/leaderboard`
- `VITE_SPOTIFY_CLIENT_ID` *(optional)* — Spotify Developer App Client ID for 1-tap OAuth PKCE & Spotify Connect
- `VITE_SPOTIFY_REDIRECT_URI` *(optional)* — OAuth callback URL (defaults to current origin)

---

## ⚖️ Notice & Disclaimer

Unofficial, non-commercial project made by Elina Arora. Not affiliated with or endorsed by OutStation, Visva Records, Republic Records, or UMG. All trademarks & media belong to their respective owners.
