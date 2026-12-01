# AGENTS.md — Canto (formerly MIMI Music Player / Vibe Player) v0.2

> AI Worker Entry Point — 所有 AI 工作者（Claude Code / Cursor / Windsurf）的项目级入口。

---

## 快速定位

| 你需要             | 查看                                                                 |
| ------------------ | -------------------------------------------------------------------- |
| 当前要做什么       | `docs/nbl/ROADMAP.md`                                                |
| 开发流程规范       | `docs/nbl/PROCESS.md`                                                |
| 编码/测试规范      | `docs/nbl/CODING_STANDARDS.md`                                       |
| 系统架构           | `docs/nbl/ARCHITECTURE.md`                                           |
| 项目交接文档       | `docs/nbl/HANDOVER.md`                                               |
| 架构/性能优化计划  | `docs/nbl/plans/2026-10-21-architecture-performance-optimization.md` |
| 当前迭代实施计划   | `docs/nbl/plans/` 目录                                               |
| 技术设计方案       | `docs/nbl/specs/` 目录                                               |
| 设计系统           | `DESIGN.md`                                                          |
| 产品策略           | `PRODUCT.md`                                                         |
| 启动指南           | `STARTUP_GUIDE.md`                                                   |
| 历史文档（已归档） | `docs/nbl/archive/` 目录                                             |

---

## 项目概况

次世代沉浸式音乐播放器，核心亮点：

- **V7 可视化系统（当前挂载）**: 14 个 Canvas 2D 效果；V8 组件树未接线（dead code，待 S4 处置）
- **情感矩阵 AI**: 2D 坐标情感分析 + AI 歌词笔记
- **玻璃拟态 UI**: Apple 风格 Glass 组件库
- **60 个 Zustand Store**（需架构解耦优化；实际数量以 scripts/perf/report-store-stats.mjs 输出为准）

### 技术栈

| 领域     | 方案                                            |
| -------- | ----------------------------------------------- |
| 核心框架 | Next.js 16 + React 19 + TypeScript 5.4 (strict) |
| 状态管理 | Zustand 5（部分 persist 中间件）                |
| 动画     | Framer Motion 12 + Spring Physics               |
| 3D 渲染  | Three.js 0.183                                  |
| 样式     | Tailwind CSS 3.4 + OKLCH Tokens                 |
| 音频引擎 | Web Audio API（AudioContext Singleton）         |
| AI 分析  | Python FastAPI + ModelScope                     |

---

## 禁止操作

- 不要在 `master` 分支上直接开发功能
- 不要修改 V7.0 核心视图（Home View / Player View / 全屏歌词）
- 不要引入破坏现有 localStorage/IndexedDB 数据格式的变更（对外品牌已统一为 `Canto`，但历史 `mimi-*` / `mimimusic_*` / `MimiMusicStorageDB` / `com.vibe.musicplayer` 持久化与协议键名必须保持兼容）
- 不要提交 `.env`、`credentials.json` 等密钥文件
- 不要删除不确定的代码（优先标记后保留）
- **Canvas 渲染性能红线**：不要在用于 60fps `drawImage` 或 `CanvasPattern` 平铺绘制的长期缓存离屏画布上设置 `{ willReadFrequently: true }`（Windows Chromium 会强制其驻留 CPU 内存并触发软件回退/持续回传导致严重卡顿）；仅允许在一次性 `getImageData`/`putImageData` 临时烘焙画布上使用，烘焙完成后必须一次性拷贝到标准 GPU 驻留画布再缓存复用

---

## 开发命令速查

```bash
npm run dev              # 开发服务器 (port 3025)
npm run build            # 生产构建
npm run test             # 运行测试
npm run test:coverage    # 测试 + 覆盖率
npm run lint             # ESLint 检查
npm run format           # Prettier 格式化
npm run clean            # 清理 .next 缓存
```

---

## 关键约束

- **类型检查**: strict 模式，类型错误阻止构建（`next.config.js` 中 `ignoreBuildErrors: false`）
- **ESLint**: 源码 0 errors / 0 warnings（2026-10-21 实测；历史约 1.98 万行 lint 问题已清零；`eslint src --max-warnings=99999` 通过）
- **Pre-commit**: husky + lint-staged（仅格式化）；工作树已于 2026-10-27 落到 checkpoint 分支 `checkpoint/gesture-air-control-overhaul-20261027`（commit `2b99173`），恢复正常 pre-commit 检查；拆分 PR 时按 S0 计划执行。
- **测试**: Vitest + jsdom；覆盖率门禁当前仅覆盖 src/lib/audio + src/utils（阈值 30/20/30/30），S8 扩域到 store/services/hooks
- **CI**: GitHub Actions；触发分支已修为 master（S0-2），含 tsc/lint/test/build；桌面/后端 nightly 见执行计划包

---

## 当前迭代

参见 `docs/nbl/ROADMAP.md`
架构与性能总计划: `docs/nbl/plans/2026-10-21-architecture-performance-optimization.md`
执行计划包: `docs/nbl/plans/2026-10-21-arch-perf-execution/README.md`（进度看板 TRACKING.md）
当前阶段: S0 止血与基线（S0-1 于 2026-10-27 完成 checkpoint；S0-4/S0-6 完成；S0-2 本地完成待 push；S0-3 待 D2/端口统一；S0-5/S0-7 部分）
