# 音源配置与当前曲目切源链路实施计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use `nbl.parallel-subagent-driven-development` (recommended) or `nbl.subagent-driven-development` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 统一全局音源配置、候选发现、自动解析和当前曲目手动切源的规则；只有备用媒体 deck 实际准备成功后才提交切换，失败时保留原播放连续性。

**Architecture:** 用纯策略服务将现有 source matrix、账号登录状态和旧播放器偏好冻结为每次请求的不可变快照，resolver 的候选与自动解析共用该快照。把切源 attempt 和会话级活动源覆盖放入现有非持久化 `playbackRuntimeStore` / playback state machine，由新的 `SourceSwitchCoordinator` 协调 hook 注册的双 deck 能力；等待目标 deck 的 metadata、seek 和真实播放确认后，再原子转移播放时钟与活动 deck。

**Tech Stack:** Next.js 16、React 19、TypeScript strict、Zustand 5、Web Audio API、Vitest/jsdom、现有 `CrossfadeMixer`。

---

## 执行约束

- 设计规格已由用户批准：[音源切换链路设计](../specs/2026-10-13-audio-source-switch-flow-design.md)。本计划是后续实施步骤，不代表代码已修改或真实音源已验证。
- 实施时从稳定 `master` 创建代码分支 `feature/audio-source-switch-flow`；不要在当前 `docs/audio-source-switch-flow` 文档分支上混入播放代码。
- 保留用户已有改动，不重置或清理其他工作区内容。实现与验证完成前不合并。
- 不修改 Home View、V7 Player View、`src/components/layout/PlayerView.tsx` 或全屏歌词核心；不改现有 localStorage key、persist partialize 字段或队列序列化格式。
- 全局设置在下一次解析/切歌时生效，不重载当前活动源。手动切源仅对本次内存会话生效，不更新 `currentSong` 持久数据或队列项。
- 所有新增逻辑按 TDD 实施：每个行为先写测试、确认测试因缺失行为而失败，再写最小实现并复跑。不要把测试错误误记为预期 RED。
- 3025 本地验收前先确认该端口进程属于当前项目；真实音源不可用时记录为“未验证”，不能用 mock 或单测替代实播结论。

## 冻结的策略与事务契约

1. `sourceConfigStore` 的逐源启用、音质和优先级是规范配置；账号登录与 LX 脚本可用性是额外门禁。旧 `audioSourceStore.sourcePriority` 仅在矩阵条目缺失时回退；旧 `preferredQuality` 只在该源音质为 `auto` 时作为兼容值，映射为 `standard → 128k`、`high → 320k`、`lossless → flac`、`hires → hires`；`autoTrialFallback` 只影响自动解析路径。
2. 同优先级使用固定平台顺序排序。`lx_only` 仅允许已启用且有脚本的 LX 网络解析；已导入本地文件和离线缓存的直接播放不受网络模式影响。
3. 自动解析有界等待：使用 resolver 现有 `PREFERRED_BUDGET_MS`（当前 2000ms）作为高优先级等待总预算。预算内按优先级选择可用结果；预算耗尽后使用已就绪的最高优先级候选或现有次级首个可用策略，不无限等慢源。
4. 候选查询区分 `ready`、`partial`、`empty` 和 `error`，并返回生成该列表的 `policyVersion`；关闭弹窗、曲目变化或新查询会使旧代次结果失效。没有已解析 URL 的本地项不得伪装成候选。
5. 活动 deck 在准备期继续独占播放时钟。准备 deck 不调用 `requestPlayback()` / `bindActiveDeck()`；这两个操作只在事务提交时发生。已确认播放的依据是该 attempt、曲目和目标媒体元素对应的真实 `playing` 事件。
6. 提交时重读旧 deck 的最新时间和当前用户播放意图。暂停意图不调用目标 `play()`；用户在准备期改变播放/暂停或 seek 后，提交按最新意图和最新位置处理。
7. 失败或取消保留原活动 deck、原活动 URL、进度和最新播放意图。旧 attempt 的媒体事件、超时、播放 Promise 或清理任务不得影响最新 attempt。
8. 目标时长短于原位置时，把目标位置限制到 `[0, duration)` 可定位范围并向用户说明位置调整；没有 metadata、时长无效、seek range 不覆盖目标或 `seeked` 超时则回滚。

