import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./features/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-poppins)", "Poppins", "sans-serif"],
      },
      colors: {
        brand: {
          navy: "#17345f",
          blue: "#2e5ba8",
          gold: "#e8a020",
          bg: "#f5f7fb",
          panel: "#ffffff",
          line: "#dfe6f2",
          text: "#1f2937",
          muted: "#6b778a",
          green: "#207a59",
          amber: "#b77812",
          red: "#b94b4b"
        }
      },
      borderRadius: {
        panel: "1.25rem"
      }
    },
  },
  plugins: [],
};

export default config;
