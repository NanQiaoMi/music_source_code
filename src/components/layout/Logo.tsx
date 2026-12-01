"use client";

import React from "react";
import { motion } from "framer-motion";

interface LogoProps {
  className?: string;
  size?: number;
  variant?: "mark" | "tile";
}

export function Logo({ className = "", size = 32, variant = "mark" }: LogoProps) {
  const isTile = variant === "tile";

  return (
    <motion.div
      className={`relative flex items-center justify-center ${className}`}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.95 }}
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 100 100"
        width={size}
        height={size}
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {isTile && <rect width="100" height="100" rx="22" fill="#D97757" />}
        <g
          transform={isTile ? "translate(14 14) scale(0.72)" : undefined}
          fill={isTile ? "#FAF9F5" : "#D97757"}
        >
          <path d="M 71.34 66.40 A 22.80 22.80 0 1 1 71.34 33.60 A 3.00 3.00 0 0 1 67.17 37.92 A 16.80 16.80 0 1 0 67.17 62.08 A 3.00 3.00 0 0 1 71.34 66.40 Z" />
          <path d="M 62.23 68.84 Q 66.37 73.86 71.87 83.77 A 1.40 1.40 0 0 0 74.34 82.45 Q 70.00 71.93 67.36 66.12 Z" />
          <path d="M 54.04 70.00 Q 56.07 78.28 57.77 93.17 A 1.50 1.50 0 0 0 60.76 92.90 Q 60.55 77.89 60.41 69.45 Z" />
          <path d="M 46.62 67.93 Q 45.58 74.56 42.38 85.90 A 1.38 1.38 0 0 0 45.01 86.76 Q 49.47 75.83 52.14 69.73 Z" />
          <path d="M 39.72 62.44 Q 34.52 70.06 24.07 82.52 A 1.60 1.60 0 0 0 26.44 84.66 Q 38.07 73.26 44.78 66.99 Z" />
          <path d="M 36.19 55.31 Q 30.04 59.02 18.75 64.81 A 1.42 1.42 0 0 0 19.90 67.40 Q 31.76 62.88 38.63 60.79 Z" />
          <path d="M 35.70 46.30 Q 25.98 47.41 8.70 48.28 A 1.72 1.72 0 0 0 8.70 51.72 Q 25.98 52.59 35.70 53.70 Z" />
          <path d="M 38.63 39.21 Q 31.76 37.12 19.90 32.60 A 1.42 1.42 0 0 0 18.75 35.19 Q 30.04 40.98 36.19 44.69 Z" />
          <path d="M 44.78 33.01 Q 38.07 26.74 26.44 15.34 A 1.60 1.60 0 0 0 24.07 17.48 Q 34.52 29.94 39.72 37.56 Z" />
          <path d="M 52.14 30.27 Q 49.47 24.17 45.01 13.24 A 1.38 1.38 0 0 0 42.38 14.10 Q 45.58 25.44 46.62 32.07 Z" />
          <path d="M 60.41 30.55 Q 60.55 22.11 60.76 7.10 A 1.50 1.50 0 0 0 57.77 6.83 Q 56.07 21.72 54.04 30.00 Z" />
          <path d="M 67.36 33.88 Q 70.00 28.07 74.34 17.55 A 1.40 1.40 0 0 0 71.87 16.23 Q 66.37 26.14 62.23 31.16 Z" />
        </g>
      </svg>
    </motion.div>
  );
}
