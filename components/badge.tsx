import React from "react";

type BadgeTone = "blue" | "green" | "amber" | "red" | "gray";

const toneClass: Record<BadgeTone, string> = {
  blue: "bg-[#eaf1ff] text-brand-navy",
  green: "bg-[#eaf8f2] text-brand-green",
  amber: "bg-[#fff5df] text-brand-amber",
  red: "bg-[#fff0f0] text-brand-red",
  gray: "bg-[#f1f4f8] text-brand-muted",
};

export function Badge({ children, tone = "blue" }: { children: React.ReactNode; tone?: BadgeTone }) {
  return (
    <span className={`inline-flex w-fit items-center rounded-full px-2.5 py-1 text-xs font-extrabold ${toneClass[tone]}`}>
      {children}
    </span>
  );
}
