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
        ink: {
          950: "#05070f",
          900: "#080b16",
          850: "#0b0f1d",
          800: "#101629",
          700: "#182138",
          600: "#243050",
        },
        electric: {
          50: "#eef6ff",
          100: "#d9ecff",
          200: "#b9dcff",
          300: "#85c4ff",
          400: "#4aa7ff",
          500: "#2189ff",
          600: "#0b6bf5",
          700: "#0c55dc",
          800: "#1046b2",
          900: "#113d8c",
        },
        ember: {
          300: "#ff8b97",
          400: "#ff6675",
          500: "#ff4458",
          600: "#e92f45",
          700: "#c42236",
        },
        mist: {
          100: "#f4f7ff",
          200: "#dbe4f7",
          300: "#b6c2dc",
          400: "#8b98b5",
          500: "#67738f",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      boxShadow: {
        glass: "0 24px 80px -32px rgba(2, 8, 23, 0.9)",
        "blue-glow": "0 0 40px -8px rgba(33, 137, 255, 0.55)",
        "red-glow": "0 0 40px -12px rgba(255, 68, 88, 0.45)",
      },
      backgroundImage: {
        "grid-faint":
          "linear-gradient(to right, rgba(148, 163, 184, 0.06) 1px, transparent 1px), linear-gradient(to bottom, rgba(148, 163, 184, 0.06) 1px, transparent 1px)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        float: {
          "0%, 100%": { transform: "translate3d(0, 0, 0)" },
          "50%": { transform: "translate3d(0, -12px, 0)" },
        },
        shimmer: {
          "0%": { backgroundPosition: "-700px 0" },
          "100%": { backgroundPosition: "700px 0" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "0.55" },
          "50%": { opacity: "0.9" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.55s cubic-bezier(0.22, 1, 0.36, 1) both",
        "fade-in": "fade-in 0.4s ease-out both",
        float: "float 7s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
        "pulse-soft": "pulse-soft 4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
