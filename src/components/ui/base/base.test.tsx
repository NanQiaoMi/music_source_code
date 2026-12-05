import React, { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Button, ListRow, Surface, Toast, surfaceClassName } from "./index";

// 设计规则里禁止出现在基础组件中的写法（见 docs/nbl/DESIGN.md）。
const FORBIDDEN = [
  /shadow-\[/,
  /text-\[(?:[0-9]|1[01])(?:\.\d+)?px\]/,
  /\b(?:purple|pink|cyan|indigo|violet|fuchsia)-\d{2,3}\b/,
  /bg-gradient-to/,
];

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

function mount(node: React.ReactNode) {
  act(() => root.render(node));
}

function button(name: string | RegExp): HTMLButtonElement {
  const match = Array.from(container.querySelectorAll("button")).find((el) =>
    typeof name === "string" ? el.textContent?.trim() === name : name.test(el.textContent ?? "")
  );
  if (!match) throw new Error(`button not found: ${String(name)}`);
  return match;
}

function click(el: HTMLElement) {
  act(() => el.dispatchEvent(new MouseEvent("click", { bubbles: true })));
}

function expectRestrained() {
  const classes = Array.from(container.querySelectorAll("*"))
    .map((el) => el.getAttribute("class") ?? "")
    .join(" ");
  for (const pattern of FORBIDDEN) expect(classes).not.toMatch(pattern);
}

describe("Surface", () => {
  it("只有浮层带 backdrop-blur", () => {
    expect(surfaceClassName("base")).not.toContain("backdrop-blur");
    expect(surfaceClassName("content")).not.toContain("backdrop-blur");
    expect(surfaceClassName("float")).toContain("backdrop-blur-float");
  });

  it("默认是内容层，并透传 className 与属性", () => {
    mount(
      <Surface className="p-4" aria-label="卡片">
        内容
      </Surface>
    );
    const el = container.querySelector<HTMLElement>('[aria-label="卡片"]');
    expect(el?.dataset.surface).toBe("content");
    expect(el?.className).toContain("bg-surface-content");
    expect(el?.className).toContain("p-4");
    expectRestrained();
  });
});

describe("Button", () => {
  it("默认 type=button，点击触发回调", () => {
    const onClick = vi.fn();
    mount(<Button onClick={onClick}>保存</Button>);
    const btn = button("保存");
    expect(btn.getAttribute("type")).toBe("button");
    click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("主按钮用中性白强调，不用彩色", () => {
    mount(<Button variant="primary">导入</Button>);
    expect(button("导入").className).toContain("bg-emphasis");
    expectRestrained();
  });

  it("禁用时不触发点击", () => {
    const onClick = vi.fn();
    mount(
      <Button disabled onClick={onClick}>
        删除
      </Button>
    );
    click(button("删除"));
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe("ListRow", () => {
  it("当前行用 aria-current 与左边线表达，不用彩色", () => {
    mount(<ListRow title="晴天" subtitle="周杰伦" active onClick={() => {}} />);
    expect(button(/晴天/).getAttribute("aria-current")).toBe("true");
    const row = container.firstElementChild as HTMLElement;
    expect(row.dataset.active).toBe("true");
    expect(row.className).toContain("before:bg-emphasis");
    expectRestrained();
  });

  it("trailing 渲染在按钮之外，避免按钮嵌套", () => {
    mount(
      <ListRow title="晴天" onClick={() => {}} trailing={<button type="button">更多</button>} />
    );
    expect(button(/晴天/).contains(button("更多"))).toBe(false);
  });

  it("没有 onClick 时不是按钮", () => {
    mount(<ListRow title="只读行" />);
    expect(container.querySelector("button")).toBeNull();
    expect(container.textContent).toContain("只读行");
  });
});

describe("Toast", () => {
  it("按 kind 决定 role 与读屏前缀，正文不含 emoji", () => {
    mount(<Toast kind="error" message="导入失败：文件无法读取" />);
    const alert = container.querySelector<HTMLElement>('[role="alert"]');
    expect(alert?.dataset.kind).toBe("error");
    expect(alert?.textContent).toContain("出错：");
    expect(alert?.textContent).not.toMatch(/\p{Extended_Pictographic}/u);
  });

  it("非错误类型用 status，并支持单个操作与关闭", () => {
    const onUndo = vi.fn();
    const onClose = vi.fn();
    mount(
      <Toast
        kind="success"
        message="已移除 3 首"
        action={{ label: "撤销", onClick: onUndo }}
        onClose={onClose}
      />
    );
    expect(container.querySelector<HTMLElement>('[role="status"]')?.dataset.kind).toBe("success");
    click(button("撤销"));
    click(button("关闭"));
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
    expectRestrained();
  });
});
