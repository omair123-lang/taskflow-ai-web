"use client";

import React, { useEffect, useRef } from "react";
import { motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";

interface InteractiveBackgroundProps {
  theme: "light" | "dark";
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alpha: number;
}

/**
 * Ambient interactive background combining:
 * 1) Pointer/touch-reactive soft radial spotlight (Framer Motion spring)
 * 2) Subtle drifting teal depth orbs
 * 3) Lightweight connected canvas particles reacting gently to cursor/touch
 * Strictly non-blocking (pointer-events-none) and honors prefers-reduced-motion.
 */
export function InteractiveBackground({ theme }: InteractiveBackgroundProps) {
  const prefersReduced = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: -999,
    y: -999,
    active: false,
  });

  const rawX = useMotionValue(360);
  const rawY = useMotionValue(220);
  const spotX = useSpring(rawX, { stiffness: 120, damping: 24, mass: 0.5 });
  const spotY = useSpring(rawY, { stiffness: 120, damping: 24, mass: 0.5 });

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      rawX.set(e.clientX);
      rawY.set(e.clientY);
      pointerRef.current = { x: e.clientX, y: e.clientY, active: true };
    };
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (!t) return;
      rawX.set(t.clientX);
      rawY.set(t.clientY);
      pointerRef.current = { x: t.clientX, y: t.clientY, active: true };
    };
    const onLeave = () => {
      pointerRef.current.active = false;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("pointerleave", onLeave);
    return () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("pointerleave", onLeave);
    };
  }, [rawX, rawY]);

  useEffect(() => {
    if (prefersReduced) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = (canvas.width = window.innerWidth);
    let height = (canvas.height = window.innerHeight);

    const count = Math.min(34, Math.max(16, Math.floor((width * height) / 42000)));
    const particles: Particle[] = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.35,
      vy: (Math.random() - 0.5) * 0.35,
      radius: Math.random() * 1.8 + 1.1,
      alpha: Math.random() * 0.35 + 0.16,
    }));

    const onResize = () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    };
    window.addEventListener("resize", onResize);

    const rgb = theme === "dark" ? "45, 212, 191" : "15, 118, 110";
    const linkMaxDist = 130;
    const repelDist = 145;

    const frame = () => {
      ctx.clearRect(0, 0, width, height);
      const p = pointerRef.current;

      for (let i = 0; i < particles.length; i++) {
        const pt = particles[i];

        if (p.active) {
          const dx = pt.x - p.x;
          const dy = pt.y - p.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 0.1 && dist < repelDist) {
            const force = ((repelDist - dist) / repelDist) * 0.14;
            pt.vx += (dx / dist) * force;
            pt.vy += (dy / dist) * force;
          }
        }

        // Gentle velocity damping & bounds wrap
        pt.vx *= 0.99;
        pt.vy *= 0.99;
        if (Math.hypot(pt.vx, pt.vy) < 0.12) {
          pt.vx += (Math.random() - 0.5) * 0.04;
          pt.vy += (Math.random() - 0.5) * 0.04;
        }

        pt.x += pt.vx;
        pt.y += pt.vy;
        if (pt.x < -10) pt.x = width + 10;
        if (pt.x > width + 10) pt.x = -10;
        if (pt.y < -10) pt.y = height + 10;
        if (pt.y > height + 10) pt.y = -10;

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${rgb}, ${theme === "dark" ? pt.alpha : pt.alpha * 0.7})`;
        ctx.fill();

        // Draw subtle connecting lines between nearby particles
        for (let j = i + 1; j < particles.length; j++) {
          const other = particles[j];
          const dx = pt.x - other.x;
          const dy = pt.y - other.y;
          const d = Math.hypot(dx, dy);
          if (d < linkMaxDist) {
            const op = (1 - d / linkMaxDist) * (theme === "dark" ? 0.16 : 0.1);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(other.x, other.y);
            ctx.strokeStyle = `rgba(${rgb}, ${op})`;
            ctx.lineWidth = 0.8;
            ctx.stroke();
          }
        }

        // Soft tether to active pointer/touch
        if (p.active) {
          const pd = Math.hypot(pt.x - p.x, pt.y - p.y);
          if (pd < linkMaxDist + 20) {
            const op = (1 - pd / (linkMaxDist + 20)) * (theme === "dark" ? 0.24 : 0.14);
            ctx.beginPath();
            ctx.moveTo(pt.x, pt.y);
            ctx.lineTo(p.x, p.y);
            ctx.strokeStyle = `rgba(${rgb}, ${op})`;
            ctx.lineWidth = 0.9;
            ctx.stroke();
          }
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResize);
    };
  }, [theme, prefersReduced]);

  const orbColor = theme === "dark" ? "rgba(20, 184, 166, 0.12)" : "rgba(15, 118, 110, 0.08)";
  const orbSecondary = theme === "dark" ? "rgba(5, 150, 105, 0.09)" : "rgba(2, 132, 199, 0.055)";
  const spotColor = theme === "dark" ? "rgba(45, 212, 191, 0.11)" : "rgba(15, 118, 110, 0.075)";

  return (
    <div
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Floating ambient depth orbs */}
      {!prefersReduced && (
        <>
          <motion.div
            animate={{
              x: [0, 36, -18, 0],
              y: [0, -28, 22, 0],
              scale: [1, 1.08, 0.96, 1],
            }}
            transition={{ duration: 22, repeat: Infinity, ease: "easeInOut" }}
            style={{ background: `radial-gradient(circle, ${orbColor} 0%, transparent 70%)` }}
            className="absolute -top-24 -right-20 h-[420px] w-[420px] rounded-full blur-3xl"
          />
          <motion.div
            animate={{
              x: [0, -32, 20, 0],
              y: [0, 26, -18, 0],
              scale: [1, 0.94, 1.07, 1],
            }}
            transition={{ duration: 26, repeat: Infinity, ease: "easeInOut" }}
            style={{ background: `radial-gradient(circle, ${orbSecondary} 0%, transparent 70%)` }}
            className="absolute -bottom-28 -left-24 h-[460px] w-[460px] rounded-full blur-3xl"
          />
        </>
      )}

      {/* Pointer / touch spring spotlight */}
      {!prefersReduced && (
        <motion.div
          style={{
            x: spotX,
            y: spotY,
            translateX: "-50%",
            translateY: "-50%",
            background: `radial-gradient(circle, ${spotColor} 0%, transparent 65%)`,
          }}
          className="absolute top-0 left-0 h-[360px] w-[360px] rounded-full blur-2xl"
        />
      )}

      {/* Interactive particle constellation canvas */}
      {!prefersReduced && <canvas ref={canvasRef} className="absolute inset-0 h-full w-full" />}
    </div>
  );
}
