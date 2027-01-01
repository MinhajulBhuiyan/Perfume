"use client";

import { cn } from "@/lib/utils";

const moods = [
  { id: "nocturne", label: "Nocturne" },
  { id: "gallery", label: "Gallery" },
];

const choose = (id: string) => {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem("mood", id);
  } catch {}
};

export function ThemeSwitch({ className = "" }: { className?: string }) {
  return (
    <div role="group" aria-label="Design mood" className={cn("inline-flex rounded-full border p-1", className)}>
      {moods.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => choose(m.id)}
          className={`min-h-9 cursor-pointer rounded-full px-3.5 text-xs tracking-wide transition-colors ${
            m.id === "nocturne"
              ? "[[data-theme=nocturne]_&]:bg-foreground [[data-theme=nocturne]_&]:text-background"
              : "[[data-theme=gallery]_&]:bg-foreground [[data-theme=gallery]_&]:text-background"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