## 文件职责与预计范围

| 文件 | 变更 | 单一职责 |
| --- | --- | --- |
| `src/services/SourceResolutionPolicy.ts` | 新增 | 从现存 stores 生成纯、不可变的策略快照；统一启用、登录、模式、音质和排序规则。 |
| `src/services/SourceResolutionPolicy.test.ts` | 新增 | 策略 precedence、过滤、稳定排序和快照冻结测试。 |
| `src/services/MultiSourceResolver.ts` | 修改 | 自动解析和候选发现共用快照；按结果真实 provider 标记来源；策略参与缓存键；移除空 URL 本地占位。 |
| `src/services/MultiSourceResolver.test.ts` | 修改 | 覆盖源过滤、质量、优先级预算、试用、部分失败、取消和缓存策略隔离。 |
| `src/lib/audio/playbackStateMachine.ts` | 修改 | 为切源 attempt 增加 generation、phase、会话覆盖和原子提交事件；保留活动源事件所有权。 |
| `src/lib/audio/playbackStateMachine.test.ts` | 修改 | 验证 pending 不抢 owner，陈旧 attempt/曲目事件无效，提交与失败状态正确。 |
| `src/store/playbackRuntimeStore.ts` | 修改 | 暴露状态机切源动作；该 store 继续保持非持久化。 |
| `src/store/playbackRuntimeStore.test.ts` | 修改 | 验证 runtime actions 的 generation、取消与会话重置行为。 |
| `src/services/SourceSwitchCoordinator.ts` | 新增 | 接受显式候选、注册播放器 deck ports、串联准备/定位/确认/提交/回滚；不读写歌曲或队列持久 store。 |
| `src/services/SourceSwitchCoordinator.test.ts` | 新增 | 用可控媒体 deck 验证最新请求优先、回滚、播放意图和失败阶段。 |
| `src/lib/audio/CrossfadeMixer.ts` | 修改 | 增加“目标已真实开始播放后”的有界淡入淡出入口；不在事务确认前调用目标播放或清理旧 deck。 |
| `src/lib/audio/CrossfadeMixer.test.ts` | 修改 | 覆盖已准备 deck ramp、generation 竞争和旧 deck 清理。不要用 `src/components/audio/CrossfadeMixer.test.tsx` 代替此测试。 |
| `src/hooks/useAudioPlayer.ts` | 修改 | 注册双 deck port；准备期保留活动 owner；提交时重绑 `playbackClock`、media owner 和 effective source；隔离手动失败与自动救援。 |
| `src/hooks/useAudioPlayer.source-switch.test.tsx` | 新增 | 挂载 hook 并驱动 metadata、seeked、playing、pause、error、song change 和 seek 事件。 |
| `src/components/player/AudioSourceManagerModal.tsx` | 修改 | 展示真实候选与事务状态；手动选择和“嗅探更优母带”都调用 coordinator；关闭时取消未提交事务。 |
| `src/components/player/AudioSourceManagerModal.test.tsx` | 修改 | 覆盖候选状态、真实成功反馈、失败/重试、关闭取消、曲目过期与不改持久对象。 |
| `src/components/sources/tabs/SourceMatrixTab.tsx` | 修改 | 说明矩阵变更应用到下一次解析/切歌，提供可用源策略状态。 |
| `src/components/sources/tabs/SourceMatrixTab.test.tsx` | 修改 | 验证配置说明和用户配置事件。 |
| `src/store/playerStore.test.ts`、`src/store/audioStore.test.ts`、`src/store/queueStore.test.ts` | 修改 | 验证会话 override 不改 `currentSong`、队列项、key 或 persist shape。 |
| `docs/nbl/ARCHITECTURE.md`、`docs/nbl/CHANGELOG.md` | 修改 | 实施完成后记录策略/事务边界和变更；Changelog 在完成功能阶段更新。 |

如果实现时发现已有 store 或 coordinator 能完整承担对应职责，应复用并调整文件清单，不得并行新增第二个切源状态所有者。最终唯一的切源状态所有者是 `playbackRuntimeStore` 中的 playback state machine；`SourceSwitchCoordinator` 只编排副作用和媒体资源。

## 实施任务

### Task 1: 建立统一策略快照

