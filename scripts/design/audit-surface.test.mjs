import { afterEach, describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { auditDir, auditSource, formatMarkdown, stripComments } from "./audit-surface.mjs";

const SCRIPT = path.join(process.cwd(), "scripts", "design", "audit-surface.mjs");
const temps = [];
afterEach(() => temps.splice(0).forEach((dir) => fs.rmSync(dir, { recursive: true, force: true })));

function fixture(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "audit-surface-"));
  temps.push(dir);
  for (const [rel, text] of Object.entries(files)) {
    const file = path.join(dir, rel);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return dir;
}

describe("auditSource", () => {
  it("统计各类违规写法", () => {
    const counts = auditSource(
      `<div className="backdrop-blur-xl bg-gradient-to-r from-purple-500 to-pink-500 shadow-[0_0_8px] text-[10px] text-[9.5px] hover:text-cyan-400">🎵 极致音质</div>`
    );
    expect(counts).toEqual({
      backdropBlur: 1,
      gradient: 1,
      arbitraryShadow: 1,
      tinyText: 2,
      saturatedColor: 3,
      emoji: 1,
      hypeWords: 1,
    });
  });

  it("不把 11px 以上字号和新 token 算作违规", () => {
    const counts = auditSource(
      `<div className="text-[11px] text-[12px] text-body shadow-float bg-surface-content text-fg-secondary" />`
    );
    expect(Object.values(counts).every((n) => n === 0)).toBe(true);
  });

  it("emoji 与夸张词不统计注释", () => {
    const text = `// 🎵 神经网络说明\n/* 量子 ✨ */\nconst url = "https://example.com"; // ok\n<span>正文</span>`;
    expect(stripComments(text)).toContain("https://example.com");
    const counts = auditSource(text);
    expect(counts.emoji).toBe(0);
    expect(counts.hypeWords).toBe(0);
  });
});

describe("auditDir / CLI", () => {
  it("只扫描 src/components 下非测试 .tsx，并按问题数排序", () => {
    const root = fixture({
      "src/components/A.tsx": `<div className="backdrop-blur text-[9px]" />`,
      "src/components/nested/B.tsx": `<div className="shadow-[x]" />`,
      "src/components/A.test.tsx": `<div className="backdrop-blur backdrop-blur" />`,
      "src/components/clean.tsx": `<div className="bg-surface-base" />`,
      "src/lib/C.tsx": `<div className="backdrop-blur" />`,
    });
    const report = auditDir(root);
    expect(report.scannedFiles).toBe(3);
    expect(report.totals.backdropBlur).toBe(1);
    expect(report.totals.tinyText).toBe(1);
    expect(report.totals.arbitraryShadow).toBe(1);
    expect(report.files.map((f) => f.file)).toEqual([
      "src/components/A.tsx",
      "src/components/nested/B.tsx",
    ]);
    expect(formatMarkdown(report)).toContain("| `backdrop-blur` | 1 | ≤ 40 |");
  });

  it("命令行输出 Markdown，并可写 JSON", () => {
    const root = fixture({ "src/components/A.tsx": `<div className="from-violet-500" />` });
    const jsonPath = path.join(root, "out", "audit.json");
    const result = spawnSync(process.execPath, [SCRIPT, "--root", root, "--json", jsonPath], {
      encoding: "utf8",
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain("设计债量化");
    expect(JSON.parse(fs.readFileSync(jsonPath, "utf8")).totals.saturatedColor).toBe(1);
  });
});
