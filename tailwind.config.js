/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./src/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        tactical: {
          bg: "#060913",
          panel: "#0D1326",
          border: "#1C294A",
          cyan: "#00F0FF",
          emerald: "#10B981",
          amber: "#F59E0B",
          crimson: "#F43F5E",
          violet: "#8B5CF6",
        },
      },
    },
  },
  plugins: [],
};