**状态**
- [ ] 任务完成

**Dependencies:** None<br>
**Parallelizable:** No (先定类型与 precedence，resolver 和状态机都依赖该契约)

**先写测试 — `src/services/SourceResolutionPolicy.test.ts`**

- 增加纯输入测试：禁用源、未登录平台和无 LX 脚本都不进入可用网络 provider 集合；本地直接播放不受 `lx_only` 网络门禁影响。
- 增加 precedence 测试：矩阵 priority 覆盖旧顺序；矩阵缺失项按旧顺序补位；相同 priority 使用固定 tie-break；源音质 `auto` 使用 legacy quality，显式音质优先。
- 增加快照测试：创建后改变输入对象不改变快照，且 mode/priority/quality/enabled/login/trial 任一策略维度变化都会改变 `version`。

```ts
const snapshot = buildSourcePolicySnapshot(input);
expect(getEligibleNetworkSources(snapshot).map((entry) => entry.id)).toEqual(["qq", "netease"]);
expect(snapshot.version).not.toBe(buildSourcePolicySnapshot(changedInput).version);
```

- [ ] **Step 1: 写 RED 测试**，先导入 `buildSourcePolicySnapshot`、`getEligibleNetworkSources` 和 `getQualityPreference`，运行：

```bash
npm run test -- --run src/services/SourceResolutionPolicy.test.ts
```

预期：测试因新模块/行为缺失而失败；若因 Vitest 配置、mock 或类型错误失败，先修测试直到失败原因是目标行为缺失。

- [ ] **Step 2: 添加策略实现**。公开输入使用现有 `MusicSourceId`、`QualityTier`、`ResolutionMode`、`PreferredQuality` 类型；输入包括每源 `enabled/priority/qualityPreference`、登录集合、LX 脚本可用性、旧 `sourcePriority/preferredQuality/autoTrialFallback`。输出冻结的 source entry 列表和确定性 `version`；不在此文件改 store 或持久层。
- [ ] **Step 3: 复跑 RED 命令**，确认同一测试组转绿；并运行已有 store/login 契约：

```bash
npm run test -- --run src/services/SourceResolutionPolicy.test.ts src/store/sourceConfigStore.test.ts src/services/platformLoginGatekeeper.test.ts
```

预期：策略 precedence、source config 和登录门禁测试通过。
- [ ] **Step 4: 提交**：`feat(audio): add unified source policy snapshot`。

### Task 2: 让候选与自动解析共用策略

**状态**
- [ ] 任务完成

**Dependencies:** Task 1<br>
**Parallelizable:** Yes (与 Task 3 文件所有权分离；都完成后再集成)

**先写测试 — `src/services/MultiSourceResolver.test.ts`**

- 验证候选发现不调用 disabled、未登录或被 mode 排除的 provider；无候选时不返回 `{ source: "local", url: "" }`。
- 验证候选和自动解析都按相同 policy 快照过滤、返回真实 provider identity，并使用每源质量；实际返回音质低于请求时保留真实档位。
- 验证等优先级稳定排序；高优先级 provider 在 2000ms budget 内成功时胜出；高优先级超时后使用已就绪的合法次级结果，不等待所有 provider。
- 验证 `autoTrialFallback` 不影响手动显式选中的试听候选；自动路径按偏好决定是否接受试用结果。
- 验证切换 mode/quality/priority 后不会命中旧策略缓存；取消/新查询后旧候选结果不能被当成本次结果。
- 验证候选状态：部分 provider 失败且另有候选为 `partial`，全部失败为 `error`，正常无候选为 `empty`。

```ts
const result = await resolver.getAvailableSourceCandidates(query, { policy, signal });
expect(result.status).toBe("partial");
expect(result.candidates.every((candidate) => candidate.url.length > 0)).toBe(true);
```

- [ ] **Step 1: 写 RED 测试**并先运行：

```bash
npm run test -- --run src/services/MultiSourceResolver.test.ts src/services/platformLoginGatekeeper.test.ts
```

