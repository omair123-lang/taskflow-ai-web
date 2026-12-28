/* eslint-disable @typescript-eslint/no-require-imports */
const fs = require("fs");
const path = require("path");
const { jsPDF } = require("jspdf");
const autoTable = require("jspdf-autotable").default;

const outDir = path.join(__dirname, "..", "docs");
fs.mkdirSync(outDir, { recursive: true });
const outFile = path.join(outDir, "TaskFlow_AI_Project_Guide.pdf");

const doc = new jsPDF({ orientation: "portrait", unit: "pt", format: "a4" });
const pageW = doc.internal.pageSize.getWidth();
const pageH = doc.internal.pageSize.getHeight();
const margin = 44;
const contentW = pageW - margin * 2;
const TEAL = [15, 118, 110];
const TEAL_DARK = [11, 90, 84];
const DARK = [22, 24, 26];
const MUTED = [92, 98, 104];
const BG_SOFT = [243, 246, 245];
const BORDER = [222, 226, 224];

let y = 0;

function drawSwitcherOnPage(activeLang, isCover) {
  const pillW = 62;
  const pillH = 19;
  const gap = 6;
  const totalW = pillW * 2 + gap;
  const xStart = pageW - margin - totalW;
  const py = isCover ? 22 : 16;

  // English pill -> Page 1
  const enActive = activeLang === "en";
  if (enActive) {
    doc.setFillColor(...(isCover ? [255, 255, 255] : TEAL));
  } else {
    doc.setFillColor(...(isCover ? TEAL_DARK : BG_SOFT));
  }
  doc.setDrawColor(...(isCover ? [255, 255, 255] : BORDER));
  doc.setLineWidth(0.7);
  doc.roundedRect(xStart, py, pillW, pillH, 9, 9, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...(enActive ? (isCover ? TEAL : [255, 255, 255]) : (isCover ? [230, 246, 244] : DARK)));
  doc.text("English", xStart + pillW / 2, py + 12.5, { align: "center" });
  doc.link(xStart, py, pillW, pillH, { pageNumber: 1 });

  // Hinglish pill -> Page 4
  const hiX = xStart + pillW + gap;
  const hiActive = activeLang === "hi";
  if (hiActive) {
    doc.setFillColor(...(isCover ? [255, 255, 255] : TEAL));
  } else {
    doc.setFillColor(...(isCover ? TEAL_DARK : BG_SOFT));
  }
  doc.setDrawColor(...(isCover ? [255, 255, 255] : BORDER));
  doc.roundedRect(hiX, py, pillW, pillH, 9, 9, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...(hiActive ? (isCover ? TEAL : [255, 255, 255]) : (isCover ? [230, 246, 244] : DARK)));
  doc.text("Hinglish", hiX + pillW / 2, py + 12.5, { align: "center" });
  doc.link(hiX, py, pillW, pillH, { pageNumber: 4 });

  if (!isCover) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...MUTED);
    doc.text(
      activeLang === "en" ? "TaskFlow AI Guide - English Edition" : "TaskFlow AI Guide - Hinglish Edition",
      margin,
      py + 12.5
    );
  }
}

function sectionTitle(num, title) {
  doc.setFillColor(...TEAL);
  doc.roundedRect(margin, y, 22, 18, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(String(num), margin + 11, y + 12.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...DARK);
  doc.text(title, margin + 30, y + 13.5);

  y += 23;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);
  y += 13;
}

function paragraph(text, size = 9.6, color = DARK, lineH = 13.5) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(text, contentW);
  doc.text(lines, margin, y);
  y += lines.length * lineH + 5;
}

function bullet(label, text) {
  doc.setFontSize(9.2);
  doc.setFillColor(...TEAL);
  doc.circle(margin + 4, y - 3, 2, "F");
  if (label) {
    const labelStr = `${label}: `;
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...DARK);
    doc.text(labelStr, margin + 12, y);
    const labelW = doc.getTextWidth(labelStr);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    const firstPart = doc.splitTextToSize(text, contentW - 14 - labelW);
    doc.text(firstPart[0] || "", margin + 12 + labelW, y);
    if (firstPart.length > 1) {
      const restText = firstPart.slice(1).join(" ");
      const restLines = doc.splitTextToSize(restText, contentW - 14);
      doc.text(restLines, margin + 12, y + 12.5);
      y += (restLines.length + 1) * 12.5 + 3.5;
      return;
    }
    y += 12.5 + 3.5;
  } else {
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    const lines = doc.splitTextToSize(text, contentW - 14);
    doc.text(lines, margin + 12, y);
    y += lines.length * 12.5 + 3.5;
  }
}

