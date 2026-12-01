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
          <path d="M 36.68 90.99 A 43.10 43.10 0 0 1 36.68 9.01 A 4.10 4.10 0 0 1 39.22 16.81 A 34.90 34.90 0 0 0 39.22 83.19 A 4.10 4.10 0 0 1 36.68 90.99 Z" />
          <path d="M 63.23 9.29 A 42.80 42.80 0 0 1 89.10 32.59 A 3.80 3.80 0 0 1 82.16 35.68 A 35.20 35.20 0 0 0 60.88 16.52 A 3.80 3.80 0 0 1 63.23 9.29 Z" />
          <path d="M 89.10 67.41 A 42.80 42.80 0 0 1 63.23 90.71 A 3.80 3.80 0 0 1 60.88 83.48 A 35.20 35.20 0 0 0 82.16 64.32 A 3.80 3.80 0 0 1 89.10 67.41 Z" />
          <path d="M 36.29 75.78 A 29.20 29.20 0 0 1 36.29 24.22 A 2.70 2.70 0 0 1 38.83 28.99 A 23.80 23.80 0 0 0 38.83 71.01 A 2.70 2.70 0 0 1 36.29 75.78 Z" />
          <path d="M 51.50 14.50 C 52.80 44.80, 56.70 48.70, 73.50 50.00 C 56.70 51.30, 52.80 55.20, 51.50 85.50 C 50.20 55.20, 46.30 51.30, 29.50 50.00 C 46.30 48.70, 50.20 44.80, 51.50 14.50 Z" />
        </g>
      </svg>
    </motion.div>
  );
}
