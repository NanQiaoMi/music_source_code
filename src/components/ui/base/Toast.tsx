import React from "react";

/**
 * 显式的 toast 类型。以前 GlassToast 靠解析消息里的 emoji / 前缀猜类型，
 * 新代码直接传 kind；文案里不再需要 emoji（PR-8 迁移旧调用）。
 */
export type ToastKind = "info" | "success" | "warning" | "error";

export interface ToastProps {
  kind?: ToastKind;
  /** 一句话写清「做了什么 + 影响多少」，例如「已导入 12 首，跳过 3 首重复」。 */
  message: string;
  /** 可选的单个操作，例如「撤销」「重试」。 */
  action?: { label: string; onClick: () => void };
  onClose?: () => void;
  className?: string;
}

// 状态色只出现在左侧小圆点上；正文始终是中性白。
const DOT_CLASS: Record<ToastKind, string> = {
  info: "bg-fg-tertiary",
  success: "bg-fg",
  warning: "bg-warning",
  error: "bg-danger",
};

const KIND_LABEL: Record<ToastKind, string> = {
  info: "提示",
  success: "完成",
  warning: "注意",
  error: "出错",
};

export function Toast({ kind = "info", message, action, onClose, className }: ToastProps) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      data-kind={kind}
      className={[
        "flex w-[min(420px,calc(100vw-32px))] items-center gap-3 rounded-float border border-line",
        "bg-surface-float px-4 py-3 text-body text-fg shadow-float backdrop-blur-float",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <span aria-hidden="true" className={`h-2 w-2 shrink-0 rounded-full ${DOT_CLASS[kind]}`} />
      <span className="sr-only">{KIND_LABEL[kind]}：</span>
      <p className="min-w-0 flex-1">{message}</p>
      {action ? (
        <button
          type="button"
          onClick={action.onClick}
          className="shrink-0 rounded-control px-2 py-1 font-medium text-fg hover:bg-white/[0.06]"
        >
          {action.label}
        </button>
      ) : null}
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="关闭"
          className="shrink-0 rounded-control px-2 py-1 text-fg-tertiary hover:text-fg"
        >
          关闭
        </button>
      ) : null}
    </div>
  );
}
