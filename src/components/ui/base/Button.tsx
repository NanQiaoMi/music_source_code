import React from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /**
   * - primary：主操作，一屏最多一个；中性白底、深色字；
   * - secondary：次要操作，细边框；
   * - ghost：工具栏 / 行内操作，无底无边；
   * - danger：删除等不可逆操作，只把文字染成语义红，不做红底。
   */
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** 最多一个图标，放在文字前；纯图标按钮请同时给 aria-label。 */
  icon?: React.ReactNode;
}

const BASE =
  "inline-flex items-center justify-center gap-1.5 rounded-control font-medium transition-colors " +
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emphasis/60 " +
  "disabled:cursor-not-allowed disabled:opacity-45";

const VARIANT_CLASS: Record<ButtonVariant, string> = {
  primary: "bg-emphasis text-emphasis-contrast hover:bg-white/90",
  secondary: "border border-white/15 text-fg hover:bg-white/[0.06]",
  ghost: "text-fg-secondary hover:bg-white/[0.06] hover:text-fg",
  danger: "text-danger hover:bg-white/[0.06]",
};

const SIZE_CLASS: Record<ButtonSize, string> = {
  sm: "h-7 px-2.5 text-caption",
  md: "h-8 px-3 text-body",
};

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  type = "button",
  className,
  children,
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={[BASE, VARIANT_CLASS[variant], SIZE_CLASS[size], className]
        .filter(Boolean)
        .join(" ")}
      {...rest}
    >
      {icon ? (
        <span aria-hidden="true" className="inline-flex shrink-0">
          {icon}
        </span>
      ) : null}
      {children}
    </button>
  );
}
