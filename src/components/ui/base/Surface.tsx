import React from "react";

export type SurfaceLevel = "base" | "content" | "float";

export interface SurfaceProps extends React.HTMLAttributes<HTMLDivElement> {
  /**
   * 表面层级（见 docs/nbl/DESIGN.md「三层表面」）：
   * - base：页面背景，实色，不模糊；
   * - content：列表、卡片，实色略亮，无模糊、无渐变；
   * - float：面板、弹窗、播放条、toast——唯一允许 backdrop-blur 的一层。
   */
  level?: SurfaceLevel;
  /** 渲染的标签，默认 div。 */
  as?: "div" | "section" | "aside" | "header" | "footer" | "nav";
}

const LEVEL_CLASS: Record<SurfaceLevel, string> = {
  base: "bg-surface-base",
  content: "rounded-card bg-surface-content",
  float: "rounded-float border border-line bg-surface-float shadow-float backdrop-blur-float",
};

export function surfaceClassName(level: SurfaceLevel = "content"): string {
  return LEVEL_CLASS[level];
}

export function Surface({
  level = "content",
  as: Tag = "div",
  className,
  children,
  ...rest
}: SurfaceProps) {
  return (
    <Tag
      data-surface={level}
      className={[LEVEL_CLASS[level], className].filter(Boolean).join(" ")}
      {...rest}
    >
      {children}
    </Tag>
  );
}