预期：新增策略/候选断言失败；既有解析测试不应因测试 setup 错误而报错。
- [ ] **Step 2: 实现 resolver 接口与统一过滤**。增加 `ResolverOptions { policy?: SourcePolicySnapshot; signal?: AbortSignal; selectionMode?: "automatic" | "explicit" }`；提供带 `policyVersion` 的候选结果联合类型 `ready | partial | empty | error`。`resolvePlayableAudio` 与候选发现接收同一快照；provider 失败和无结果使用可区分的内部结果，外部既有播放路径仍把不可用 provider 视为可回退结果。
- [ ] **Step 3: 实现 cache-key 隔离**。cache key 纳入快照 `version` 和 query identity；过期/绕过缓存保持现有行为；不缓存空 URL、禁用源结果或带旧策略的结果。
- [ ] **Step 4: 实现候选列表规则**。并发查询合规 providers 后按 priority 排序；只用真实结果构造候选；LX 只在启用脚本存在时列入；只有 `getStoredMusic(id)` 返回有效 `fileData` 时才可构造本地候选并由 `createBlobUrlFromStoredMusic` 得到非空 URL，否则省略本地候选；不凭固定值补 ping/文件大小。
- [ ] **Step 5: 复跑测试**：

```bash
npm run test -- --run src/services/MultiSourceResolver.test.ts src/services/platformLoginGatekeeper.test.ts
```

预期：resolver 排序、login/mode、试用和缓存隔离行为通过。
- [ ] **Step 6: 提交**：`fix(audio): apply source policy to resolution and candidates`。

### Task 3: 在 playback state machine 中定义切源事务所有权

**状态**
- [ ] 任务完成

**Dependencies:** Task 1<br>
**Parallelizable:** Yes (与 Task 2 不改同一文件；Task 4 依赖二者)

**先写测试 — `src/lib/audio/playbackStateMachine.test.ts` 与 `src/store/playbackRuntimeStore.test.ts`**

- pending attempt 不增加普通 playback request、不清空 active deck/source，旧 deck 的 `timeupdate` 仍是唯一时钟写入者。
- 新 attempt 使旧 attempt generation 失效；切歌清除 attempt 和 session override；同一曲目的 pause/play/seek 不清除当前有效 attempt。
- attempt pending 时，同曲 pause/play 意图变化更新 `shouldPlay`，但不递增普通 request generation，也不清空旧 deck 的 active owner；无 pending attempt 时保持现有 request 行为。
- 仅当前 `attemptId + songId` 可 commit/fail/cancel；失败保持 active owner/override；commit 原子地递增 request generation、换 active deck/source 并保存本曲内存 override。
- commit 后旧 deck 事件被忽略；暂停中 commit 的 phase 为 paused 且 `shouldPlay` 保持 false。

```ts
const pending = transitionPlaybackState(active, { type: "source-switch-start", attempt });
expect(pending.activeDeckId).toBe(active.activeDeckId);
expect(pending.activeSource).toBe(active.activeSource);
```

- [ ] **Step 1: 写 RED 测试并运行**：

```bash
npm run test -- --run src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.test.ts
```

预期：新事件/字段缺失導致测试失败，既有播放状态机测试仍能加载。
- [ ] **Step 2: 定义最小状态契约**。在 `PlaybackMachineState` 增加 `sourceSwitchAttempt` 和 `sessionSourceOverride`；attempt phase 使用 `preparing | seeking | confirming | committing | committed | failed | cancelled`。override 绑定 `songId`，只含 source identity、audio URL、format、quality 和 trial 标记，不写到 `Song`。
- [ ] **Step 3: 添加 reducer events 与 runtime actions**：`source-switch-start`、`source-switch-phase`、`source-switch-commit`、`source-switch-fail`、`source-switch-cancel`。开始/阶段迁移不触发普通 playback request；commit 校验最新 generation 后一次性更新 override、owner 和目标 source；新曲 request 清除当前会话 override。
- [ ] **Step 4: 复跑 RED 命令**并确认既有 `PlaybackClock` 与媒体事件 guard 不回归：

```bash
npm run test -- --run src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.test.ts src/lib/audio/PlaybackClock.test.ts
```

预期：新旧 owner 边界和正常播放时钟测试通过。
- [ ] **Step 5: 提交**：`feat(audio): model source switch ownership in playback runtime`。

### Task 4: 实现双 deck 两阶段切换协调器

**状态**
- [ ] 任务完成

