export const SOURCE_LABELS = {
  MANUAL: "Manuel",
  STUB_AI: "AI Stub",
  STUB_INGEST: "Mail Stub",
  DOCX: "DOCX",
  UI: "UI",
} as const;

export const STATUS_COLOR_TO_BADGE_TONE = {
  green: "green",
  amber: "amber",
  blue: "blue",
  red: "red",
  gray: "gray",
} as const;

export const STATUS_COLOR_OPTIONS = ["green", "amber", "blue", "red", "gray"] as const;

export type StatusColorOption = (typeof STATUS_COLOR_OPTIONS)[number];

export const DOCX_PALETTE = {
  navy: "1B3A6B",
  navyLight: "2E5BA8",
  gold: "E8A020",
  lightBg: "EEF3FB",
  white: "FFFFFF",
  altRow: "F5F8FF",
  grayText: "5A6070",
  green: "1F9D66",
  amber: "C78214",
  blue: "2E5BA8",
  red: "C84B4B",
  gray: "8A94A6",
} as const;
