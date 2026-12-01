"use client";

import React from "react";
import { motion } from "framer-motion";
import {
  CANTO_CRESCENT_PATH,
  CANTO_ORBIT_ARCS,
  CANTO_ORBIT_NODES,
  CANTO_SPEARS,
} from "./cantoEmblemPaths";

interface LogoProps {
  className?: string;
  size?: number;
  variant?: "mark" | "tile";
}

export function Logo({ className = "", size = 32, variant = "mark" }: LogoProps) {
  const isTile = variant === "tile";
  const fgColor = isTile ? "#FAF9F5" : "#D97757";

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
        <g transform={isTile ? "translate(14 14) scale(0.72)" : undefined}>
          {/* Dual celestial astrolabe orbits */}
          <g fill="none" stroke={fgColor} strokeLinecap="round">
            <path d={CANTO_ORBIT_ARCS.outerUp} strokeWidth="2.1" />
            <path d={CANTO_ORBIT_ARCS.outerDown} strokeWidth="2.1" />
            <path d={CANTO_ORBIT_ARCS.innerUp} strokeWidth="1.2" opacity="0.88" />
            <path d={CANTO_ORBIT_ARCS.innerDown} strokeWidth="1.2" opacity="0.88" />
          </g>

          {/* Sculpted high-contrast crescent C + 9 soaring cathedral spears + diamond nodes */}
          <g fill={fgColor}>
            <path d={CANTO_CRESCENT_PATH} />
            {CANTO_SPEARS.map((spear) => (
              <path key={spear.id} d={spear.d} />
            ))}
            {CANTO_ORBIT_NODES.map((node) => (
              <path key={node.id} d={node.d} />
            ))}
          </g>
        </g>
      </svg>
    </motion.div>
  );
}
