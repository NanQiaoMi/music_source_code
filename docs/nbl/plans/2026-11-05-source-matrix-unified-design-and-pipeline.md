# 全网多音源矩阵与扩展中心：设计统一与全链路真实生效实施计划

> 对应迭代分支：`feature/source-matrix-unified-design-pipeline`  
> 归档日期：2026-11-05  
> 状态：开发中

---

## 一、需求背景与 6 轮深度访谈共识

根据用户明确指令及 6 轮技术深度访谈，针对「全网多音源矩阵与扩展中心（Matrix v2.0）」进行系统级设计重构与底层链路接线改造：
1. **去彩色 Emoji 与视觉统一**：彻底移除所有跨平台渲染不一致且风格杂乱的彩色 Emoji（`⚡`、`📜`、`🌾`、`🌷` 等），全面遵循 MIMI 播放器既有的 Apple 风格深色磨砂玻璃拟态（Obsidian Glass `bg-[#0a0d16]/88 backdrop-blur-3xl border-white/10`，克制青蓝 `cyan-500` 与 OKLCH 单色层次，严谨 Framer Motion spring 动效，替换为 Lucide 矢量图标）。
2. **底层核心播放链路与搜索真实启用（无断链）**：
   - **通道一（全网智能聚合竞速 `hybrid_racing`）**：严格受控于用户的开关矩阵，关闭的音源绝对不发起任何网络请求；引入「窗口期加权竞速（Weighted Race Window: 200ms）」，根据用户设定的 1-10 优先级调度响应；按音质偏好（QualityTier）动态请求对应码率直链，并实现优雅自动降级。
   - **通道二（纯粹落雪音源专属 `lx_only`）**：完全旁路所有官方商业平台，仅向启用的落雪自定义脚本发起解析，全网搜索同步旁路官方平台。
   - **即时优雅热生效**：用户任何配置修改（开关、音质、优先级、镜像）立即失效并清空 URL 运行时解析缓存，保证切歌或下一曲即刻使用最新矩阵。
   - **全网搜索（`searchOnlineMusicSegmented`）严格受控**：根据通道模式和开关状态过滤端点，避免向关闭源发起无效请求。
3. **工作区隔离与质量保障**：
   - 在独立特性分支 `feature/source-matrix-unified-design-pipeline` 上以原子化步骤递进开发。
   - 保持现有单测通过并增加覆盖新链路特性的自动化测试，保证 ESLint 0 错误与 TypeScript strict 类型安全。
   - 最终使用 `git merge --no-ff` 无快进合并。

---

## 二、改动影响模块与架构清单

```mermaid
flowchart TD
    subgraph UI_Layer["前端视觉与交互层 (Apple Glassmorphism / 去 Emoji)"]
        SMM["SourceManagementModal.tsx (外壳 & 5大Tab导航)"]
        SMT["SourceMatrixTab.tsx (音源矩阵与通道一/二分段控制器)"]
        LST["LxScriptsTab.tsx (落雪脚本管理)"]
        DGT["DiagnosticsTab.tsx (全链路健康体检)"]
        OCT["OfflineCacheTab.tsx (离线缓存管理)"]
        BKT["BackupTab.tsx (预设方案与配置备份)"]
        SHS["SourceHealthSummary.tsx (顶部延迟药丸与状态点)"]
    end

    subgraph State_Layer["状态与持久化配置层"]
        SCS["useSourceConfigStore (Zustand 5 + persist)"]
        UAS["useUserAccountStore (登录态与平台鉴权)"]
    end

    subgraph Audio_Pipeline["底层音频解析与搜索服务层 (真实启用链路)"]
        MSR["MultiSourceResolver.ts (核心解析器)"]
        LXR["LXRunner.ts (沙箱执行)"]
        UAP["useAudioPlayer.ts (播放器钩子 & 嗅探)"]
        SS["searchStore.ts (多源搜索聚合)"]
    end

    SMM --> SCS
    SMT --> SCS
    SMT --> UAS
    SCS --> MSR
    MSR --> LXR
    UAP --> MSR
    SS --> MSR
```

### 文件改动清单
1. `src/store/sourceConfigStore.ts`:
   - 彻底清除内置脚本与数据中的 Emoji 字符（如 `🌾`、`🌷`）。
   - 在 `toggleSource`、`setResolutionMode`、`setSourceQuality`、`setSourcePriority`、`setSourceConfig`、`applyPreset` 时增加自动通知 `MultiSourceResolver.clearCache()` 的动作。
