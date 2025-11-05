import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}"
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f2f7ff",
          100: "#dbe8ff",
          200: "#b4cfff",
          300: "#85b2ff",
          400: "#5d95ff",
          500: "#3a79fa",
          600: "#235ee6",
          700: "#174bc3",
          800: "#153d99",
          900: "#15357a"
        }
      }
    }
  },
  plugins: []
};

export default config;
