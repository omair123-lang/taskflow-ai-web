# TaskFlow AI — Complete Project Guide, Usage & Viva Notes

> **Live App (Free HTTPS):** https://omair123-lang.github.io/taskflow-ai-web/  
> **GitHub Repository:** https://github.com/omair123-lang/taskflow-ai-web  
> **Budget:** ₹0 (100% Free-Tier Stack)

---

## 1. Project Overview (Yeh Project Kya Hai?)

**TaskFlow AI** ek modern, responsive, mobile-first **AI-powered To-Do List & Task Management Web Application (PWA)** hai.  
Ise specially desktop aur **Android mobile browser** dono par smooth chalne ke liye design kiya gaya hai — aur yeh internet ke bina bhi offline kaam karta hai.

### Key Highlights
- Premium Dark / Light / System themes with smooth transitions
- Complete Task CRUD (Create, Edit, Complete, Archive, Trash, Restore, Permanent Delete)
- Priorities (`High`, `Medium`, `Low`), Due Dates, Browser Reminders, Recurring Tasks (`Daily`, `Weekly`, `Monthly`)
- Custom Categories (with colors), Tags, Subtasks, Search, Sort & Advanced Filters
- Drag-and-Drop list reordering + 3-column Kanban Board (mobile arrows + touch drag)
- Interactive Month Calendar view
- AI Assistant (Natural Language Task Parsing, Subtasks Breakdown, Priority Advice, Daily Planner, Voice Input)
- Real Analytics Dashboard (KPIs, Daily Goal Progress, Weekly Productivity Bar Chart, Priority Mix Donut Chart)
- Real **CSV** and **PDF** task report exports
- Installable **PWA** (Android Chrome *Add to Home screen*) + Offline Service Worker
- Production-ready **Supabase PostgreSQL** schema with Row Level Security (RLS), Auth, and Realtime sync

---

## 2. App Ko Kaise Use Karein (Step-by-Step User Guide)

App ke niche (mobile par) **5 main tabs** aur side menu (`☰`) milta hai:

1. **Home (Dashboard)**
   - First time blank hone par **`Load Sample Tasks`** tap karo (8 sample tasks + charts instantly populate ho jayenge) ya **`+ New Task`** se apna task banao.
   - Dekho: **Total Tasks**, **Completed**, **Pending**, **Overdue**, **Daily Goal progress**, **Weekly Productivity bar chart**, **Open by Priority donut chart**, aur **Priority Focus Queue**.
2. **Tasks (My Tasks)**
   - Circle checkbox se task **Done** mark karo. Recurring tasks (`Daily`/`Weekly`/`Monthly`) complete hone par agla task auto-schedule kar dete hain.
   - Search bar, Priority/Status/Category/Tag filters, aur Date chips (`Today`, `Overdue`, `Upcoming`, `No Date`) use karo.
   - **`✨` (AI Breakdown)** button se task chhote subtasks mein toot jata hai.
   - **`CSV` / `PDF`** buttons se poori filtered report download karo.
   - Left drag handle (`⋮⋮`) se task reorder karo.
3. **Board (Kanban Board)**
   - 3 columns: **To Do → In Progress → Done**.
   - Desktop/touch par drag karo, ya mobile par card ke **`←` / `→`** buttons tap karo.
4. **Plan (Calendar)**
   - Month grid par kisi bhi date ko tap karo, us din ke tasks dekho, aur **`+ Add`** se us date ka task banao.
5. **AI (AI Assistant)**
   - Hinglish ya English mein likho ya **Speak** mic button se bolo:  
     *"Kal urgent DSA exam notes finish karna hai #study"*
   - **`Parse with AI`** → Title, Priority, Category, Due date, aur Subtasks auto-fill honge → **`+ Add Task`**.
   - **`Generate Today's Plan`** → focused time-block schedule + productivity tips.
6. **Side Menu (`☰`)**
   - **Archive** (restore/trash), **Trash** (restore/delete/empty trash), aur **Settings** (Theme, Name, Daily Goal, AI Language, Categories, Reminders, Exports, Clear Data, Supabase Auth).

---

## 3. Tech Stack & Languages Used

| Layer | Technology / Language | Role (Simple Explanation) |
| :--- | :--- | :--- |
| Core Language | **TypeScript** (`.ts`, `.tsx`) | Safe JavaScript with strict typing |
| Frontend & Framework | **Next.js (App Router) + React** | Fast UI, routing, and server API endpoints |
| Styling & UI | **Tailwind CSS + HTML/CSS** | Responsive layout, Dark/Light design tokens |
| Animations | **Framer Motion** | Smooth page, modal, drawer & toast motion |
| Data Visualization | **Recharts** | Weekly bar chart & priority donut chart |
| Icons | **Lucide React** | Clean minimalist SaaS iconography |
| Drag & Drop | **@dnd-kit** | Touch & mouse sortable list and Kanban |
| Validation | **Zod** | Strict form and API request validation |
| Dates & Export | **date-fns + jsPDF** | Date logic, recurrence, and PDF reports |
| Voice Input | **Web Speech API** | Speech-to-text task entry (`en-IN` / `hi-IN`) |
| Database (Ready) | **Supabase PostgreSQL (SQL)** | Auth, persistent tables, RLS, Realtime sync |
| AI Layer | **Gemini API (Free Tier) + Local NLP** | Server-side AI + offline Smart Local fallback |
| Offline / PWA | **Manifest + Service Worker** | Installable Android app & offline caching |
| Hosting | **GitHub Pages (Live) / Vercel** | Free HTTPS hosting with zero card needed |

---

## 4. Architecture & Important Files