2. `src/services/MultiSourceResolver.ts`:
   - 改造 `resolvePlayableAudio`: 在发起前严格检查 `resolutionMode` 与各音源的 `enabled` 状态。
   - 改造 `resolvePlatformRace`:
     - 仅对已登录且 `enabled: true` 的官方平台发起请求。
     - 引入加权竞速窗口（Weighted Race Window: 200ms）：若高优先级（priority 1-3）源在窗口内就绪，优先采用高优先级源。
     - 支持音源配置的 `qualityPreference` 动态传参及优雅自动降级。
     - 支持音源配置的 `customApiBase` 镜像基址。
   - 改造 `searchOnlineMusicSegmented`:
     - 若 `resolutionMode === "lx_only"`，自动旁路所有官方平台，仅检索落雪脚本。
     - 仅对 `enabled !== false` 的开启平台发起搜索。
3. `src/components/sources/SourceManagementModal.tsx`:
   - 弹窗外壳材质统一为 Obsidian Glass（`bg-[#0a0d16]/88 backdrop-blur-3xl border border-white/10 rounded-[28px]`）。
   - 导航 Tab 样式统一为 Apple 胶囊风格，使用 Framer Motion `layoutId="activeSourceTab"`。
   - 响应式抽屉：在移动端（`<640px`）自适应为底部抽屉并提供防误触拖拽条。
4. `src/components/sources/tabs/SourceMatrixTab.tsx`:
   - 彻底移除 `⚡` 和 `📜` 彩色 Emoji，使用 Lucide `Zap` 与 `ScrollText` 矢量图标。
   - 分段控制器重构为 Apple Glassmorphism 标准设计（含 spring 滑动高光胶囊）。
   - 移除高饱和度紫粉/蓝青渐变，统一采用克制青蓝（`cyan-500`）与单色灰阶。
   - 开关统一为 Apple 风格微光开关（开启为 `bg-cyan-500` 搭配平滑滑块）。
   - 增加未登录平台精致灰度微标与快速去登录引导联动。
   - 在 `lx_only` 通道二模式下，官方平台卡片优雅半透弱化并展示「当前通道已旁路」状态。
5. `src/components/sources/tabs/LxScriptsTab.tsx`、`DiagnosticsTab.tsx`、`BackupTab.tsx`、`OfflineCacheTab.tsx`:
   - 统一去除界面内 Emoji，统一样式与卡片边框、按钮排版。
6. `src/hooks/useAudioPlayer.ts`:
   - 嗅探 Toast 移除 `⚡` Emoji，优化文案为「正在通过音源矩阵嗅探直链: 《歌名》」。
   - 全链路解析失败时弹出高质感玻璃提示，引导用户打开音源矩阵或检查可用脚本。
7. 自动化测试文件：
   - 更新并增加针对新链路与去 Emoji 视觉组件的 Vitest 测试用例。

---

## 三、实施阶段规划

- **Phase 1 (底层核心链路与状态打通)**:
  - 净化 `sourceConfigStore.ts` 中的 Emoji，并增加缓存失效联动。
  - 重构 `MultiSourceResolver.ts` 的竞速、过滤、音质降级与搜索旁路逻辑。
  - 运行 `MultiSourceResolver.test.ts` 确保底层逻辑全绿。
  - 提交 `feat(resolver): wire live source matrix, priority race and cache invalidation`。
- **Phase 2 (前端界面 Apple 玻璃拟态与去 Emoji 重构)**:
  - 重构 `SourceManagementModal.tsx` 外壳与导航 Tab。
  - 重构 `SourceMatrixTab.tsx`（分段控制器、开关、未登录引导、旁路呈现、去 Emoji）。
  - 同步重构其余 4 个 Tab（LxScriptsTab、DiagnosticsTab、OfflineCacheTab、BackupTab）。
  - 更新 `useAudioPlayer.ts` 中的嗅探 Toast（清空 Emoji）。
  - 提交 `feat(sources): unify design system, apple glassmorphism and remove emojis`。
- **Phase 3 (质量门禁与回归验证)**:
  - 运行所有相关 Vitest 测试用例。
  - 运行 ESLint 静态代码检查。
  - 验证构建与类型无破损。
  - 提交 `test(sources): update unit tests for unified design and live pipeline`。
- **Phase 4 (工作区隔离合并与主线回归)**:
  - 切回原工作分支，执行 `git merge --no-ff feature/source-matrix-unified-design-pipeline`。
  - 验证工作区干净，无未追踪文件残留。
