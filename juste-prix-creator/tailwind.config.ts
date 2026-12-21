import type { Config } from "tailwindcss";
export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: { extend: {
    fontFamily: { sans: ["var(--font-poppins)", "system-ui", "sans-serif"] },
    colors: { green: { DEFAULT: "#176B45", deep: "#104D35", soft: "#EAF4EC" },
      pink: { DEFAULT: "#F5A6B9", soft: "#FCE7ED", accent: "#E8799B" },
      paper: "#FAFAF7", ink: "#242424", mute: "#777777" } } },
} satisfies Config;
