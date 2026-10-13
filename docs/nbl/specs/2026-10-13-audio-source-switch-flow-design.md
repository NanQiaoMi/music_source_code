# 音源配置与当前曲目切源链路设计

> - 状态：用户已批准；详细实施计划已就绪
> - 日期：2026-10-13
> - 基线：`02615a9`（从本地稳定分支 `master` 建立文档 worktree）
> - 工作分支：`docs/audio-source-switch-flow`
> - 需求来源：用户要求梳理并优化全局音源管理到当前曲目切源的完整链路；完成六轮交互确认

## 1. 目标与范围

把音源启用、登录门禁、优先级、音质偏好和解析模式，统一接到候选源列表、自动解析、手动切源及播放失败恢复。手动切源采用“先准备、后提交”的事务：旧源在新源可用前继续承担播放，新源定位到当前进度并经当前播放请求确认后才成为活动源；失败时回到旧源并保留播放意图。

本设计包含：

- 设置中的全局音源配置入口：`SourceManagementModal` / `SourceMatrixTab`。
- 当前曲目的候选列表与手动切源入口：`AudioSourceManagerModal`。
- 解析服务、播放 hook、播放运行时状态及主/副媒体 deck 的协调。
- 候选源与切换过程的加载、成功、错误、取消和重试反馈。

不重做 Home View、V7 Player View 或全屏歌词核心视图；不改队列持久化内容；不新增外部依赖；不改变现有 `localStorage` 键或曲目持久化格式。

## 2. 已确认的产品要求

| 项目 | 已确认行为 |
| --- | --- |
| 覆盖范围 | 贯通全局源配置、当前曲目候选和实际媒体播放。 |
| 全局配置生效 | 只影响之后发起的解析或切歌；当前活动音源继续稳定播放。 |
| 手动切源连续性 | 保留当前播放/暂停意图和时间点；新源准备、定位后再提交。不同版本的有效时长或 seek 能力不同，应限制进度或安全回滚。 |
| 切源失败 | 回滚旧音源，保留进度与播放态，说明失败阶段并提供重试/另选入口。 |
| 手动选择范围 | 只对当前播放会话有效；不改全局优先级、音质偏好或持久队列。 |
| 并发请求 | 最新选择优先；曲目变化、弹窗关闭时取消或忽略未提交请求。 |

切源期间用户仍可播放或暂停。后续操作代表最新播放意图；提交时按最新意图处理，不能恢复过期的“自动播放”快照。

## 3. 当前实现与可验证事实

以下是静态代码事实，不表示已经在浏览器中复现了所有播放故障。

| 观察 | 代码位置 | 设计影响 |
| --- | --- | --- |
| 音源矩阵配置包含每源 enabled、qualityPreference、priority 和 resolutionMode；播放器音源偏好另有 sourcePriority、preferredQuality、autoTrialFallback。 | `src/store/sourceConfigStore.ts`、`src/store/audioSourceStore.ts` | 必须定义唯一的有效策略与旧设置兼容优先级，避免设置 UI 与播放解析各用一套值。 |
| `resolvePlayableAudio` 读取解析模式，候选发现与自动解析的源过滤、排序路径不同；播放解析的 provider race 使用固定调用顺序，未统一体现矩阵优先级/音质。 | `src/services/MultiSourceResolver.ts` | 候选、自动解析、恢复流程须由同一策略筛选和排序。 |
| 候选发现只检查部分平台登录态；缺少候选时会生成 `url: ""` 的本地占位项。 | `MultiSourceResolver.getAvailableSourceCandidates` | 禁用源、未启用的 LX、自定义/本地源及无可播放项必须有明确规则；空 URL 不得被当成可切换候选。 |
| 切源处理器直接写 audioStore 和 playerStore、强制设置播放意图为 true，并立即提示成功。 | `src/components/player/AudioSourceManagerModal.tsx` | UI 不能直接更改两个播放 store 并声称成功；应调用单一切源命令并订阅其状态。 |
| 播放 hook 用 `source + audioUrl` 识别新媒体源；源 key 变化会走 reload 并将当前时间复位到 0。 | `src/hooks/useAudioPlayer.ts` | 同曲换源需要保留旧 deck，并通过备用 deck 定位后提交。 |
| “搜索更优母带”在 await 后使用闭包中的旧曲目，没有足够的当前曲目/请求代次检查。 | `AudioSourceManagerModal.handleSearchBetterMaster` | 异步结果需绑定曲目身份、策略快照与请求代次，旧结果不能覆盖新选择。 |
| 当前候选高亮可仅凭 source 相同判定；部分延迟/大小信息是固定展示值。 | `AudioSourceManagerModal.tsx` 候选列表 | 用有效候选身份匹配当前源；没有真实测量时展示“未知”，不冒充实时指标。 |
| playerStore 和 audioStore 持久化当前歌曲；queueStore 也单独持久化队列。 | `src/store/playerStore.ts`、`src/store/audioStore.ts`、`src/store/queueStore.ts` | 会话级手动选择应放在非持久化运行时覆盖状态，不能将临时 URL 写进当前歌曲或队列。 |
| 弹窗测试目前主要覆盖显示、Tab、敲击测速和关闭，未覆盖候选请求、切源确认、失败回滚或过期结果。 | `AudioSourceManagerModal.test.tsx` | 实施计划需补足端到端链路边界测试，不能用弹窗渲染测试代替播放确认。 |

