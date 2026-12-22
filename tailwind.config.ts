import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Editorial Light Palette (Company Profile)
        stonebg: "#F5F4F0",
        paper: "#FFFFFF",
        ink: {
          DEFAULT: "#121211",
          secondary: "#5C5B57",
          muted: "#8C8A84",
        },
        hairline: "#E4E2DC",

        // Precision Neutral Carbon Dark Palette (Admin & POS — zero brown, zero yellow)
        canvas: "#0B0C0E",
        surface: {
          DEFAULT: "#111316",
          elevated: "#171A1F",
          hover: "#1D2026",
        },
        line: {
          DEFAULT: "#22252B",
          strong: "#313640",
        },
        fg: {
          DEFAULT: "#F3F4F6",
          secondary: "#9CA3AF",
          muted: "#6B7280",
        },
        // Restrained botanical accent for editorial highlights
        pine: {
          DEFAULT: "#1C362E",
          light: "#2A4F44",
        },
      },
      fontFamily: {
        serif: ["var(--font-instrument-serif)", "Georgia", "serif"],
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
