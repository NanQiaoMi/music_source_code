import React from "react";

export interface ListRowProps {
  title: React.ReactNode;
  /** 第二行说明，70% 不透明度。 */
  subtitle?: React.ReactNode;
  /** 行首：封面缩略图、序号等。 */
  leading?: React.ReactNode;
  /** 行尾：时长、操作按钮等。放在可点击区域之外，避免按钮套按钮。 */
  trailing?: React.ReactNode;
  /**
   * 当前 / 选中。按设计规则不用彩色表达：
   * 标题加粗、不透明度 100%，并在左侧画 2px 中性白边线。
   */
  active?: boolean;
  onClick?: () => void;
  disabled?: boolean;
  className?: string;
}

export function ListRow({
  title,
  subtitle,
  leading,
  trailing,
  active = false,
  onClick,
  disabled = false,
  className,
}: ListRowProps) {
  const body = (
    <>
      {leading ? <span className="shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span
          className={[
            "block truncate text-body",
            active ? "font-semibold text-fg" : "text-fg-secondary",
          ].join(" ")}
        >
          {title}
        </span>
        {subtitle ? (
          <span className="block truncate text-caption text-fg-tertiary">{subtitle}</span>
        ) : null}
      </span>
    </>
  );

  return (
    <div
      data-active={active ? "true" : undefined}
      className={[
        "relative flex items-center gap-3 rounded-control px-3 py-2",
        active
          ? "before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-emphasis"
          : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {onClick ? (
        <button
          type="button"
          onClick={onClick}
          disabled={disabled}
          aria-current={active ? "true" : undefined}
          className="flex min-w-0 flex-1 items-center gap-3 text-left transition-colors hover:text-fg disabled:cursor-not-allowed disabled:opacity-45"
        >
          {body}
        </button>
      ) : (
        <span className="flex min-w-0 flex-1 items-center gap-3">{body}</span>
      )}
      {trailing ? <span className="shrink-0 text-caption text-fg-tertiary">{trailing}</span> : null}
    </div>
  );
}
