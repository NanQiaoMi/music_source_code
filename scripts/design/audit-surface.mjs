#!/usr/bin/env node
// 设计债量化：统计 src/components 非测试 .tsx 里违反「克制设计」规则的写法（docs/nbl/DESIGN.md）。
// 用法：node scripts/design/audit-surface.mjs [--root <dir>] [--json <path>] [--top <n>]
// 只报告、不失败；阶段 3 的 PR-7 再把它接进 CI 摘要与 ESLint 规则。
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const METRICS = [
  { key: "backdropBlur", label: "`backdrop-blur`", target: "≤ 40", pattern: /backdrop-blur/g },
  {
    key: "gradient",
    label: "渐变（`bg-gradient-to` / `linear-` / `radial-gradient`）",
    target: "≤ 40",
    pattern: /bg-gradient-to|linear-gradient|radial-gradient/g,
  },
  { key: "arbitraryShadow", label: "手写阴影 `shadow-[...]`", target: "0", pattern: /shadow-\[/g },
  {
    key: "tinyText",
    label: "超小字号 `text-[8–10.5px]`",
    target: "0",
    pattern: /text-\[(?:8|9|10)(?:\.\d+)?px\]/g,
  },
  {
    key: "saturatedColor",
    label: "紫 / 粉 / 青 / 靛等高饱和色类",
    target: "0（可视化除外）",
    pattern:
      /\b(?:text|bg|border|from|via|to|ring|shadow|fill|stroke|outline|decoration|divide|caret|accent)-(?:purple|pink|cyan|indigo|violet|fuchsia)-\d{2,3}\b/g,
  },
  {
    key: "emoji",
    label: "UI 文案里的 emoji",
    target: "0",
    pattern: /\p{Extended_Pictographic}/gu,
    stripComments: true,
  },
  {
    key: "hypeWords",
    label: "「神经 / 量子 / 极致 / 高奢 / 次世代」等词",
    target: "0",
    pattern: /神经|量子|极致|高奢|次世代/g,
    stripComments: true,
  },
];

/** 去掉块注释与整行 // 注释（行内 // 不动，避免误伤 URL）。 */
export function stripComments(text) {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .split("\n")
    .filter((line) => !/^\s*\/\//.test(line))
    .join("\n");
}

export function auditSource(text) {
  const withoutComments = stripComments(text);
  const counts = {};
  for (const metric of METRICS) {
    const source = metric.stripComments ? withoutComments : text;
    counts[metric.key] = (source.match(metric.pattern) ?? []).length;
  }
  return counts;
}

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p, out);
    else if (p.endsWith(".tsx") && !/\.(test|spec)\.tsx$/.test(p)) out.push(p);
  }
  return out;
}

export function auditDir(root) {
  const componentsDir = path.join(root, "src", "components");
  const totals = Object.fromEntries(METRICS.map((m) => [m.key, 0]));
  const files = [];
  for (const file of walk(componentsDir).sort()) {
    const counts = auditSource(fs.readFileSync(file, "utf8"));
    const sum = Object.values(counts).reduce((a, b) => a + b, 0);
    for (const key of Object.keys(totals)) totals[key] += counts[key];
    if (sum > 0)
      files.push({ file: path.relative(root, file).split(path.sep).join("/"), counts, sum });
  }
  files.sort((a, b) => b.sum - a.sum || a.file.localeCompare(b.file));
  return { scannedFiles: walk(componentsDir).length, totals, files };
}

export function formatMarkdown(report, top = 10) {
  const lines = [
    `## 设计债量化（src/components 非测试 .tsx，共 ${report.scannedFiles} 个文件）`,
    "",
    "| 指标 | 现在 | 目标 |",
    "| --- | ---: | ---: |",
    ...METRICS.map((m) => `| ${m.label} | ${report.totals[m.key]} | ${m.target} |`),
  ];
  if (top > 0 && report.files.length > 0) {
    lines.push("", `### 问题最多的 ${Math.min(top, report.files.length)} 个文件`, "");
    lines.push("| 文件 | 合计 |", "| --- | ---: |");
    for (const f of report.files.slice(0, top)) lines.push(`| \`${f.file}\` | ${f.sum} |`);
  }
  return lines.join("\n");
}

function main(argv) {
  const arg = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const root = path.resolve(arg("--root") ?? process.cwd());
  const top = Number(arg("--top") ?? 10);
  const report = auditDir(root);
  const jsonOut = arg("--json");
  if (jsonOut) {
    fs.mkdirSync(path.dirname(path.resolve(jsonOut)), { recursive: true });
    fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(report, null, 2) + "\n");
  }
  console.log(formatMarkdown(report, top));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