```text
taskflow-ai/
├── public/
│   ├── icons/                 # Custom generated PWA icons (180, 192, 512)
│   ├── manifest.json          # Android installable PWA manifest
│   └── sw.js                  # Offline caching service worker
├── supabase/
│   └── schema.sql             # PostgreSQL tables, triggers, indexes, RLS & Realtime
├── src/
│   ├── app/
│   │   ├── api/ai/            # Server-only Gemini API routes (parse, breakdown, plan, status)
│   │   ├── globals.css        # Light & Dark design tokens
│   │   ├── layout.tsx         # Root layout, fonts & PWA metadata
│   │   └── page.tsx           # Main entry point
│   ├── components/
│   │   ├── TaskFlowApp.tsx    # Shell: sidebar, mobile header, bottom nav, shortcuts
│   │   ├── TaskModal.tsx      # Create/edit task form + voice + AI breakdown
│   │   ├── Badges.tsx         # Priority & status badges
│   │   ├── ShortcutsModal.tsx # Keyboard shortcut guide
│   │   ├── ToastContainer.tsx # Notification toasts
│   │   └── views/             # Dashboard, Tasks, Kanban, Calendar, AI, Archive/Trash, Settings
│   ├── contexts/
│   │   └── TaskFlowProvider.tsx # Dual-mode state layer (localStorage + Supabase sync)
│   ├── hooks/
│   │   └── useVoiceInput.ts   # Browser speech recognition hook
│   ├── lib/
│   │   ├── gemini.ts          # Server-only Gemini REST helper (x-goog-api-key header)
│   │   ├── ai-fallback.ts     # Offline Hinglish/English Smart Local AI parser & planner
│   │   ├── export.ts          # CSV & PDF export helpers
│   │   ├── validators.ts      # Zod validation schemas
│   │   ├── supabase/          # Browser & server Supabase clients
│   │   └── utils.ts           # Dates, recurrence, IDs & assetUrl helper
│   └── types/task.ts          # Shared TypeScript interfaces
├── vercel.json                # Free-tier Vercel headers for PWA & security
└── .env.example               # Safe empty env variable template
```

### Dual-Mode Design (Smart Engineering)
- **Live on GitHub Pages right now:** Data persists offline in browser `localStorage` and AI features run via `ai-fallback.ts` (Smart Local AI) with zero cost and zero setup.
- **Cloud Upgrade Ready (`main` branch):** Adding free Supabase keys (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) enables real user Auth, PostgreSQL storage, RLS isolation, and Realtime multi-device sync. Adding a free server-side `GEMINI_API_KEY` on Vercel enables live `gemini-2.5-flash` responses.

---

## 5. Database Schema (Supabase PostgreSQL)

Defined in [`supabase/schema.sql`](supabase/schema.sql):
- **`profiles`** — linked to `auth.users` (theme, daily goal, notifications, AI language)
- **`categories`** — per-user custom categories with hex colors
- **`tasks`** — title, description, status, priority, tags (`text[]`), due date, reminder, recurrence, position, archive/trash flags, timestamps
- **`subtasks`** — linked to `tasks` with cascade delete, completion flag & position

**Security:** Row Level Security (RLS) is enabled on all 4 tables (`auth.uid() = user_id`), ensuring users can only access their own records.

---

## 6. Presentation Pitch (30-Second Intro)

> *"Maine **TaskFlow AI** banaya hai — ek modern, mobile-first AI-powered Task Management SaaS web app. Ismein users tasks manage karne ke saath Kanban board, Calendar, interactive analytics charts, voice task creation, CSV/PDF export, aur AI daily planning use kar sakte hain. Yeh **Next.js, React, TypeScript, Tailwind CSS, Framer Motion, aur Recharts** se bana hai. Backend mein **Supabase PostgreSQL** schema (with Row Level Security) aur server-side **Gemini API** integrate kiya hai, saath hi **PWA + offline Smart Local AI** fallback diya hai taaki app internet ke bina bhi chale. Code **GitHub** par hai aur live app **GitHub Pages** par 100% free host kiya gaya hai."*

---

## 7. Common Viva / Interview Questions & Short Answers

1. **Q: API keys frontend mein leak hone se kaise bachaya?**  
   **A:** Gemini API sirf Next.js server Route Handlers (`/api/ai/*`) mein `x-goog-api-key` header se call hoti hai. Frontend kabhi secret key access nahi karta.

2. **Q: Database mein user privacy kaise maintain hoti hai?**  
   **A:** Supabase PostgreSQL par **Row Level Security (RLS)** enable hai (`auth.uid() = user_id`). Isse database level par ek user dusre ke tasks read/write/delete nahi kar sakta.

3. **Q: Offline ya bina API key ke app kaise kaam karta hai?**  
   **A:** Dual-mode architecture hai: Service Worker + `localStorage` offline persistence dete hain, aur `ai-fallback.ts` local NLP engine Hinglish/English tasks parse aur break down karta hai.

4. **Q: Mobile UX ke liye kya special kiya?**  
   **A:** Responsive layout (`360px+`), thumb-friendly bottom navigation bar, touch-enabled `@dnd-kit` drag-and-drop + quick arrow buttons in Kanban, Web Speech voice input, aur installable PWA manifest.

5. **Q: Keyboard shortcuts kaun-kaun se hain?**  
   **A:** `N` (New task), `/` (Search), `1–5` (Switch views), `T` (Toggle theme), `?` (Shortcuts help), `Esc` (Close modal).

6. **Q: Project ka total cost kitna hai?**  
   **A:** **₹0** — 100% free-tier stack (Next.js, GitHub Pages, Supabase Free Tier, Gemini API Free Tier).