**Dependencies:** Task 2, Task 3<br>
**Parallelizable:** No (协调器需要最终 resolver 结果和 runtime attempt 契约)

**先写测试 — 新建 `src/services/SourceSwitchCoordinator.test.ts`**

- 事务顺序为 `preparing → seeking → confirming → committed`；准备期间活动 deck 未 pause、未换 owner。
- 快速选择 B 再选 C 后，只允许 C commit；B 的晚到 `loadedmetadata`、`seeked`、`playing`、error 和 timeout 均不能覆盖 C。
- 切歌或关闭弹窗使未提交 attempt cancelled；已提交 attempt 不因弹窗关闭回滚。
- 旧 deck 继续播放期间读取最新 `currentTime`，目标 seek 后才确认；时长较短时限制进度，无法 seek 时失败并保留旧 deck。
- 目标 `play()` reject、媒体 error、超时有阶段错误；paused intent 下不调用 play；准备期 pause/play/seek 改变时使用最新意图。

```ts
const result = await coordinator.switchTo(candidate, { songId: "song-1", policyVersion: "policy-7" });
expect(result.status).toBe("committed");
expect(activeDeck.paused).toBe(false); // old deck remained active until target confirmation
```

- [ ] **Step 1: 写 RED 测试并运行**：

```bash
npm run test -- --run src/services/SourceSwitchCoordinator.test.ts
```

预期：新 coordinator module/事务行为缺失而失败。
- [ ] **Step 2: 定义注入的播放器 ports**。协调器只通过注册端口访问媒体资源：读取 active/standby deck、当前 song/request/播放意图、提交目标 deck、同步进度和清理目标 deck；不能直接 import/调用 store 持久化动作。
- [ ] **Step 3: 实现 latest-wins 生命周期**。每次 `switchTo` 创建 runtime attempt id；使上一 attempt 失效并中止其监听/定时器；切歌/close 调用 `cancelUncommitted`。每个 await 后校验 attempt id、song id 和 request id。
- [ ] **Step 4: 扩展 `CrossfadeMixer`**，新增只对“已准备并收到真实 playing 确认的目标 deck”执行淡入淡出的 API；复用 generation ownership，不再次调用 `play()`；淡出结束才清理 outgoing deck。淡入失败时仍提交已播放目标并立即清理旧 deck，不把音量效果失败误报为音源失败。
- [ ] **Step 5: 运行 RED/GREEN**：

```bash
npm run test -- --run src/services/SourceSwitchCoordinator.test.ts src/lib/audio/CrossfadeMixer.test.ts
```

预期：coordinator 阶段、最新优先、回滚和 mixer generation 测试通过。
- [ ] **Step 6: 提交**：`feat(audio): coordinate two-phase source switching`。

### Task 5: 接入 `useAudioPlayer` 与活动时钟交接

**状态**
- [ ] 任务完成

**Dependencies:** Task 4<br>
**Parallelizable:** No (hook 是双 deck、request generation 与时钟的唯一集成点)

**先写测试 — 新建 `src/hooks/useAudioPlayer.source-switch.test.tsx`**

- 活动 deck 播放期间开始切源，旧 deck 保持 playback owner 和 clock；目标 deck metadata 到达后 seek 至最新旧 deck 时间。
- 目标收到真实 `playing` 后才 commit、更新 `audioElementRef`/secondary ref 和 `playbackClock` owner；旧 deck 的晚到时间事件不覆盖进度。
- 暂停态切源只加载和 seek，不调用 `play()`；准备期间用户 pause/play/seek 后按最新意图与最新时间完成或回滚。
- 目标 decode/load/play/seek failure 时目标清理，旧 deck 保持、旧进度不回零；失败不进入普通 `handlePlayError` 的跨平台自动救援。
- 曲目变化或新播放 request 令 attempt 失效；same-song override 生效时 source key 不触发旧路径重载。

```tsx
renderHook(() => useAudioPlayer());
await act(async () => sourceSwitchCoordinator.switchTo(candidate, { songId: "song-1", policyVersion: "policy-7" }));
expect(usePlaybackRuntimeStore.getState().activeDeckId).toBe(oldDeckId);
fireEvent(targetDeck, new Event("playing"));
expect(usePlaybackRuntimeStore.getState().activeDeckId).toBe(targetDeckId);
```

