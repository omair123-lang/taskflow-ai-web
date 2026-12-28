# TaskFlow AI (100% Free-Tier SaaS Stack)

[![Live App](https://img.shields.io/badge/Live%20App-GitHub%20Pages-0F766E?style=flat&logo=github)](https://omair123-lang.github.io/taskflow-ai-web/)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2Fomair123-lang%2Ftaskflow-ai-web&project-name=taskflow-ai&repository-name=taskflow-ai-web)

- **Live App (Free HTTPS + PWA):** https://omair123-lang.github.io/taskflow-ai-web/
- **Complete Hinglish Guide & Viva Notes:** [`PROJECT_GUIDE.md`](PROJECT_GUIDE.md)
- **Downloadable PDF Guide:** [`docs/TaskFlow_AI_Project_Guide.pdf`](docs/TaskFlow_AI_Project_Guide.pdf)

Smart AI-powered To-Do List & Task Management Web App built with **Next.js (App Router)**, **React**, **TypeScript**, **Tailwind CSS**, **Framer Motion**, **Recharts**, **Supabase PostgreSQL (Free Tier)**, and **Gemini API (Free Tier)**.

## Key Features Built
- **Core Task Management:** Create, edit, delete, complete, priorities (`high`, `medium`, `low`), due dates, reminders, custom categories & colors, custom tags, subtasks, recurring tasks (`daily`, `weekly`, `monthly`), archive & trash (with restore & empty trash).
- **Views:** Dashboard with real Recharts analytics, My Tasks list (live search, filters, sorting, drag-and-drop reorder), Kanban Board (touch & mouse drag-and-drop + mobile arrow buttons), Calendar month view, AI Assistant, Archive, Trash, Settings.
- **AI Features (Server-Side Only):** Natural language task creator, task breakdown into subtasks, priority suggestions, daily planning assistant, productivity recommendations, and browser Voice Input (`en-IN` / `hi-IN`).
  - *Honest Dual Mode:* Works right away with built-in **Smart Local AI** before keys are added, and switches automatically to **live Gemini AI (`gemini-2.5-flash` free tier)** once `GEMINI_API_KEY` is configured on the server.
- **100% Free Persistence:** Works immediately offline with browser persistence, and switches to **Supabase PostgreSQL + Auth + Row Level Security + Realtime** as soon as your free Supabase keys are added.
- **Android Mobile Ready:** Thumb-friendly bottom tab bar, installable PWA (`manifest.json` + `sw.js`), touch-friendly Kanban controls, CSV & PDF report export, dark/light/system themes, browser reminders, and keyboard shortcuts (`N`, `/`, `1-5`, `T`, `?`).

---

## Android Mobile Se 100% Free Setup Guide (Hinglish)

### Step 1: Free Supabase Database & Auth Setup
1. Android Chrome mein `https://supabase.com` kholo aur GitHub ya Google se **free account** banao.
2. **New Project** par click karo:
   - Name: `taskflow-ai`
   - Strong database password set karo aur save kar lo
   - Region: `South Asia (Mumbai)` (India ke liye sabse fast)
   - Plan: **Free** (\$0/month)
3. Project banne ke baad left menu mein **SQL Editor -> New Query** kholo.
4. Is project ki [`supabase/schema.sql`](supabase/schema.sql) file ka poora SQL paste karo aur **Run** dabao.
   - Isse `profiles`, `categories`, `tasks`, `subtasks` tables, Row Level Security (har user sirf apne tasks dekh sakta hai), aur Realtime automatic setup ho jayega.
5. **Project Settings -> API** mein jao aur yeh 2 values copy karo:
   - `Project URL` → `NEXT_PUBLIC_SUPABASE_URL`
   - `anon public` key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Step 2: Free Gemini API Key Setup
1. Mobile browser mein `https://aistudio.google.com/apikey` kholo.
2. Google account se login karke **Create API Key** dabao (free tier — koi credit card nahi chahiye).
3. Key copy karke **sirf server-side** `GEMINI_API_KEY` env variable mein daalo (kabhi `NEXT_PUBLIC_` mat lagana!).

### Step 3: Free Vercel Deployment (Live HTTPS URL)
1. Is project ko GitHub repository mein push karo.
2. Mobile browser mein `https://vercel.com` kholo (free **Hobby** plan).
3. **Add New -> Project** mein apna GitHub repo import karo.
4. **Environment Variables** section mein yeh 3 variables add karo:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
5. **Deploy** par click karo!
6. Live URL milne ke baad Supabase -> **Authentication -> URL Configuration** mein apna Vercel URL `Site URL` aur `Redirect URLs` mein add kar do.
7. Android Chrome mein apna live URL kholo -> 3 dots menu -> **Add to Home screen** -> **TaskFlow AI** real app ki tarah install ho jayega!

## Local Run
```bash
npm install
cp .env.example .env.local # optional for local mode, required for cloud Supabase/Gemini
npm run dev
```
