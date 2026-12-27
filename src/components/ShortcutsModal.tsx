"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Keyboard, X } from "lucide-react";

const SHORTCUTS = [
  ["N", "Create a new task"],
  ["/", "Focus task search"],
  ["1", "Go to Dashboard"],
  ["2", "Go to My Tasks"],
  ["3", "Go to Kanban Board"],
  ["4", "Go to Calendar"],
  ["5", "Go to AI Assistant"],
  ["T", "Toggle Light / Dark theme"],
  ["?", "Open keyboard shortcuts"],
  ["Esc", "Close active modal"],
];

export function ShortcutsModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label="Keyboard shortcuts"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--surface)] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[var(--border)] px-5 py-4">
              <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text)]">
                <Keyboard className="h-4 w-4 text-[var(--accent)]" />
                Keyboard Shortcuts
              </div>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg p-1 text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                aria-label="Close shortcuts"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="divide-y divide-[var(--border)] px-5 py-2">
              {SHORTCUTS.map(([key, label]) => (
                <div key={key} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="text-[var(--text-muted)]">{label}</span>
                  <kbd className="rounded-md border border-[var(--border-strong)] bg-[var(--surface-muted)] px-2 py-0.5 font-mono text-xs font-semibold text-[var(--text)]">
                    {key}
                  </kbd>
                </div>
              ))}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