- [ ] **Step 1: 写 RED 测试并运行**：

```bash
npm run test -- --run src/hooks/useAudioPlayer.source-switch.test.tsx
```

预期：挂载/媒体事件测试先因尚无注册端口或切源命令而失败；保留现有 `useAudioPlayer.test.ts` 行为。
- [ ] **Step 2: 在 hook 初始化阶段注册 coordinator ports**，卸载时注销；注册使用已有 module-level active/secondary deck refs。不要在切源准备阶段修改 `audioStore.currentSong`、`playerStore.currentSong`、`isPlaying` 或普通 playback request。
- [ ] **Step 3: 实现 effective source 读取**：播放 hook 对当前 song 优先读取 runtime store 中匹配该 `songId` 的 override；不匹配时读取原 song。把 effective URL 纳入 load identity；只在 coordinator commit 后切换当前 ref/source identity。
- [ ] **Step 4: 接入加载、seek、确认和回滚**。用目标 deck one-shot listeners 等待 metadata/seeked/真实 playing；在 commit 前从 active deck 读取最新时间和 `shouldPlay`；绑定新 request owner 后 attach `playbackClock` 并 dispatch 由实际事件支持的播放状态。任何失败都只回滚 standby deck 和 attempt 状态。
- [ ] **Step 5: 复跑 hook 与 runtime 测试**：

```bash
npm run test -- --run src/hooks/useAudioPlayer.source-switch.test.tsx src/hooks/useAudioPlayer.test.ts src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.test.ts src/lib/audio/PlaybackClock.test.ts
```

预期：普通解析救援仍通过，手动事务不会污染普通播放错误路径。
- [ ] **Step 6: 提交**：`fix(player): preserve playback continuity during source switch`。

### Task 6: 接线候选面板与全局音源设置

**状态**
- [ ] 任务完成

**Dependencies:** Task 2, Task 5<br>
**Parallelizable:** Yes (可与 Task 7 持久化回归分开文件实现)

**先写测试 — `AudioSourceManagerModal.test.tsx` 与 `SourceMatrixTab.test.tsx`**

- 弹窗 loading / partial / empty / error / ready 状态与候选数一致；无候选时显示重试、登录/配置入口，不显示 Local Master 空 URL 项。
- 选中候选调用 coordinator，不直接更新 audio/player stores 或强制 `isPlaying = true`；toast 只在 commit 后出现，失败展示阶段和重试/另选入口。
- 连点源、曲目变化、查询过期和 close 后旧返回不更新列表/源标签；close 仅取消未提交 attempt。
- “嗅探更优母带”结果使用同一 coordinator，曲目/request generation 变化后放弃结果。
- 当前源标记按 active override 的 source + URL identity 判断；ping/大小只在真实测得时显示，否则展示“未知”。
- Source Matrix/管理弹窗明确说明：矩阵配置影响之后的解析与切歌，当前播放不会被设置变更打断。

```tsx
expect(sourceSwitchCoordinator.switchTo).toHaveBeenCalledWith(candidate, expect.objectContaining({ songId: "song-1" }));
expect(usePlayerStore.getState().currentSong?.audioUrl).toBe(originalUrl);
```

- [ ] **Step 1: 写 RED 测试并运行**：

```bash
npm run test -- --run src/components/player/AudioSourceManagerModal.test.tsx src/components/sources/tabs/SourceMatrixTab.test.tsx src/components/sources/tabs/SourceMatrixTab.states.test.tsx
```

预期：新增状态与行为断言失败；既有弹窗和配置状态测试仍能加载。
- [ ] **Step 2: 把候选请求绑定到 `songId + policy.version + queryGeneration`**。用 `AbortController` 发出取消信号并在每次 await 后检查代次；即便 provider 不可中断，旧结果也不得写入 state。
- [ ] **Step 3: 删除组件中的双 store 写入与强制播放**。按钮只向 coordinator 提交确切候选；根据 `sourceSwitchAttempt.phase` 呈现准备/定位/确认/成功/失败/取消。提交后展示新源信息，失败显示错误阶段、重试和重新选择。
- [ ] **Step 4: 清除候选列表中的固定 ping/大小和仅按平台名高亮逻辑**；保留真实格式、实际档位、码率、试听属性；缺数据显示“未知”。关闭弹窗时取消 query 和未提交 attempt，但不撤销已提交播放。
- [ ] **Step 5: 在 `SourceMatrixTab` 的模式说明区域增加“设置仅影响下次解析/切歌，当前曲目继续使用当前源”文案，并在 `SourceMatrixTab.test.tsx` 断言该文案；不要在设置组件里主动 reload 当前歌或读取媒体 URL。**
- [ ] **Step 6: 复跑 RED/GREEN 命令**并提交：`fix(player): route source selection through switch transaction`。

