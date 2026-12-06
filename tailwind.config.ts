import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        ink: {
          950: "#070709",
          900: "#0b0b0e",
          850: "#0f0f12",
          800: "#141418",
          700: "#1b1b21",
        },
        paper: "#f4f3ef",
        spotify: "rgb(var(--theme-accent-rgb) / <alpha-value>)",
        lower: "#ff2d4a",
        yandex: "#ffb800",
        movies: "#0085ff",
        series: "#8f00ff",
        youtube: "#ff0033",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0" },
          to: { opacity: "1" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "translateY(12px) scale(0.98)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        "card-in": {
          from: { opacity: "0", transform: "translateY(18px) scale(0.985)" },
          to: { opacity: "1", transform: "translateY(0) scale(1)" },
        },
        flash: {
          "0%": { opacity: "0" },
          "12%": { opacity: "0.55" },
          "100%": { opacity: "0" },
        },
        "vs-pulse": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(255,255,255,0.12)", opacity: "0.9" },
          "50%": { boxShadow: "0 0 0 8px rgba(255,255,255,0)", opacity: "1" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-6px)" },
        },
        "status-pulse": {
          "0%, 100%": { boxShadow: "0 0 0 0 rgba(29, 247, 110, 0.55)", opacity: "1" },
          "50%": { boxShadow: "0 0 0 5px rgba(29, 247, 110, 0)", opacity: "0.75" },
        },
      },
      animation: {
        "fade-in": "fade-in 220ms ease-out both",
        "scale-in": "scale-in 280ms cubic-bezier(0.16, 1, 0.3, 1) both",
        "card-in": "card-in 520ms cubic-bezier(0.16, 1, 0.3, 1) both",
        flash: "flash 900ms ease-out both",
        "vs-pulse": "vs-pulse 2.8s ease-in-out infinite",
        shimmer: "shimmer 1.6s infinite",
        "float-slow": "float-slow 6s ease-in-out infinite",
        "status-pulse": "status-pulse 2.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
