<div align="center">
  <img src="public/navbar_logo.svg" width="120" alt="AlgoTrack Logo" />
  <h1>AlgoTrack</h1>
  <p>
    <a href="https://github.com/DivyAgarwal1/AlgoTrack/actions/workflows/ci.yml">
      <img src="https://github.com/DivyAgarwal1/AlgoTrack/actions/workflows/ci.yml/badge.svg" alt="CI" />
    </a>
  </p>
  <p>A unified competitive programming dashboard aggregating live ratings, submissions, heatmaps, and contest schedules across <strong>Codeforces</strong>, <strong>LeetCode</strong>, and <strong>AtCoder</strong>.</p>
  <p>
    <a href="https://algotrack-app.vercel.app"><strong>Live Demo → algotrack-app.vercel.app</strong></a>
  </p>
</div>

---

## Features

- **Unified Multi-Platform Dashboard:** Tracks total solved problems, best ratings, and interactive rating progression charts across **Codeforces**, **LeetCode**, and **AtCoder**.
- **365-Day Activity Heatmap:** A GitHub-style contribution graph combining daily problem-solving activity, total active days, and longest streak across all platforms.
- **Interactive Contest Calendar:** Displays upcoming contests from all three platforms in a monthly grid and list view, with local registration tracking.
- **Cloud-Synced Bookmarks & Editable Handles:** Star interesting problems on any platform and update your linked handles anytime—synced across devices with **Firebase Firestore**.
- **Flexible Authentication & 1-Click Demo Mode:** Supports **Email/Password** sign-in and a **No-Login Demo Mode** so anyone can explore live stats immediately.
- **Cache-First & Offline-Ready:** Combines a versioned **Stale-While-Revalidate** `localStorage` cache (5-minute TTL) for external APIs with **Firebase IndexedDB** offline persistence for user data.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, React Router v7, Recharts, Lucide React |
| **Build & Quality** | Vite 8 (HMR, `React.lazy` code-splitting, vendor chunking), Vitest, Oxlint, GitHub Actions CI |
| **Backend & Caching** | Firebase Auth + Firestore (IndexedDB persistence), Vercel Serverless Functions (`/api/contests`) + Upstash Redis shared cache |
| **External APIs** | Codeforces REST API (`Promise.all`), LeetCode GraphQL API, Kenkoooo (AtCoder) Community API + `DOMParser` contest parser |
| **Deployment** | Vercel (Static SPA hosting + Edge Rewrites for CORS proxying & SPA routing) |

---

## Architecture Overview

```text
Browser (React 19 SPA)
 ├──► Firebase Auth & Firestore (+ IndexedDB Offline Persistence)
 │     • users/{uid}      → Linked platform handles
 │     • bookmarks/{uid}  → Cloud-synced bookmarked problems
 │
 ├──► Direct Client Fetch (CORS-enabled APIs, avoids single-IP bottlenecks)
 │     • Codeforces REST API (user.info, user.rating, user.status)
 │     • Kenkoooo AtCoder Community API (paginated submissions)
 │
 └──► Same-Origin Reverse Proxy (Vite Dev Proxy / Vercel Edge Rewrites)
       • /api/leetcode/*  ──► https://leetcode.com/*  (GraphQL)
       • /api/atcoder/*   ──► https://atcoder.jp/*    (Rating JSON & Contests)
```

### Engineering Highlights
- **Stale-While-Revalidate Caching (`src/lib/api.ts`):** Serves cached platform stats in `0ms` while silently refreshing stale entries (>5 minutes) in the background, with versioned cache keys (`v10_`) for safe schema updates.
- **Resilient Networking:** Every API call uses an `AbortController` timeout (5–8s) and independent per-platform loading/error states so one slow API never blocks the rest of the dashboard.
- **CORS Reverse Proxy (`vite.config.js` & `vercel.json`):** Proxies LeetCode and AtCoder requests server-to-server without maintaining a custom backend server.

---

## Local Setup

1. **Clone the repository:**
   ```bash
   git clone https://github.com/DivyAgarwal1/cp-tracker.git
   cd cp-tracker
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the project root with your Firebase project keys:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   VITE_FIREBASE_MEASUREMENT_ID=your_measurement_id
   ```

4. **Start the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:5173](http://localhost:5173) in your browser.
