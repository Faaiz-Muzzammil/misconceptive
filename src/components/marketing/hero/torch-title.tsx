"use client";

import { useRef, type PointerEvent } from "react";

/**
 * The hero headline. Moving a mouse over it shines a detective's torch: a flat
 * lilac circle that follows the pointer and turns the letters inside it black.
 * Touch screens and reduced motion see the plain headline. The lit copy is
 * decoration and hidden from assistive technology.
 */
export function TorchTitle({ id, title }: { id: string; title: string }) {
  const torch = useRef<HTMLSpanElement>(null);

  function aim(e: PointerEvent<HTMLHeadingElement>) {
    const el = torch.current;
    if (!el || e.pointerType !== "mouse") return;
    const box = el.getBoundingClientRect();
    el.style.setProperty("--torch-x", `${e.clientX - box.left}px`);
    el.style.setProperty("--torch-y", `${e.clientY - box.top}px`);
    el.style.setProperty("--torch-r", "0.85em");
  }

  return (
    <h1
      id={id}
      data-cursor-ping="off"
      onPointerMove={aim}
      onPointerLeave={() => torch.current?.style.setProperty("--torch-r", "0px")}
      className="enter relative max-w-5xl cursor-default text-display"
    >
      {title}
      <span ref={torch} aria-hidden="true" className="torch">
        {title}
      </span>
    </h1>
  );
}
