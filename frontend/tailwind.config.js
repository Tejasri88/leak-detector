/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ["class"],
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background: "#070B14",
        surface: "#0D1322",
        "surface-elevated": "#121A2F",
        border: "#1E293B",
        accent: "#3B82F6",
        "accent-glow": "#60A5FA",
        critical: "#EF4444",
        high: "#F97316",
        medium: "#EAB308",
        resolved: "#10B981",
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "Fira Code", "monospace"],
      },
    },
  },
  plugins: [],
};
