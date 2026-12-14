'use client';

import { useEffect, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';

// Hover text scramble (style of motion.dev "Scramble text: Hover", which is Motion+ and not available here, so it is
// written by hand). On hover the letters turn into random symbols and settle from left to right. Off under reduced motion.
const GLYPHS = '!<>-_\\/[]{}=+*^?#';
const STEP_MS = 40;
const FRAMES_PER_CHAR = 2;

// Deterministic symbols per position and frame, so rendering does not depend on Math.random.
function scramble(text: string, frame: number): string {
  const resolved = Math.floor(frame / FRAMES_PER_CHAR);
  return Array.from(text)
    .map((ch, i) => (ch === ' ' || i < resolved ? ch : GLYPHS[(i * 7 + frame * 13) % GLYPHS.length]))
    .join('');
}

export function ScrambleText({ text, className }: Readonly<{ text: string; className?: string }>) {
  const reduce = useReducedMotion();
  const [frame, setFrame] = useState<number | null>(null);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) {
        window.clearInterval(timer.current);
      }
    };
  }, []);

  function start() {
    if (reduce) {
      return;
    }
    if (timer.current !== null) {
      window.clearInterval(timer.current);
    }
    const total = Array.from(text).length * FRAMES_PER_CHAR;
    let current = 0;
    setFrame(0);
    timer.current = window.setInterval(() => {
      current += 1;
      if (current >= total) {
        if (timer.current !== null) {
          window.clearInterval(timer.current);
        }
        timer.current = null;
        setFrame(null);
        return;
      }
      setFrame(current);
    }, STEP_MS);
  }

  return (
    <span className={className} onMouseEnter={start} aria-label={text}>
      {frame === null ? text : scramble(text, frame)}
    </span>
  );
}
