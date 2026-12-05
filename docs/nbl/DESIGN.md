# Design System: Canto

> 2026-12-05 起生效（计划：`docs/nbl/plans/2026-12-05-canto-honesty-and-restraint-redesign.md` §3、§8）。
> 方向：**保留暗色玻璃，只做减法**。色彩让给封面与可视化，界面本身安静、克制。
> 旧版「Premium Glassmorphism / Aurora · Neon · Cyber 三色」已废止；现有组件在阶段 5 换皮前仍保持原样，新代码一律按本文。

## 0. 开屏与 App 本体的分工

- **开屏是独立的品牌时刻**：纸白 `#F5F1E8` / 墨 `#191715` / 陶土橙 `#D97757`，构成主义版式（见文末「Brand: Canto Emblem & Splash」）。这三种颜色**只属于开屏与徽标**，不进入 App 界面。
- **App 本体只用暗色表面 + 中性白强调**。开屏退场后不再出现纸白、陶土橙等品牌色；两者的反差是有意为之（§8：接受反差，开屏不动）。
- 本文的 token 与基础组件不触碰 `src/components/layout/splash/` 与徽标文件（`cantoEmblemPaths.ts`、`cantoEmblemGeometry.ts`、`Logo.tsx`、`public/logo.svg`、`public/app-icon.ico`）。

## 1. 三层表面

| 层级           | 用途                      | Tailwind                                                                                             | 规则                                            |
| -------------- | ------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| 底层 base      | 页面背景                  | `bg-surface-base`（`#0b0b0c`）                                                                       | 实色，不模糊、不渐变                            |
| 内容层 content | 列表、卡片                | `bg-surface-content`（`#161618`）+ `rounded-card`                                                    | 实色略亮，无模糊、无渐变                        |
| 浮层 float     | 面板、弹窗、播放条、toast | `bg-surface-float` + `backdrop-blur-float`（24px）+ `shadow-float` + `rounded-float` + `border-line` | **唯一允许** `backdrop-blur` 的一层，模糊值固定 |

渐变只留给封面遮罩、可视化与歌词背景。

## 2. 颜色

- **强调色：中性白**（`emphasis`）。「当前 / 选中 / 主操作」靠字重、100% 不透明度、2px 下划线或左边线表达，不引入彩色。主按钮为白底深字（`bg-emphasis text-emphasis-contrast`）。
- **文字三档**：`text-fg`（100%）/ `text-fg-secondary`（70%）/ `text-fg-tertiary`（45%）。层级靠字号和字重，不靠更多透明度档位。
- **分隔线**：`border-line`（白 8%）。
- **语义状态色**：`text-danger`（错误红）、`text-warning`（警告琥珀），只出现在状态文字与图标上，不做大面积底色。
- **禁止**：紫 / 粉 / 青 / 靛 / 紫罗兰 / 品红等高饱和色类（可视化效果代码除外）；旧 token `primary` `secondary` `accent` 只为兼容现有组件保留，新代码不用。

## 3. 字阶（5 级）

| token          | 字号 / 行高 | 用途                     |
| -------------- | ----------- | ------------------------ |
| `text-caption` | 12 / 16     | 辅助信息、行尾时长、标签 |
| `text-body`    | 13 / 20     | 正文、列表、按钮         |
| `text-subhead` | 15 / 22     | 分组标题、面板小标题     |
| `text-title`   | 20 / 28     | 面板标题                 |
| `text-display` | 28 / 34     | 页面主标题、播放页歌名   |

最小正文 12px；时间码等等宽数字可用 10–11px。不再使用 `text-[8–10.5px]`。

## 4. 阴影与圆角

- 阴影只有 3 个：`shadow-float`（浮层）、`shadow-raise`（悬停卡片）、`shadow-none`。禁止手写 `shadow-[...]` 与内阴影高光。
- 圆角只有 3 个：`rounded-control`（6px，按钮 / 输入框）、`rounded-card`（12px，卡片）、`rounded-float`（20px，浮层）。