### Task 7: 验证持久化与队列兼容

**状态**
- [ ] 任务完成

**Dependencies:** Task 3, Task 5<br>
**Parallelizable:** Yes (与 Task 6 的组件文件分离)

**先写测试 — `playerStore.test.ts`、`audioStore.test.ts`、`queueStore.test.ts`**

- commit 手动源 override 后，两个 `currentSong` 基准对象和 queue item 的 source/audioUrl 不变；只读 runtime store 能获得当前会话 override。
- song change 清除 override；同歌 pause/resume 和 seek 保留 override；runtime store 没有 persist middleware/key。
- localStorage 持久化 key 仍是 `player-store`、`audio-store-v4`、`queue-store-v5`、`vibe_source_config_v1`、`mimi_audio_source_settings`；已保存字段集合不新增 runtime attempt、token 或候选 URL。

```ts
expect(usePlayerStore.getState().currentSong).toEqual(originalPlayerSong);
expect(useQueueStore.getState().queue).toEqual(originalQueue);
expect(usePlaybackRuntimeStore.getState().sessionSourceOverride?.audioUrl).toBe(candidate.url);
```

- [ ] **Step 1: 写 RED 持久化/会话边界测试并运行**：

```bash
npm run test -- --run src/store/playerStore.test.ts src/store/audioStore.test.ts src/store/queueStore.test.ts src/store/playbackRuntimeStore.test.ts
```

预期：override lifecycle 或序列化边界断言先失败。
- [ ] **Step 2: 只修正 runtime 生命周期或测试夹具**，不改已有 storage keys、version、queue schema、partialize selection；若运行时类型被误纳入 persist，移回 `playbackRuntimeStore` 的非持久状态。
- [ ] **Step 3: 复跑相同命令并提交**：`test(audio): protect source switch persistence boundaries`。

### Task 8: 全面验证、文档和浏览器实播验收

**状态**
- [ ] 任务完成

**Dependencies:** Task 6, Task 7<br>
**Parallelizable:** No (最终验证覆盖完整链路，必须在所有改动集成后执行)

- [ ] **Step 1: 运行集中回归**：

```bash
npm run test -- --run src/services/SourceResolutionPolicy.test.ts src/services/MultiSourceResolver.test.ts src/services/platformLoginGatekeeper.test.ts src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.test.ts src/lib/audio/PlaybackClock.test.ts src/services/SourceSwitchCoordinator.test.ts src/lib/audio/CrossfadeMixer.test.ts src/hooks/useAudioPlayer.source-switch.test.tsx src/hooks/useAudioPlayer.test.ts src/components/player/AudioSourceManagerModal.test.tsx src/components/sources/tabs/SourceMatrixTab.test.tsx src/components/sources/tabs/SourceMatrixTab.states.test.tsx src/store/playerStore.test.ts src/store/audioStore.test.ts src/store/queueStore.test.ts
```

预期：全部列出的切源链路、既有播放时钟、候选、设置和持久化测试通过。
- [ ] **Step 2: 运行全量 Vitest**：`npm run test -- --run`。记录退出码和失败文件；若是本分支前已存在的失败，按失败文件/基线 commit 比对，不能写成全绿。
- [ ] **Step 3: 检查格式和改动文件 lint**：