## 4. 目标链路

```mermaid
flowchart LR
  A[全局音源设置] --> B[解析策略快照]
  B --> C[候选发现 / 自动解析]
  C --> D[候选状态与可切换源]
  D --> E[创建会话级切源请求]
  E --> F[备用 deck 加载与定位]
  F --> G{请求仍最新且准备成功?}
  G -->|是| H[真实播放确认 / 暂停态定位确认]
  H --> I[提交活动源并交接时钟]
  G -->|否或失败| J[保留旧 deck、进度和播放意图]
  I --> K[短时音量过渡与界面确认]
```

主流程分为四个边界：

1. **配置 → 策略快照**：把用户设置解析成不可变的本次策略输入。
2. **策略 → 候选/解析结果**：只尝试可用源；候选列表和自动路径保持相同过滤口径。
3. **结果 → 媒体准备**：候选 URL 只是目标，不代表媒体可播；在备用 deck 加载、定位并验证。
4. **媒体确认 → 提交**：仅当前请求可以切换活动 deck、源标记和时钟所有权；失败或过期请求不得写入当前播放状态。

## 5. 配置策略契约

### 5.1 规范读取与持久化兼容

新增一个纯策略适配层，例如 `src/services/SourceResolutionPolicy.ts`，负责读取现有 stores 并生成 `SourcePolicySnapshot`。实现优先复用现有 store，不在组件和 resolver 中分散读取字段。

建议优先级如下：

1. `sourceConfigStore.sources[id].enabled` 与账号登录状态共同决定网络源能否使用；LX 源还必须有启用脚本。
2. 每源 `priority` 决定候选排序和自动回退排序；数值相同使用稳定平台顺序作为 tie-breaker。
3. 每源 `qualityPreference` 优先；值为 `auto` 时才使用旧播放器偏好 `preferredQuality`。若目标音质不存在，允许返回实际可用档位，但必须显示实际档位。
4. `resolutionMode` 控制网络解析分支。`lx_only` 只允许启用的 LX 脚本参与网络解析；已缓存/导入/本地文件的直接播放不受网络解析模式影响。
5. 旧 `audioSourceStore.sourcePriority`、`preferredQuality`、`autoTrialFallback` 的持久化字段和 key 继续保留。优先级配置冲突时以音源矩阵逐源 priority 为主，旧顺序仅作为缺失配置的兼容回退；自动试听回退设置只作用于自动路径。
6. 用户在候选列表明确选中的试听源仍显示“试听片段”并按明确选择尝试；不得在提交后悄悄改成另一个源。失败回滚遵循手动切源失败规则。

配置变化只影响之后建立的策略快照。切源/解析请求中途发生配置变化时，本次请求仍使用起始快照；下一次请求读取最新设置。

### 5.2 优先级与延迟边界

