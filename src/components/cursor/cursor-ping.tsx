"use client";

import { useEffect, useRef } from "react";

const PRESSABLE = 'a[href], button, summary, select, label, [role="button"], input[type="radio"], input[type="checkbox"], .cursor-pointer';
const BLOCKED = ':disabled, [aria-disabled="true"], .cursor-not-allowed';
/** Places the ring stays out of: text fields, blocked controls, and the hero torch, which has its own circle. */
const QUIET = `input, textarea, ${BLOCKED}, [data-cursor-ping="off"]`;

function isQuiet(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return true;
  if (target.closest(PRESSABLE) && !target.closest(BLOCKED)) return false;
  return target.closest(QUIET) !== null;
}

/**
 * The ring that opens on a click. The pointers themselves are plain CSS
 * (src/app/cursor.css), and nothing follows the mouse as it moves. Decorative,
 * mouse only, and off under reduced motion. It writes to the DOM directly, so
 * a click never renders React.
 */
export function CursorPing() {
  const pingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const ping = pingRef.current;
    if (!ping) return;

    const onDown = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || isQuiet(e.target)) return;
      ping.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0)`;
      delete ping.dataset.on;
      void ping.offsetWidth; // Restart the animation on quick clicks.
      ping.dataset.on = "";
    };

    window.addEventListener("pointerdown", onDown, { passive: true });
    return () => window.removeEventListener("pointerdown", onDown);
  }, []);

  return <div ref={pingRef} className="cursor-ping" aria-hidden="true" />;
}