## 5. 基础组件（`src/components/ui/base/`）

| 组件                                                                             | 说明                                                                                |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `Surface level="base \| content \| float"`                                       | 三层表面的唯一入口；只有 `float` 带模糊                                             |
| `Button variant="primary \| secondary \| ghost \| danger" size="sm \| md" icon?` | 主操作一屏最多一个；最多一个图标；`danger` 只染红文字                               |
| `ListRow title subtitle? leading? trailing? active? onClick?`                    | 当前行用 `aria-current` + 加粗 + 左侧 2px 白线；`trailing` 在按钮之外，避免按钮嵌套 |
| `Toast kind="info \| success \| warning \| error" message action? onClose?`      | 类型显式传入，不再从 emoji 推断；状态色只在左侧小圆点                               |

## 6. 图标、文案与动效

- **图标**：一个按钮最多一个图标；删除纯装饰图标（标题前的图标方块）；hover 不做旋转。
- **文案**：菜单用 2–4 字名词；按钮用动词；toast 一句话写清「做了什么 + 影响多少」；不用 emoji、感叹号，不用「智能 / 极致 / 高奢 / 神经 / 量子 / 为您」，不写英文装饰副标题。
- **动效**：保留状态变化动效（进入、退出、选中切换）；删除常驻装饰性循环动画。只动 transform / opacity。

## 7. 量化与执法

- `npm run design:audit`（`scripts/design/audit-surface.mjs`）统计 `src/components` 非测试 `.tsx` 中的模糊、渐变、手写阴影、超小字号、高饱和色类、emoji 与夸张词数量；`--json <path>` 输出明细。每个换皮 PR 的说明里贴前后对比。
- PR-7 起新增自定义 ESLint 规则（`eslint-rules/`），先 warning + 现状白名单，随阶段 5 逐批收紧；量化结果进 CI 摘要。

## Brand: Canto Emblem & Splash

- **徽标唯一来源**：`src/components/layout/cantoEmblemPaths.ts`（原始路径）+ `cantoEmblemGeometry.ts`（派生几何）。`Logo.tsx`、`public/logo.svg`、`public/app-icon.ico`（`scripts/make-icon.py`）与开屏终态都画同一组路径；`splash/CantoSplashScreen.test.tsx` 的 parity 用例会在三者漂移时失败。
- **开屏风格**：构成主义 / 结构主义版式。纸 `#F5F1E8`、墨 `#191715`、赤陶 `#D97757` 三色；12 栏网格（6vw 页边），徽标原点落在第 4 栏线、字标左对齐第 6 栏线；唯一斜线角度取月牙开口半角 -42°；几何无衬线全大写字标 CANTO。
- **时间轴**：112 BPM，半拍 ≈ 268ms，所有 cue 起点落在 1/8 拍格上，完整版 12 个半拍（≈3.2s）。五幕：AXIS（网格、基准轴）→ FORM（斜杠切入、基本形滑入落位）→ CUT（圆 − 内孔 = 月牙，光矛伸出，轨道描出）→ LOCK（方块拧成四角星，网格退为盲印，斜杠变下划线）→ TYPE（字标逐字升起、说明擦出）。改节奏只改 `splash/splashTimeline.ts`。
- **退场**：月牙成形后沿横向基准线上下裂开（700ms）；更早跳过或 reduced-motion 时整体淡出（320ms）。点击或任意键跳过。
- **播放策略**：`<head>` 引导脚本在首帧前决定 `html[data-canto-splash]`：首次完整版；同一会话刷新播短版（从 LOCK 开始，约 1.4s）；桌面歌词窗口与 `/data-manager` 不播。
- **动效约束**：只动 transform / opacity（轨道描线与说明擦出例外，元素很小）；需要两段动画的元素一律拆嵌套层；所有元素的基础样式就是终态构图，关键帧只写 from。