- 候选发现可并发发起各合规 provider 请求，但结果展示按有效 priority 排序，避免完成快慢改变列表顺序。
- 自动解析必须让 priority 对结果产生可解释影响，同时保持有界回退：不等待所有 provider 的最慢结果；使用现有 preferred branch budget 作为初始上限，超时后退到下一级可用源。实现计划中需用延迟测试验证最差等待与高优先级来源胜出的规则。
- 除登录、enabled、模式和优先级外，不能从无关来源取得 URL 后再把结果标记成用户指定平台；结果的 source 元数据必须对应真实解析 provider。
- 解析缓存的键必须纳入影响结果的策略维度，或由配置版本明确失效；配置变化后不能命中与当前策略冲突的旧缓存。

## 6. 候选列表契约

候选发现使用以下状态：

| 状态 | 显示与行为 |
| --- | --- |
| `idle` | 尚未查询；不显示“正在探测”。 |
| `loading` | 显示本曲目/策略快照对应的查询状态；允许取消或在曲目变化时自动失效。 |
| `ready` | 展示全部有效候选，实际格式、档位、试听属性与排序原因可见。 |
| `partial` | 至少一个源成功，部分 provider 出错；展示可用项和“部分源探测失败”，允许重试失败源。 |
| `empty` | 请求正常完成但没有有效候选；提供刷新和配置/登录入口。 |
| `error` | 所有尝试的 provider 都失败；展示可理解的重试入口，不与正常空结果混为一类。 |
| `cancelled` | 曲目变更、关闭弹窗或更新查询使旧任务作废；不回写旧列表。 |

候选至少有稳定的 source identity、来源、URL（仅运行时使用）、格式、实际音质、码率（若可得）、试听标记，以及请求/测量耗时（仅真实取得时）。UI 不记录或显示完整 URL；延迟/大小无可靠数据时显示“未知”，不使用固定 `ping`、固定文件大小或“极速”断言。

当前源判断使用活动覆盖源 identity 与实际 URL identity，不只比较平台名。不同 URL 但来源平台相同的候选不能误标成“正在使用”。

本地候选必须先解析到实际的 IndexedDB/local file/cache asset。没有文件时返回 `empty`/不可用原因，不能造出空字符串 URL 的 Local Master 候选。

## 7. 两阶段切源事务

### 7.1 临时状态与所有权

切源 attempt 使用非持久化运行时状态，不放入 `player-store`、`audio-store-v4` 或 `queue-store-v5`。每次 attempt 至少绑定：

- `attemptId` / monotonic generation。
- 曲目身份、当前活动 source identity 和目标候选 identity。
- 当前解析策略快照版本。
- 阶段、开始时间、错误阶段码、seek 目标与当前用户播放意图。

当前媒体播放 request generation 与切源 attempt generation 必须有清晰关系。准备中的新 deck 不得提前夺走旧 deck 的活动时钟所有权，否则旧源继续播放时其媒体事件会被错误当作过期。仅当 attempt 仍是最新并且到达提交条件时，运行时才原子交接活动 deck/source identity。

### 7.2 阶段和提交条件

| 阶段 | 处理 | 允许的后继 |
| --- | --- | --- |
| `preparing` | 保留旧 deck；在备用 deck 设置新源、加载 metadata/可播放数据。 | `seeking`、`failed`、`cancelled` |
| `seeking` | 读取此刻旧 deck 的 currentTime；对目标源执行 seek，并将位置限制在新 duration 范围。 | `confirming`、`failed`、`cancelled` |
| `confirming` | 原来播放时才请求新 deck 播放，并等待当前 attempt 所属 deck/source 的真实 `playing` 事件；原来暂停时等待 `loaded` 与 `seeked`，不调用 play。 | `committing`、`failed`、`cancelled` |
| `committing` | 确认最新 attempt、曲目身份与策略仍有效；交接活动 deck/source override 和播放时钟。 | `committed` |
| `committed` | 更新当前源标签和成功反馈；使用短时 deck 音量过渡清理旧 deck。 | 结束 |
| `failed` | 保持或恢复旧 deck；清理目标 deck 的 ramp/listener/临时 URL；显示失败阶段。 | 用户重试/另选 |
| `cancelled` | 使异步回调失效并清理目标 deck；旧 deck 与用户最新播放意图继续有效。 | 结束 |

