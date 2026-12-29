"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface MotionCardProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  lift?: number;
  spotlight?: boolean;
}

/**
 * Reusable interactive card with smooth entrance, tactile hover lift,
 * and subtle pointer-following radial spotlight glow.
 */
export function MotionCard({
  children,
  className,
  delay = 0,
  lift = -3,
  spotlight = true,
}: MotionCardProps) {
  const [spot, setSpot] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!spotlight) return;
    const rect = e.currentTarget.getBoundingClientRect();
    setSpot({ x: e.clientX - rect.left, y: e.clientY - rect.top, active: true });
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: lift, transition: { type: "spring", stiffness: 420, damping: 26 } }}
      onPointerMove={handleMove}
      onPointerLeave={() => setSpot((s) => ({ ...s, active: false }))}
      className={cn(
        "group relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)]/92 backdrop-blur-[2px] transition-[border-color,box-shadow] duration-200 hover:border-[var(--accent)]/40 hover:shadow-lg hover:shadow-black/5 dark:hover:shadow-black/30",
        className
      )}
    >
      {spotlight && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: spot.active ? 1 : 0,
            background: `radial-gradient(240px circle at ${spot.x}px ${spot.y}px, color-mix(in srgb, var(--accent) 12%, transparent), transparent 72%)`,
          }}
        />
      )}
      <div className="relative z-10">{children}</div>
    </motion.div>
  );
}