function buildEdition(lang, copy, startNewPage) {
  if (startNewPage) doc.addPage();

  // ---------------- COVER / PAGE 1 ----------------
  doc.setFillColor(...TEAL);
  doc.rect(0, 0, pageW, 134, "F");
  drawSwitcherOnPage(lang, true);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(26);
  doc.setTextColor(255, 255, 255);
  doc.text("TaskFlow AI", margin, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  doc.setTextColor(218, 244, 240);
  doc.text(copy.subtitle, margin, 78);

  doc.setFontSize(8.8);
  doc.setTextColor(235, 250, 248);
  doc.text(copy.coverHint, margin, 102);

  // Links card
  y = 150;
  doc.setFillColor(...BG_SOFT);
  doc.setDrawColor(...BORDER);
  doc.roundedRect(margin, y, contentW, 64, 8, 8, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(...TEAL);
  doc.text("LIVE APP:", margin + 14, y + 19);
  doc.text("GITHUB:", margin + 14, y + 36);
  doc.text("WEB GUIDE:", margin + 14, y + 53);

  doc.setFont("helvetica", "normal");
  doc.setTextColor(...DARK);
  doc.textWithLink("https://omair123-lang.github.io/taskflow-ai-web/", margin + 84, y + 19, {
    url: "https://omair123-lang.github.io/taskflow-ai-web/",
  });
  doc.textWithLink("https://github.com/omair123-lang/taskflow-ai-web", margin + 84, y + 36, {
    url: "https://github.com/omair123-lang/taskflow-ai-web",
  });
  doc.textWithLink("https://omair123-lang.github.io/taskflow-ai-web/guide/", margin + 84, y + 53, {
    url: "https://omair123-lang.github.io/taskflow-ai-web/guide/",
  });

  y += 82;
  sectionTitle(1, copy.s1Title);
  paragraph(copy.s1Body);
  copy.s1Bullets.forEach(([k, v]) => bullet(k, v));

  y += 6;
  sectionTitle(2, copy.s2Title);
  paragraph(copy.s2Intro, 9.2, MUTED, 12.5);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [copy.s2Head],
    body: copy.s2Rows,
    styles: { fontSize: 8.8, cellPadding: 5.5, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
    headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: BG_SOFT },
    columnStyles: { 0: { cellWidth: 112, fontStyle: "bold" } },
  });

  // ---------------- PAGE 2 ----------------
  doc.addPage();
  drawSwitcherOnPage(lang, false);
  y = 52;

  sectionTitle(3, copy.s3Title);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [copy.s3Head],
    body: copy.s3Rows,
    styles: { fontSize: 8.7, cellPadding: 5.3, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
    headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: BG_SOFT },
    columnStyles: { 0: { cellWidth: 94, fontStyle: "bold" }, 1: { cellWidth: 146 } },
  });

  y = doc.lastAutoTable.finalY + 18;
  sectionTitle(4, copy.s4Title);
  copy.s4Bullets.forEach(([k, v]) => bullet(k, v));

  // ---------------- PAGE 3 ----------------
  doc.addPage();
  drawSwitcherOnPage(lang, false);
  y = 52;

  sectionTitle(5, copy.s5Title);
  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [copy.s5Head],
    body: copy.s5Rows,
    styles: { fontSize: 8.6, cellPadding: 5.2, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
    headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
    alternateRowStyles: { fillColor: BG_SOFT },
    columnStyles: { 0: { cellWidth: 74, fontStyle: "bold" }, 1: { cellWidth: 222 } },
  });

  y = doc.lastAutoTable.finalY + 16;
  sectionTitle(6, copy.s6Title);
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9.5);
  const pitchLines = doc.splitTextToSize(copy.pitch, contentW - 28);
  const pitchBoxH = pitchLines.length * 12.6 + 20;
  doc.setFillColor(...BG_SOFT);
  doc.setDrawColor(...TEAL);
  doc.setLineWidth(1.1);
  doc.roundedRect(margin, y, contentW, pitchBoxH, 8, 8, "FD");
  doc.setTextColor(...DARK);
  doc.text(pitchLines, margin + 14, y + 17);
  y += pitchBoxH + 14;

  sectionTitle(7, copy.s7Title);
  copy.qas.forEach(([q, a]) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.3);
    doc.setTextColor(...TEAL);
    doc.text(q, margin, y);
    y += 11.2;
    paragraph(a, 8.9, DARK, 11.8);
  });

  sectionTitle(8, copy.s8Title);
  copy.s8Bullets.forEach(([k, v]) => bullet(k, v));
}