“真实播放成功”只对播放中的切源要求 `playing` 事件；用户原来暂停时，候选在媒体 metadata/seek 状态确认后可提交为暂停态，不需要伪造 `playing`。

### 7.3 时间点和用户播放意图

- 旧源在准备新源期间继续播放。为避免网络加载期间使用过期时间点，目标 deck 在即将确认前读取旧 deck 的最新 currentTime，再 seek 到该时刻；同一时间点不可达或 seek 未在限时内确认时，回滚，不从 0:00 悄悄重播。
- 目标源 duration 有效时，seek 时间限制在有效区间；metadata 缺失、duration 非有限值、seekable range 不包含目标时间或 `seeked` 超时时，视为无法保持进度并回滚。
- attempt 开始后新的播放/暂停输入优先。原来播放、期间被用户暂停时，新 deck 不得自动播放；原来暂停、期间被用户明确播放时，按当前用户意图在确认阶段启动。
- 提交成功后，播放时钟从新活动 deck 重新校准。新旧 deck 都有事件期间，只允许当前活动身份写播放进度。

### 7.4 失败回滚与自动恢复隔离

- 手动切源过程把解析失败、网络错误、HTTP 错误、媒体 `error`、解码失败、播放 Promise reject、seek 失败/超时归类到具体 attempt 阶段。
- 准备中的目标 deck 不调用普通当前源 `handlePlayError` 进行跨平台救援；这类静默救援会掩盖用户明确选择的失败。旧 deck 保持实际播放或暂停。
- 播放器正常自动解析/播放故障继续沿用统一 source policy 执行自动回退。手动 attempt rollback 与正常播放 fallback 是两个独立决策路径。
- 目标 deck 已开始播放但 attempt 在交接前被更新选择取消时，只清理属于旧 generation 的 deck/ramp；不能清理被新 attempt 复用的 deck。
- 错误反馈说明阶段和可操作原因；日志可保留 attempt ID、源类型、阶段、耗时和错误类别，不写 Cookie、令牌或完整 stream URL。

## 8. 会话级选择与数据兼容

目前 `currentSong` 会被 playerStore 和 audioStore 持久化，队列也持久化 `source/audioUrl`。若继续把手动候选 URL 写入 `currentSong`，它即使不写 queue，也可能跨刷新留存，违背“当前播放会话”范围。

因此建议新增一个非持久化的活动源覆盖项，按当前曲目身份绑定；播放 hook 使用“基准曲目 + 活动源覆盖”得到 effective playable source，UI 从同一 helper 显示实际平台。基准 Song 和队列数据不因手动切源改写。刷新/新会话时该覆盖消失，恢复规则沿用现有播放器行为和最新全局策略。

保留现有持久化键和对象字段：

- `vibe_source_config_v1`
- `mimi_audio_source_settings`
- `player-store`
- `audio-store-v4`
- `queue-store-v5`

新 attempt、取消 token、候选请求、活动源覆盖和切换阶段全部仅驻留内存，不进入 persist partialize。

## 9. UI 反馈和边界场景

| 场景 | 预期行为 |
| --- | --- |
| 打开候选列表并查询 | 显示当前曲目与查询阶段；旧曲候选不闪现到新曲。 |
| 连点不同候选 | 最新选择接管；旧 URL/媒体事件到达后不能提交。 |
| 曲目切换 | 旧 attempt 取消，不能覆盖新曲或新歌的 playback request。 |
| 关闭弹窗 | 尚未提交的手动 attempt 取消；已提交的真实播放继续，不受弹窗生命周期影响。 |
| 配置在 attempt 中改变 | 活动源不变；attempt 使用捕获的策略快照，下一次 attempt/解析才读新配置。 |
| 手动选择失败 | 旧 source、进度及用户最新播放态保留；允许重试或回候选列表。 |
| 试听候选 | 清楚标记试听；自动回退偏好只控制自动解析，不静默取代显式手动选择。 |
| 高音质不可得 | 显示真实回退档位；不把普通档显示成 Hi-Res。 |
| 网络/鉴权失败 | 区分登录门禁、HTTP/平台失败、媒体解码失败；不打开错误平台登录窗覆盖用户手动切源上下文。 |
| 本地资源缺失 | 候选不可用并说明缺少本地文件；不提交空音源。 |
| 页面后台/媒体事件晚到 | 用 attempt generation 与活动 deck/source identity 忽略过期事件；恢复时从实际媒体元素重读时间。 |