```bash
npx prettier --check src/services/SourceResolutionPolicy.ts src/services/SourceResolutionPolicy.test.ts src/services/MultiSourceResolver.ts src/services/MultiSourceResolver.test.ts src/services/SourceSwitchCoordinator.ts src/services/SourceSwitchCoordinator.test.ts src/lib/audio/playbackStateMachine.ts src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.ts src/store/playbackRuntimeStore.test.ts src/lib/audio/CrossfadeMixer.ts src/lib/audio/CrossfadeMixer.test.ts src/hooks/useAudioPlayer.ts src/hooks/useAudioPlayer.source-switch.test.tsx src/components/player/AudioSourceManagerModal.tsx src/components/player/AudioSourceManagerModal.test.tsx src/components/sources/tabs/SourceMatrixTab.tsx src/components/sources/tabs/SourceMatrixTab.test.tsx docs/nbl/ARCHITECTURE.md docs/nbl/CHANGELOG.md
npx eslint src/services/SourceResolutionPolicy.ts src/services/SourceResolutionPolicy.test.ts src/services/MultiSourceResolver.ts src/services/MultiSourceResolver.test.ts src/services/SourceSwitchCoordinator.ts src/services/SourceSwitchCoordinator.test.ts src/lib/audio/playbackStateMachine.ts src/lib/audio/playbackStateMachine.test.ts src/store/playbackRuntimeStore.ts src/store/playbackRuntimeStore.test.ts src/lib/audio/CrossfadeMixer.ts src/lib/audio/CrossfadeMixer.test.ts src/hooks/useAudioPlayer.ts src/hooks/useAudioPlayer.source-switch.test.tsx src/components/player/AudioSourceManagerModal.tsx src/components/player/AudioSourceManagerModal.test.tsx src/components/sources/tabs/SourceMatrixTab.tsx src/components/sources/tabs/SourceMatrixTab.test.tsx
```

仓库有已知 lint 存量；逐条记录目标文件的既有告警，新增错误必须修复。之后依次运行 `npm run build`、`npx tsc --noEmit`，避免并行 build/tsc 争用 `.next` 生成类型。
- [ ] **Step 4: 3025 浏览器验收**。先确认当前服务 PID/工作目录，再启动或重启当前分支服务并打开 `http://127.0.0.1:3025/`。使用真实可播曲目验证：播放切源保持时间连续；暂停切源仍暂停；准备期间 seek 后按新时间提交；目标播放失败后旧源继续；快速切多个候选只提交最后一个；切歌/关弹窗使旧 attempt 失效；设置优先级/质量变更不会中断当前源、下一次解析读取新配置；刷新后临时 override 不出现在存储或队列。检查 console/network 不泄漏完整签名 URL。
- [ ] **Step 5: 分层记录证据**。分别报告单测、全量测试、lint、build/TSC、浏览器媒体事件和真实音源播放；缺少可用账号/真实音源时把相应运行时证据记为“未执行/未验证”。
- [ ] **Step 6: 更新文档**：在 `docs/nbl/ARCHITECTURE.md` 记录 policy snapshot、attempt ownership、会话 override 和 playback clock 交接；在 `docs/nbl/CHANGELOG.md` 记录完成后的用户可见变化；更新 `docs/nbl/plans/INDEX.md` 计划状态。
- [ ] **Step 7: 完成分支 review**。检查受保护视图 diff 为空、持久化 key/schema 无变化、无签名 URL/log 泄漏；提交所有修改后，按项目 Git 流程合并并在 `master` 再跑集中测试和构建。不得推送或创建 PR，除非用户之后明确要求。

## 最终验收清单

- [ ] 候选、自动解析和自动播放恢复使用同一策略快照；用户点选候选不被自动静默替换。
- [ ] disable/login/mode/quality/priority/LX script 规则一致；配置更改仅影响后续解析。
- [ ] candidate empty/error/partial 不混淆；无空 URL 本地伪候选；指标和音质描述真实。
- [ ] 双 deck 期间只有旧 deck 写时钟；目标 deck 有真实 playing/暂停态 seek 确认后才提交。
- [ ] 快速选择、seek、pause/play、曲目切换、弹窗关闭、超时与迟到事件都遵守 generation 所有权。
- [ ] 失败保留旧活动 deck、进度与最新播放意图；UI 展示失败阶段和恢复入口。
- [ ] override 不写入 `player-store`、`audio-store-v4` 或 `queue-store-v5`，页面刷新不带入临时 URL。
- [ ] Protected V7/Home/fullscreen lyrics 核心视图 diff 为空。
- [ ] 单测、浏览器媒体事件和真实可播源结果分别记录，证据边界清楚。

---
**Execution Mode:** parallel
