import React from "react";
import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "secondary" | "gold" | "danger";

const variantClass: Record<ButtonVariant, string> = {
  primary: "bg-brand-navy text-white border-brand-navy",
  secondary: "bg-white text-brand-navy border-brand-line",
  gold: "bg-brand-gold text-[#322405] border-brand-gold",
  danger: "bg-[#fff0f0] text-brand-red border-[#f2caca]",
};

export function Button({
  className = "",
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl border px-4 py-2.5 text-sm font-extrabold transition hover:opacity-90 ${variantClass[variant]} ${className}`}
      {...props}
    />
  );
}