## 10. 文件边界

可能改动的播放/策略文件：

- `src/services/MultiSourceResolver.ts`
- 新增 `src/services/SourceResolutionPolicy.ts`
- 新增 `src/services/SourceSwitchCoordinator.ts` 或非持久化 `src/store/sourceSwitchRuntimeStore.ts`（实施前检查项目现有所有权后选一种，不重复建设）
- `src/store/sourceConfigStore.ts`、`src/store/audioSourceStore.ts`（只做规范读取/兼容适配）
- `src/store/playbackRuntimeStore.ts`
- `src/hooks/useAudioPlayer.ts`
- `src/lib/audio/CrossfadeMixer.ts`（只在现有 deck API 不足以完成当前曲目源切换时最小调整）

可能改动的界面/测试文件：

- `src/components/player/AudioSourceManagerModal.tsx`
- `src/components/sources/tabs/SourceMatrixTab.tsx`
- 对应的 modal/resolver/policy/runtime/hook/mixer 测试。

`src/components/layout/PlayerView.tsx`、Home View、V7 Player View 核心和 `src/components/lyrics/FullscreenLyrics.tsx` 保持不改。若播放运行时集成发现必须越过这些受保护视图才能完成，先停在现有 hook/store/service 边界重新评估，不通过全局 CSS、DOM 注入或隐藏 side effect 绕过规则。

## 11. 验收标准

1. 候选列表、自动解析和普通播放故障恢复使用一致的 enabled/login/mode/quality/priority 策略。
2. 全局配置改变不会更换当前活动音源；后续请求读到新配置，配置缓存不会返回策略冲突结果。
3. 点击切源后旧音源继续承担播放直到目标源准备完毕；播放态只有当前目标的真实 `playing` 事件确认。
4. 播放中切源保持旧源当时的时间点；暂停中切源保持暂停；seek 不可完成则回滚，不从零重播。
5. 手动切源失败时旧源仍处于原用户意图下，进度连续，错误和重试行为明确。
6. 快速连续选择、关闭窗口、切歌、配置更新和过期媒体事件均不能写回陈旧源/曲目状态。
7. 手动源选择只存在于当前内存会话；刷新后不把临时直链带入 player/audio/queue persisted data；全部原存储 key/shape 保持兼容。
8. 没有有效候选时不显示空 URL 伪候选；指标和音质文案只陈述可验证数据。
9. 受保护 V7 视图和全屏歌词核心没有本次代码改动。
10. 单元测试、浏览器媒体事件验证与真实音源播放验证分开记录；没有播放会话时不得宣称真实切源连续性已验证。

## 12. 风险与实施前关注点

- 备用 deck 的媒体事件监听和现有 request generation 交互是主要技术风险；切源准备期必须同时容许旧 deck 继续作为活动源。
- 自动 source priority 与并发抢答存在速度/顺序权衡。设计要求优先级有确定效果且有界；实现时以 `PREFERRED_BUDGET_MS` 为起始预算，测量加载延迟，必要时再调，不新增用户不可理解的多组计时参数。
- 旧 `audioSourceStore.sourcePriority` 与 source matrix 的逐源 `priority` 可能冲突。策略 adapter 需提供可测试的明确 precedence，不删除旧值、不更改持久化 schema。
- 临时直链可能包含签名信息，日志/错误中只保留 source identity 与阶段，不回显完整地址。
- 实际 provider 是否支持目标档位和 seek 依赖服务端和媒体响应；单元测试成功不能替代真实可播放音源验证。

## 13. 设计审阅状态

- 用户已确认上述六项产品边界，并认可“统一解析策略 + 两阶段切源事务”的方向。
- 本文已由用户审阅通过，不代表实现已开始或运行时问题已验证。
- 详细实施计划见 `docs/nbl/plans/2026-10-13-audio-source-switch-flow.md`，其中列明依赖、文件所有权、TDD 步骤、精确验证命令和浏览器/真实音源验收。