const ENGLISH = {
  subtitle: "Smart AI-Powered To-Do List & Task Management Web App (PWA)",
  coverHint: "English Edition (Pages 1-3)  |  Tap [English] or [Hinglish] top-right on any page to switch",
  s1Title: "Project Overview",
  s1Body:
    "TaskFlow AI is a modern, responsive, mobile-first AI-powered To-Do List and Task Management Web Application (PWA). Built for both desktop and Android mobile browsers, it can be installed via Chrome 'Add to Home screen' and continues to work offline.",
  s1Bullets: [
    ["Dual-Mode Storage", "Runs live right now on GitHub Pages using browser localStorage. Adding free Supabase keys automatically enables PostgreSQL cloud Auth, RLS privacy, and Realtime sync."],
    ["Smart AI Layer", "Server-side Gemini API (free tier) route handlers are ready. When no API key is configured, the built-in Smart Local AI (English/Hinglish NLP) runs seamlessly offline."],
    ["Zero Paid Cost", "No paid APIs, credit cards, or paid subscriptions required - the entire architecture uses a 100% free-tier stack (Rs. 0)."],
  ],
  s2Title: "How to Use the App (Step-by-Step Guide)",
  s2Intro: "On mobile, use the 5 bottom navigation tabs and the top-left Menu button:",
  s2Head: ["Tab / Section", "Features & How to Use"],
  s2Rows: [
    ["Home (Dashboard)", "View Total, Completed, Pending, and Overdue KPIs, Daily Goal bar, Weekly Productivity bar chart, Priority Donut chart, and Focus Queue. Tap 'Load Sample Tasks' or '+ New Task' to start."],
    ["Tasks (My Tasks)", "Create, edit, complete, search, sort, and filter by Priority, Status, Category, Tag, or Due date. Use the Sparkle button for AI subtask breakdown, drag handles to reorder, and CSV/PDF export."],
    ["Board (Kanban)", "3 columns: To Do, In Progress, Done. Drag cards across columns on desktop/touch, or tap the left/right arrow buttons on each card for effortless mobile movement."],
    ["Plan (Calendar)", "Interactive month grid. Tap any date to inspect scheduled tasks and click '+ Add' to create a new task directly for that date."],
    ["AI (AI Assistant)", "Type naturally in English or Hinglish, or tap 'Speak' for voice input (e.g., 'Finish urgent DSA notes tomorrow #study'). Use 'Parse with AI' and 'Generate Today's Plan'."],
    ["Archive / Trash", "Open the top-left Menu to archive completed clutter, restore deleted tasks from Trash, permanently delete items, or click 'Empty Trash'."],
    ["Settings", "Switch Light/Dark/System themes, edit Display Name, Daily Goal, AI Language, Custom Categories with colors, Browser Reminders, CSV/PDF exports, and Supabase Auth."],
  ],
  s3Title: "Tech Stack & Languages Used",
  s3Head: ["Layer", "Technology / Language", "Purpose"],
  s3Rows: [
    ["Core Language", "TypeScript (.ts, .tsx)", "Type-safe JavaScript that catches bugs at compile time"],
    ["Framework", "Next.js (App Router) + React", "Fast UI architecture, routing, and server API routes"],
    ["Styling", "Tailwind CSS + HTML/CSS", "Responsive SaaS UI with Light/Dark CSS theme tokens"],
    ["Animations", "Framer Motion", "Smooth modals, mobile drawer, toasts & view transitions"],
    ["Charts", "Recharts", "Interactive Weekly Productivity bar & Priority donut charts"],
    ["Icons", "Lucide React", "Clean, minimalist SaaS vector iconography"],
    ["Drag & Drop", "@dnd-kit", "Mouse and Android touch sortable lists & Kanban board"],
    ["Validation", "Zod", "Strict client form and server API input validation"],
    ["Dates & PDF", "date-fns + jsPDF", "Overdue/recurring date math and client PDF exports"],
    ["Voice Input", "Web Speech API", "Browser speech-to-text task creation (en-IN / hi-IN)"],
    ["Database (Ready)", "Supabase PostgreSQL (SQL)", "Auth, tables, Row Level Security & Realtime sync"],
    ["AI Engine", "Gemini API + Local NLP", "Server-side Gemini + offline Smart Local AI fallback"],
    ["Offline PWA", "Manifest + Service Worker", "Installable Android app & offline asset caching"],
    ["Hosting", "GitHub Pages / Vercel", "Free HTTPS deployment & Git version control"],
  ],
  s4Title: "Project Structure & Architecture",
  s4Bullets: [
    ["src/components/TaskFlowApp.tsx", "Application shell with desktop sidebar, mobile header, thumb-friendly bottom nav bar & keyboard shortcuts (N, /, 1-5, T, ?)."],
    ["src/components/views/", "Focused views: DashboardView, TasksView, KanbanView, CalendarView, AiAssistantView, CollectionView, and SettingsView."],
    ["src/components/TaskModal.tsx", "Create/Edit task dialog with Zod validation, voice input, subtasks checklist, and AI Breakdown button."],
    ["src/contexts/TaskFlowProvider.tsx", "Dual-mode state manager supporting offline localStorage persistence and live Supabase PostgreSQL + Realtime sync."],
    ["src/lib/gemini.ts & api/ai/*", "Server-only Gemini REST helper using the x-goog-api-key header so secrets never touch the browser."],
    ["src/lib/ai-fallback.ts", "Deterministic offline NLP engine supporting English and Hinglish task parsing, breakdowns & daily plans."],
    ["src/lib/export.ts", "Real client-side CSV and jsPDF autoTable report generator."],
    ["supabase/schema.sql", "Production PostgreSQL schema: profiles, categories, tasks, subtasks, triggers, indexes, Realtime & RLS policies."],
    ["public/manifest.json & sw.js", "Android PWA manifest, custom generated app icons (180/192/512), and offline service worker."],
  ],
  s5Title: "Database Schema (Supabase PostgreSQL)",
  s5Head: ["Table", "Key Columns", "Purpose / Security"],
  s5Rows: [
    ["profiles", "id, email, full_name, theme, daily_goal, ai_language", "Auto-created on signup via trigger. RLS: auth.uid() = id."],
    ["categories", "id, user_id, name, color, created_at", "Default Personal/Work/Study/Health + custom user categories."],
    ["tasks", "id, user_id, category_id, title, status, priority, tags[], due_date, reminder_at, recurrence, is_archived, is_trashed", "Core task table with indexes & Realtime enabled."],
    ["subtasks", "id, task_id, user_id, title, is_completed, position", "Cascade delete with parent task. Strict user RLS."],
  ],
  s6Title: "30-Second Presentation Pitch",
  pitch:
    '"I built TaskFlow AI, a modern, mobile-first AI-powered Task Management SaaS web application. It combines full task CRUD, a Kanban board, interactive Calendar, Recharts analytics, voice task creation, CSV/PDF exports, and AI daily planning. It is engineered with Next.js, React, TypeScript, Tailwind CSS, Framer Motion, and Recharts. The backend includes a Supabase PostgreSQL schema with Row Level Security and server-side Gemini API handlers, plus a PWA offline Smart Local AI fallback so it works even without internet. The source is on GitHub and deployed free on GitHub Pages."',
  s7Title: "Common Interview & Viva Q&A",
  qas: [
    ["Q1. How are API keys protected from exposure?", "All Gemini API calls run exclusively inside Next.js server Route Handlers (/api/ai/*) using the x-goog-api-key header. Secret keys are never shipped to frontend code."],
    ["Q2. How do you ensure one user cannot view another user's tasks?", "Supabase PostgreSQL Row Level Security (RLS) is enabled on all tables (auth.uid() = user_id), enforcing strict user data isolation at the database layer."],
    ["Q3. How does the app function offline or without API keys?", "Through a dual-mode architecture: PWA Service Worker and localStorage persist data offline, while ai-fallback.ts handles natural language parsing and planning locally."],
    ["Q4. What mobile UX optimizations were implemented?", "360px+ responsive grids, thumb-friendly bottom navigation, touch drag-and-drop with arrow fallbacks in Kanban, Web Speech voice input (en-IN / hi-IN), and installable PWA."],
    ["Q5. Which keyboard shortcuts are supported?", "N (New task), / (Search focus), 1-5 (Switch views), T (Toggle Light/Dark theme), ? (Shortcuts modal), and Esc (Close dialogs)."],
    ["Q6. What is the total cost of running this project?", "Rs. 0 (100% free tier): Next.js, GitHub Pages hosting, Supabase Free Tier, and Google AI Studio Gemini Free Tier."],
  ],
  s8Title: "Optional Future Cloud Upgrade (Free Tier)",
  s8Bullets: [
    ["1. Supabase Free DB", "Create a free project on supabase.com, run supabase/schema.sql, and copy NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."],
    ["2. Gemini Free API", "Generate a free server-side GEMINI_API_KEY at aistudio.google.com/apikey (never add NEXT_PUBLIC_ prefix)."],
    ["3. Vercel Free Deploy", "Import omair123-lang/taskflow-ai-web on vercel.com, add the 3 environment variables, and click Redeploy."],
  ],
};

