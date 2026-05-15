import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-ibm-plex-mono)"],
        serif: ["var(--font-ibm-plex-mono)"],
        mono: ["var(--font-ibm-plex-mono)"]
      },
      colors: {
        ink: "#ffffff",
        paper: "#000000",
        line: "#1c1d22",
        accent: "#cc9166",
        warning: "#ae9357",
        danger: "#e2e3e9",
        obsidian: "#030304",
        charcoal: "#08080a",
        pewter: "#121317",
        slatepanel: "#1c1d22",
        ash: "#5e616e",
        stone: "#777a88",
        silver: "#acafb9",
        porcelain: "#cdcdcd",
        frost: "#e2e3e9"
      }
    }
  },
  plugins: []
};

export default config;
