/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: "#111111",
        charcoal: "#1A1A1A",
        arabian: {
          orange: "#F28C28",
          gold: "#D99B35",
          ember: "#B85D19",
        },
        ivory: "#FFFFFF",
        silver: "#BDBDBD",
      },
      fontFamily: {
        display: ['"Playfair Display"', "Georgia", "serif"],
        sans: ['"Poppins"', "Inter", "system-ui", "sans-serif"],
      },
      boxShadow: {
        glow: "0 10px 40px -10px rgba(242, 140, 40, 0.35)",
        card: "0 14px 35px -12px rgba(0, 0, 0, 0.65)",
      },
    },
  },
  plugins: [],
};
