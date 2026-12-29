"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

interface SplitTextProps {
  text: string;
  className?: string;
  as?: "h1" | "h2" | "p" | "span";
  mode?: "chars" | "words";
  delay?: number;
  stagger?: number;
  hoverWave?: boolean;
}

/**
 * Reusable accessible split-text reveal using Framer Motion.
 * Keeps full readable text in aria-label while animating words or characters.
 */
export function SplitText({
  text,
  className,
  as = "h1",
  mode = "chars",
  delay = 0,
  stagger,
  hoverWave = true,
}: SplitTextProps) {
  const prefersReduced = useReducedMotion();
  const Tag = as;

  if (prefersReduced) {
    return <Tag className={className}>{text}</Tag>;
  }

  const parts = mode === "words" ? text.split(" ") : Array.from(text);
  const step = stagger ?? (mode === "words" ? 0.055 : 0.024);

  return (
    <Tag
      className={cn("inline-flex flex-wrap items-baseline", className)}
      aria-label={text}
      style={{ perspective: "600px" }}
    >
      {parts.map((part, idx) => {
        const isSpace = part === " ";
        return (
          <motion.span
            key={`${part}-${idx}`}
            aria-hidden="true"
            initial={{ opacity: 0, y: 14, rotateX: -24 }}
            animate={{ opacity: 1, y: 0, rotateX: 0 }}
            transition={{
              delay: delay + idx * step,
              type: "spring",
              stiffness: 340,
              damping: 26,
            }}
            whileHover={
              hoverWave && !isSpace
                ? {
                    y: -3,
                    color: "var(--accent)",
                    transition: { type: "spring", stiffness: 520, damping: 18 },
                  }
                : undefined
            }
            className={cn(
              "inline-block origin-bottom transition-colors will-change-transform",
              mode === "words" && idx < parts.length - 1 ? "mr-[0.26em]" : ""
            )}
          >
            {isSpace ? "\u00A0" : part}
          </motion.span>
        );
      })}
    </Tag>
  );
}
