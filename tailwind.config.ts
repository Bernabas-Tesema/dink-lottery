import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    screens: {
      xs: "360px",
      sm: "640px",
      md: "768px",
      lg: "1024px",
      xl: "1280px",
    },
    extend: {
      colors: {
        navy: {
          950: "var(--navy-950)",
          900: "var(--navy-900)",
          700: "var(--navy-700)",
          500: "var(--navy-500)",
        },
        gold: {
          600: "var(--gold-600)",
          500: "var(--gold-500)",
          100: "var(--gold-100)",
        },
        emerald: {
          700: "var(--emerald-700)",
          600: "var(--emerald-600)",
          100: "var(--emerald-100)",
        },
        surface: {
          DEFAULT: "var(--bg)",
          subtle: "var(--bg-subtle)",
        },
        border: "var(--border)",
        ink: {
          DEFAULT: "var(--text)",
          muted: "var(--text-muted)",
        },
        danger: {
          700: "var(--danger-700)",
          600: "var(--danger-600)",
          100: "var(--danger-100)",
        },
        warning: {
          700: "var(--warning-700)",
          600: "var(--warning-600)",
          100: "var(--warning-100)",
        },
        info: {
          700: "var(--info-700)",
          600: "var(--info-600)",
          100: "var(--info-100)",
        },
      },
      fontFamily: {
        sans: ['"Inter"', '"Noto Sans Ethiopic"', "system-ui", "sans-serif"],
      },
      spacing: {
        1: "4px",
        2: "8px",
        3: "12px",
        4: "16px",
        6: "24px",
        8: "32px",
        12: "48px",
        16: "64px",
      },
      borderRadius: {
        control: "8px",
        card: "12px",
        pill: "9999px",
      },
      boxShadow: {
        sm: "0 1px 2px rgba(11, 31, 58, 0.06)",
        md: "0 4px 12px rgba(11, 31, 58, 0.08)",
      },
      maxWidth: {
        container: "1200px",
      },
    },
  },
  plugins: [],
};

export default config;
