"use client";

import { cn } from "@/lib/utils";

const moods = [
  { id: "light", label: "Light" },
  { id: "dark", label: "Dark" },
];

const choose = (id: string) => {
  document.documentElement.dataset.theme = id;
  try {
    localStorage.setItem("mood", id);
  } catch {}
};

export function ThemeSwitch({ className = "" }: { className?: string }) {
  return (
    <div role="group" aria-label="Colour theme" className={cn("inline-flex border p-1", className)}>
      {moods.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => choose(m.id)}
          className={`min-h-9 cursor-pointer px-3.5 text-sm transition-colors ${
            m.id === "light"
              ? "[[data-theme=light]_&]:bg-foreground [[data-theme=light]_&]:text-background"
              : "[[data-theme=dark]_&]:bg-foreground [[data-theme=dark]_&]:text-background"
          }`}
        >
          {m.label}
        </button>
      ))}
    </div>
  );
}
