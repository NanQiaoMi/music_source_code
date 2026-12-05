import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "FZXiaoBiaoSong-B05S",
          "FZXiaoBiaoSong-B05",
          "FZXBSJW",
          "Fangzheng Xiaobiaosong",
          "方正小标宋简体",
          "方正小标宋",
          "Songti SC",
          "Noto Serif SC",
          "Source Han Serif SC",
          "SimSun",
          "STSong",
          "-apple-system",
          "BlinkMacSystemFont",
          "SF Pro Display",
          "SF Pro Text",
          "serif",
        ],
        serif: [
          "FZXiaoBiaoSong-B05S",
          "FZXiaoBiaoSong-B05",
          "FZXBSJW",
          "Fangzheng Xiaobiaosong",
          "方正小标宋简体",
          "方正小标宋",
          "Songti SC",
          "Noto Serif SC",
          "Source Han Serif SC",
          "SimSun",
          "STSong",
          "serif",
        ],
      },
      colors: {
        // 旧调色板：仍被现有组件使用，阶段 5 换皮时逐步退场，不在新代码里使用。
        primary: "#a855f7",
        secondary: "#ec4899",
        accent: "#06b6d4",
        // ── 克制设计 token（docs/nbl/DESIGN.md）──────────────────────────
        // 三层表面：底层不模糊；内容层实色略亮；浮层是唯一允许模糊的一层。
        surface: {
          base: "#0b0b0c",
          content: "#161618",
          float: "rgb(28 28 30 / 0.86)",
        },
        // 文字只用三档不透明度：100 / 70 / 45。
        fg: {
          DEFAULT: "rgb(255 255 255)",
          secondary: "rgb(255 255 255 / 0.7)",
          tertiary: "rgb(255 255 255 / 0.45)",
        },
        // 单一强调色：中性白。选中 / 当前 / 主操作都用它，不引入彩色。
        emphasis: {
          DEFAULT: "rgb(255 255 255)",
          contrast: "#0b0b0c",
        },
        line: "rgb(255 255 255 / 0.08)",
        // 语义状态色：只用于状态文字与图标，不做大面积底色。
        danger: "#f87171",
        warning: "#fbbf24",
      },
      boxShadow: {
        float: "0 12px 32px rgb(0 0 0 / 0.45)",
        raise: "0 4px 12px rgb(0 0 0 / 0.3)",
      },
      fontSize: {
        caption: ["12px", { lineHeight: "16px" }],
        body: ["13px", { lineHeight: "20px" }],
        subhead: ["15px", { lineHeight: "22px" }],
        title: ["20px", { lineHeight: "28px" }],
        display: ["28px", { lineHeight: "34px" }],
      },
      borderRadius: {
        control: "6px",
        card: "12px",
        float: "20px",
      },
      backdropBlur: {
        float: "24px",
      },
      animation: {
        "gradient-flow": "gradient-flow 15s ease infinite",
        float: "float 6s ease-in-out infinite",
        "pulse-slow": "pulse 3s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "spin-slow": "spin 8s linear infinite",
      },
      keyframes: {
        "gradient-flow": {
          "0%, 100%": {
            "background-size": "200% 200%",
            "background-position": "left center",
          },
          "50%": {
            "background-size": "200% 200%",
            "background-position": "right center",
          },
        },
        float: {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-20px)" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