const HINGLISH = {
  subtitle: "Smart AI-Powered To-Do List & Task Management Web App (PWA)",
  coverHint: "Hinglish Edition (Pages 4-6)  |  Kisi bhi page par [English] ya [Hinglish] dabao",
  s1Title: "Project Overview (Yeh Project Kya Hai?)",
  s1Body:
    "TaskFlow AI ek modern, responsive, mobile-first AI-powered To-Do List aur Task Management Web Application (PWA) hai. Ise desktop aur Android mobile browser dono par smooth chalne ke liye design kiya gaya hai. User isse Chrome ke 'Add to Home screen' se asli mobile app ki tarah install kar sakta hai aur yeh offline bhi kaam karta hai.",
  s1Bullets: [
    ["Dual-Mode Storage", "Abhi GitHub Pages par browser localStorage mein data safe rehta hai. Supabase keys add karne par PostgreSQL cloud auth, RLS privacy, aur Realtime sync automatic active ho jata hai."],
    ["Smart AI Layer", "Server-side Gemini API (free tier) ready hai, aur key na hone par built-in Smart Local AI (Hinglish/English NLP) offline kaam karta hai."],
    ["Zero Paid Cost", "Koi paid API, credit card, ya paid hosting use nahi hua - poora project Rs. 0 free-tier stack par hai."],
  ],
  s2Title: "App Ko Kaise Use Karein (Step-by-Step Guide)",
  s2Intro: "Mobile screen ke niche 5 main tabs aur top-left Menu button diya gaya hai:",
  s2Head: ["Tab / Section", "Kya Milta Hai & Kaise Use Karein"],
  s2Rows: [
    ["Home (Dashboard)", "Total, Completed, Pending, Overdue KPIs, Daily Goal bar, Weekly Productivity bar chart, Priority Donut chart aur Focus Queue. Blank hone par 'Load Sample Tasks' ya '+ New Task' tap karein."],
    ["Tasks (My Tasks)", "Create, Edit, Complete, Search, Sort & Filters (Priority, Status, Category, Tag, Due date). Sparkle button se AI subtasks breakdown, drag handle se reorder, aur CSV/PDF export."],
    ["Board (Kanban)", "3 columns: To Do, In Progress, Done. Card ko drag-and-drop karein ya mobile par card ke andar wale left/right arrow buttons se column switch karein."],
    ["Plan (Calendar)", "Interactive month calendar. Kisi bhi date par tap karke us din ke tasks dekhein aur '+ Add' se directly us date ka task schedule karein."],
    ["AI (AI Assistant)", "Normal Hinglish/English likhein ya 'Speak' mic se bolein (e.g. 'Kal urgent DSA exam notes finish karna hai #study'). 'Parse with AI' aur 'Generate Today's Plan' use karein."],
    ["Archive / Trash", "Top-left menu se purane tasks archive karein, ya delete hue tasks Trash se recover / permanently delete / Empty Trash karein."],
    ["Settings", "Light/Dark/System theme, Display Name, Daily Goal, AI Language (Hinglish/English/Hindi), Custom Categories + Colors, Browser Reminders, CSV/PDF export & Supabase Auth."],
  ],
  s3Title: "Tech Stack & Languages Used",
  s3Head: ["Part", "Technology / Language", "Simple Explanation"],
  s3Rows: [
    ["Core Language", "TypeScript (.ts, .tsx)", "JavaScript ka type-safe version jo bugs pehle hi pakadta hai"],
    ["Framework", "Next.js (App Router) + React", "Fast UI components, routing aur server API handlers"],
    ["Styling", "Tailwind CSS + HTML/CSS", "Responsive SaaS design, Dark/Light CSS theme tokens"],
    ["Animations", "Framer Motion", "Smooth modals, mobile drawer, toasts & view transitions"],
    ["Charts", "Recharts", "Interactive Weekly Productivity bar & Priority donut charts"],
    ["Icons", "Lucide React", "Clean, modern vector icons"],
    ["Drag & Drop", "@dnd-kit", "Mouse + Android touch sortable list & Kanban board"],
    ["Validation", "Zod", "Strict form aur backend request validation"],
    ["Dates & PDF", "date-fns + jsPDF", "Overdue/recurring date math aur real PDF export"],
    ["Voice Input", "Web Speech API", "Browser mic se bol kar task banana (en-IN / hi-IN)"],
    ["Database (Ready)", "Supabase PostgreSQL (SQL)", "Auth, tables, Row Level Security & Realtime sync"],
    ["AI Engine", "Gemini API + Smart Local AI", "Server-side Gemini + offline Hinglish/English NLP"],
    ["Offline PWA", "Manifest + Service Worker", "Android Chrome Home screen install + offline cache"],
    ["Hosting", "GitHub Pages / Vercel", "Free HTTPS live deployment & Git version control"],
  ],
  s4Title: "Project Structure & Architecture",
  s4Bullets: [
    ["src/components/TaskFlowApp.tsx", "Main shell - desktop sidebar, mobile header, thumb-friendly bottom nav bar & keyboard shortcuts (N, /, 1-5, T, ?)."],
    ["src/components/views/", "Alag-alag clean screens: DashboardView, TasksView, KanbanView, CalendarView, AiAssistantView, CollectionView, SettingsView."],
    ["src/components/TaskModal.tsx", "Full Create/Edit form with Zod validation, voice input, subtasks checklist & AI Breakdown button."],
    ["src/contexts/TaskFlowProvider.tsx", "Central state brain - localStorage offline mode aur Supabase PostgreSQL + Realtime sync dono handle karta hai."],
    ["src/lib/gemini.ts & api/ai/*", "Server-only Gemini REST helper (x-goog-api-key header) taaki API key frontend mein kabhi leak na ho."],
    ["src/lib/ai-fallback.ts", "Offline Hinglish/English Smart Local AI parser, subtask breakdown & daily planner."],
    ["src/lib/export.ts", "Real client-side CSV aur jsPDF table report generator."],
    ["supabase/schema.sql", "Production PostgreSQL schema: profiles, categories, tasks, subtasks, auto-triggers, indexes, Realtime & RLS policies."],
    ["public/manifest.json & sw.js", "Installable Android PWA manifest, custom app icons (180/192/512) aur offline service worker."],
  ],
  s5Title: "Database Schema (Supabase PostgreSQL)",
  s5Head: ["Table", "Main Columns", "Purpose / Security"],
  s5Rows: [
    ["profiles", "id, email, full_name, theme, daily_goal, ai_language", "Auto-created on signup via trigger. RLS: auth.uid() = id."],
    ["categories", "id, user_id, name, color, created_at", "Default Personal/Work/Study/Health + custom categories."],
    ["tasks", "id, user_id, category_id, title, status, priority, tags[], due_date, reminder_at, recurrence, is_archived, is_trashed", "Core tasks with indexes & Realtime enabled."],
    ["subtasks", "id, task_id, user_id, title, is_completed, position", "Cascade delete with parent task. Strict user RLS."],
  ],
  s6Title: "Kisi Ko Kaise Samjhayein (30-Second Intro Pitch)",
  pitch:
    '"Maine TaskFlow AI banaya hai - ek modern, mobile-first AI-powered Task Management SaaS web app. Ismein users tasks manage karne ke saath Kanban board, Calendar, analytics charts, voice task creation, CSV/PDF export aur AI daily planning use kar sakte hain. Yeh Next.js, React, TypeScript, Tailwind CSS, Framer Motion aur Recharts se bana hai. Backend mein Supabase PostgreSQL schema (with Row Level Security) aur server-side Gemini API integrate kiya hai - saath hi PWA + offline Smart Local AI fallback bhi diya hai taaki app bina internet ke chale. Code GitHub par hai aur live app GitHub Pages par free host kiya gaya hai."',
  s7Title: "Common Viva / Interview Questions & Answers",
  qas: [
    ["Q1. API key ko secure kaise rakha hai?", "Gemini API calls sirf Next.js server Route Handlers (/api/ai/*) se jaati hain x-goog-api-key header ke sath. Browser/frontend mein koi secret key kabhi expose nahi hoti."],
    ["Q2. Ek user dusre ka data na dekhe iska kya solution hai?", "Supabase PostgreSQL mein Row Level Security (RLS) policies lagayi hain (auth.uid() = user_id), jisse database level par hi strict user privacy guaranteed rehti hai."],
    ["Q3. Bina internet ya bina API key ke app kaise chalta hai?", "Dual-mode design: PWA Service Worker + localStorage offline data save rakhte hain, aur ai-fallback.ts local NLP engine Hinglish/English tasks parse aur break down karta hai."],
    ["Q4. Android mobile ke liye kya optimizations kiye hain?", "360px+ responsive layout, thumb-friendly bottom nav bar, touch drag-and-drop + quick Kanban move arrows, Web Speech voice input (en-IN / hi-IN), aur installable PWA."],
    ["Q5. Keyboard shortcuts kaun-se supported hain?", "N (New task), / (Search focus), 1-5 (Switch tabs), T (Toggle Light/Dark theme), ? (Shortcuts help), aur Esc (Close modal)."],
    ["Q6. Is project ka budget kitna hai?", "Total budget Rs. 0 (100% free-tier stack): Next.js, GitHub Pages hosting, Supabase Free Tier, aur Google AI Studio Gemini Free Tier."],
  ],
  s8Title: "Optional Future Cloud Upgrade (Free Tier)",
  s8Bullets: [
    ["1. Supabase Free DB", "supabase.com par free project banakar supabase/schema.sql run karein -> NEXT_PUBLIC_SUPABASE_URL aur NEXT_PUBLIC_SUPABASE_ANON_KEY copy karein."],
    ["2. Gemini Free API", "aistudio.google.com/apikey se free GEMINI_API_KEY generate karein (server-side only)."],
    ["3. Vercel Free Deploy", "GitHub repo omair123-lang/taskflow-ai-web ko vercel.com par import karke 3 env variables add karein aur Redeploy dabaein."],
  ],
};

// Build both editions in a single bilingual PDF: Pages 1-3 English, Pages 4-6 Hinglish
buildEdition("en", ENGLISH, false);
buildEdition("hi", HINGLISH, true);

// Add footers to all 6 pages
const totalPages = doc.getNumberOfPages();
for (let i = 1; i <= totalPages; i++) {
  doc.setPage(i);
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.6);
  doc.line(margin, pageH - 36, pageW - margin, pageH - 36);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.2);
  doc.setTextColor(...MUTED);
  const label = i <= 3 ? "TaskFlow AI - English Edition (100% Free-Tier Stack)" : "TaskFlow AI - Hinglish Edition (100% Free-Tier Stack)";
  doc.text(label, margin, pageH - 21);
  doc.text(`Page ${i} of ${totalPages}`, pageW - margin, pageH - 21, { align: "right" });
}

doc.save(outFile);
console.log("Bilingual PDF generated:", outFile, "Pages:", totalPages, "Size:", fs.statSync(outFile).size, "bytes");
