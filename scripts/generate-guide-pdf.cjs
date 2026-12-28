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
const DARK = [22, 24, 26];
const MUTED = [92, 98, 104];
const BG_SOFT = [243, 246, 245];
const BORDER = [222, 226, 224];

let y = 0;

function addFooter() {
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setDrawColor(...BORDER);
    doc.setLineWidth(0.6);
    doc.line(margin, pageH - 36, pageW - margin, pageH - 36);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text("TaskFlow AI - Project Guide & Viva Notes (100% Free-Tier Stack)", margin, pageH - 21);
    doc.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 21, { align: "right" });
  }
}

function ensureSpace(needed = 60) {
  if (y + needed > pageH - 52) {
    doc.addPage();
    y = 48;
  }
}

function sectionTitle(num, title) {
  ensureSpace(44);
  doc.setFillColor(...TEAL);
  doc.roundedRect(margin, y, 22, 18, 4, 4, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(String(num), margin + 11, y + 12.5, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(13.5);
  doc.setTextColor(...DARK);
  doc.text(title, margin + 30, y + 13.5);

  y += 24;
  doc.setDrawColor(...BORDER);
  doc.setLineWidth(0.8);
  doc.line(margin, y, pageW - margin, y);
  y += 14;
}

function paragraph(text, size = 10, color = DARK, lineH = 14.5) {
  doc.setFont("helvetica", "normal");
  doc.setFontSize(size);
  doc.setTextColor(...color);
  const lines = doc.splitTextToSize(text, contentW);
  ensureSpace(lines.length * lineH + 6);
  doc.text(lines, margin, y);
  y += lines.length * lineH + 6;
}

function bullet(label, text) {
  const full = label ? `${label}: ${text}` : text;
  doc.setFontSize(9.6);
  const lines = doc.splitTextToSize(full, contentW - 14);
  ensureSpace(lines.length * 13.5 + 4);
  doc.setFillColor(...TEAL);
  doc.circle(margin + 4, y - 3, 2, "F");
  doc.setFont("helvetica", label ? "bold" : "normal");
  doc.setTextColor(...DARK);
  if (label) {
    const labelStr = `${label}: `;
    doc.text(labelStr, margin + 12, y);
    const labelW = doc.getTextWidth(labelStr);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(...MUTED);
    const firstPart = doc.splitTextToSize(text, contentW - 14 - labelW);
    doc.text(firstPart[0] || "", margin + 12 + labelW, y);
    if (firstPart.length > 1) {
      const restText = firstPart.slice(1).join(" ");
      const restLines = doc.splitTextToSize(restText, contentW - 14);
      doc.text(restLines, margin + 12, y + 13.5);
      y += (restLines.length + 1) * 13.5 + 3;
      return;
    }
    y += 13.5 + 3;
  } else {
    doc.setTextColor(...MUTED);
    doc.text(lines, margin + 12, y);
    y += lines.length * 13.5 + 3;
  }
}

// ============================================================================
// PAGE 1 - COVER BANNER + OVERVIEW + HOW TO USE
// ============================================================================
doc.setFillColor(...TEAL);
doc.rect(0, 0, pageW, 138, "F");

doc.setFont("helvetica", "bold");
doc.setFontSize(26);
doc.setTextColor(255, 255, 255);
doc.text("TaskFlow AI", margin, 56);

doc.setFont("helvetica", "normal");
doc.setFontSize(12);
doc.setTextColor(218, 244, 240);
doc.text("Smart AI-Powered To-Do List & Task Management Web App (PWA)", margin, 78);

doc.setFontSize(9.5);
doc.setTextColor(235, 250, 248);
doc.text("Complete Project Guide, Architecture & Viva Notes  |  100% Free-Tier Stack (Rs. 0 Budget)", margin, 102);

// Info strip card
y = 156;
doc.setFillColor(...BG_SOFT);
doc.setDrawColor(...BORDER);
doc.roundedRect(margin, y, contentW, 56, 8, 8, "FD");
doc.setFont("helvetica", "bold");
doc.setFontSize(9);
doc.setTextColor(...TEAL);
doc.text("LIVE APP URL:", margin + 14, y + 20);
doc.text("GITHUB REPO:", margin + 14, y + 39);
doc.setFont("helvetica", "normal");
doc.setTextColor(...DARK);
doc.textWithLink("https://omair123-lang.github.io/taskflow-ai-web/", margin + 92, y + 20, {
  url: "https://omair123-lang.github.io/taskflow-ai-web/",
});
doc.textWithLink("https://github.com/omair123-lang/taskflow-ai-web", margin + 92, y + 39, {
  url: "https://github.com/omair123-lang/taskflow-ai-web",
});

y += 76;
sectionTitle(1, "Project Overview (Yeh Project Kya Hai?)");
paragraph(
  "TaskFlow AI ek modern, responsive, mobile-first AI-powered To-Do List aur Task Management Web Application (PWA) hai. Ise desktop aur Android mobile browser dono par smooth chalne ke liye design kiya gaya hai. User isse Chrome ke 'Add to Home screen' se asli mobile app ki tarah install kar sakta hai aur yeh offline bhi kaam karta hai."
);

bullet("Dual-Mode Storage", "Abhi GitHub Pages par browser localStorage mein data safe rehta hai. Supabase keys add karne par PostgreSQL cloud auth, RLS privacy, aur Realtime sync automatic active ho jata hai.");
bullet("Smart AI Layer", "Server-side Gemini API (free tier) ready hai, aur key na hone par built-in Smart Local AI (Hinglish/English NLP) offline kaam karta hai.");
bullet("Zero Paid Cost", "Koi paid API, credit card, ya paid hosting use nahi hua - poora project Rs. 0 free-tier stack par hai.");

y += 8;
sectionTitle(2, "App Ko Kaise Use Karein (Step-by-Step Guide)");
paragraph("Mobile screen ke niche 5 main tabs aur top-left menu button (Menu) diya gaya hai:", 9.5, MUTED);

autoTable(doc, {
  startY: y,
  margin: { left: margin, right: margin },
  head: [["Tab / Section", "Kya Milta Hai & Kaise Use Karein"]],
  body: [
    ["Home (Dashboard)", "Total, Completed, Pending, Overdue KPIs, Daily Goal bar, Weekly Productivity bar chart, Priority Donut chart aur Focus Queue. Blank hone par 'Load Sample Tasks' ya '+ New Task' tap karein."],
    ["Tasks (My Tasks)", "Create, Edit, Complete, Search, Sort & Filters (Priority, Status, Category, Tag, Due date). Sparkle button se AI subtasks breakdown, drag handle se reorder, aur CSV/PDF export."],
    ["Board (Kanban)", "3 columns: To Do, In Progress, Done. Card ko drag-and-drop karein ya mobile par card ke andar wale left/right arrow buttons se column switch karein."],
    ["Plan (Calendar)", "Interactive month calendar. Kisi bhi date par tap karke us din ke tasks dekhein aur '+ Add' se directly us date ka task schedule karein."],
    ["AI (AI Assistant)", "Normal Hinglish/English likhein ya 'Speak' mic se bolein (e.g. 'Kal urgent DSA exam notes finish karna hai #study'). 'Parse with AI' aur 'Generate Today's Plan' use karein."],
    ["Archive / Trash", "Top-left menu se purane tasks archive karein, ya delete hue tasks Trash se recover / permanently delete / Empty Trash karein."],
    ["Settings", "Light/Dark/System theme, Display Name, Daily Goal, AI Language (Hinglish/English/Hindi), Custom Categories + Colors, Browser Reminders, CSV/PDF export & Supabase Auth."],
  ],
  styles: { fontSize: 9, cellPadding: 6, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
  headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
  alternateRowStyles: { fillColor: BG_SOFT },
  columnStyles: { 0: { cellWidth: 112, fontStyle: "bold" } },
});
y = doc.lastAutoTable.finalY + 18;

// ============================================================================
// PAGE 2 - TECH STACK + ARCHITECTURE
// ============================================================================
doc.addPage();
y = 48;
sectionTitle(3, "Tech Stack & Languages Used");
autoTable(doc, {
  startY: y,
  margin: { left: margin, right: margin },
  head: [["Part", "Technology / Language", "Simple Explanation"]],
  body: [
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
  styles: { fontSize: 8.8, cellPadding: 5.5, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
  headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
  alternateRowStyles: { fillColor: BG_SOFT },
  columnStyles: { 0: { cellWidth: 92, fontStyle: "bold" }, 1: { cellWidth: 145 } },
});
y = doc.lastAutoTable.finalY + 18;

sectionTitle(4, "Project Structure & Architecture");
bullet("src/components/TaskFlowApp.tsx", "Main shell - desktop sidebar, mobile header, thumb-friendly bottom nav bar & keyboard shortcuts (N, /, 1-5, T, ?).");
bullet("src/components/views/", "Alag-alag clean screens: DashboardView, TasksView, KanbanView, CalendarView, AiAssistantView, CollectionView, SettingsView.");
bullet("src/components/TaskModal.tsx", "Full Create/Edit form with Zod validation, voice input, subtasks checklist & AI Breakdown button.");
bullet("src/contexts/TaskFlowProvider.tsx", "Central state brain - localStorage offline mode aur Supabase PostgreSQL + Realtime sync dono handle karta hai.");
bullet("src/lib/gemini.ts & api/ai/*", "Server-only Gemini REST helper (x-goog-api-key header) taaki API key frontend mein kabhi leak na ho.");
bullet("src/lib/ai-fallback.ts", "Offline Hinglish/English Smart Local AI parser, subtask breakdown & daily planner.");
bullet("src/lib/export.ts", "Real client-side CSV aur jsPDF table report generator.");
bullet("supabase/schema.sql", "Production PostgreSQL schema: profiles, categories, tasks, subtasks, auto-triggers, indexes, Realtime & RLS policies.");
bullet("public/manifest.json & sw.js", "Installable Android PWA manifest, custom app icons (180/192/512) aur offline service worker.");

// ============================================================================
// PAGE 3 — DATABASE + 30-SEC PITCH + VIVA Q&A + OPTIONAL CLOUD UPGRADE
// ============================================================================
doc.addPage();
y = 48;
sectionTitle(5, "Database Schema (Supabase PostgreSQL)");
autoTable(doc, {
  startY: y,
  margin: { left: margin, right: margin },
  head: [["Table", "Main Columns", "Purpose / Security"]],
  body: [
    ["profiles", "id, email, full_name, theme, daily_goal, ai_language", "Auto-created on signup via trigger. RLS: auth.uid() = id."],
    ["categories", "id, user_id, name, color, created_at", "Default Personal/Work/Study/Health + custom categories."],
    ["tasks", "id, user_id, category_id, title, status, priority, tags[], due_date, reminder_at, recurrence, is_archived, is_trashed", "Core tasks with indexes & Realtime enabled."],
    ["subtasks", "id, task_id, user_id, title, is_completed, position", "Cascade delete with parent task. Strict user RLS."],
  ],
  styles: { fontSize: 8.8, cellPadding: 5.5, textColor: DARK, lineColor: BORDER, lineWidth: 0.4 },
  headStyles: { fillColor: TEAL, textColor: 255, fontStyle: "bold" },
  alternateRowStyles: { fillColor: BG_SOFT },
  columnStyles: { 0: { cellWidth: 76, fontStyle: "bold" }, 1: { cellWidth: 220 } },
});
y = doc.lastAutoTable.finalY + 18;

sectionTitle(6, "Kisi Ko Kaise Samjhayein (30-Second Intro Pitch)");
doc.setFont("helvetica", "italic");
doc.setFontSize(9.8);
const pitch = doc.splitTextToSize(
  '"Maine TaskFlow AI banaya hai - ek modern, mobile-first AI-powered Task Management SaaS web app. Ismein users tasks manage karne ke saath Kanban board, Calendar, analytics charts, voice task creation, CSV/PDF export aur AI daily planning use kar sakte hain. Yeh Next.js, React, TypeScript, Tailwind CSS, Framer Motion aur Recharts se bana hai. Backend mein Supabase PostgreSQL schema (with Row Level Security) aur server-side Gemini API integrate kiya hai - saath hi PWA + offline Smart Local AI fallback bhi diya hai taaki app bina internet ke chale. Code GitHub par hai aur live app GitHub Pages par free host kiya gaya hai."',
  contentW - 28
);
const pitchBoxH = pitch.length * 12.5 + 20;
ensureSpace(pitchBoxH + 10);
doc.setFillColor(...BG_SOFT);
doc.setDrawColor(...TEAL);
doc.setLineWidth(1.2);
doc.roundedRect(margin, y, contentW, pitchBoxH, 8, 8, "FD");
doc.setTextColor(...DARK);
doc.text(pitch, margin + 14, y + 17);
y += pitchBoxH + 12;

sectionTitle(7, "Common Viva / Interview Questions & Answers");
const qas = [
  ["Q1. API key ko secure kaise rakha hai?", "Gemini API calls sirf Next.js server Route Handlers (/api/ai/*) se jaati hain x-goog-api-key header ke sath. Browser/frontend mein koi secret key kabhi expose nahi hoti."],
  ["Q2. Ek user dusre ka data na dekhe iska kya solution hai?", "Supabase PostgreSQL mein Row Level Security (RLS) policies lagayi hain (auth.uid() = user_id), jisse database level par hi strict user privacy guaranteed rehti hai."],
  ["Q3. Bina internet ya bina API key ke app kaise chalta hai?", "Dual-mode design: PWA Service Worker + localStorage offline data save rakhte hain, aur ai-fallback.ts local NLP engine Hinglish/English tasks parse aur break down karta hai."],
  ["Q4. Android mobile ke liye kya optimizations kiye hain?", "360px+ responsive layout, thumb-friendly bottom nav bar, touch drag-and-drop + quick Kanban move arrows, Web Speech voice input (en-IN / hi-IN), aur installable PWA."],
  ["Q5. Keyboard shortcuts kaun-se supported hain?", "N (New task), / (Search focus), 1-5 (Switch tabs), T (Toggle Light/Dark theme), ? (Shortcuts help), aur Esc (Close modal)."],
  ["Q6. Is project ka budget kitna hai?", "Total budget Rs. 0 (100% free-tier stack): Next.js, GitHub Pages hosting, Supabase Free Tier, aur Google AI Studio Gemini Free Tier."],
];
qas.forEach(([q, a]) => {
  ensureSpace(36);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...TEAL);
  doc.text(q, margin, y);
  y += 11.5;
  paragraph(a, 9, DARK, 12);
});

sectionTitle(8, "Optional Future Cloud Upgrade (Free Tier)");
bullet("1. Supabase Free DB", "supabase.com par free project banakar supabase/schema.sql run karein -> NEXT_PUBLIC_SUPABASE_URL aur NEXT_PUBLIC_SUPABASE_ANON_KEY copy karein.");
bullet("2. Gemini Free API", "aistudio.google.com/apikey se free GEMINI_API_KEY generate karein (server-side only).");
bullet("3. Vercel Free Deploy", "GitHub repo omair123-lang/taskflow-ai-web ko vercel.com par import karke 3 env variables add karein aur Redeploy dabaein.");

addFooter();

doc.save(outFile);
console.log("PDF generated:", outFile, "Size:", fs.statSync(outFile).size, "bytes");
