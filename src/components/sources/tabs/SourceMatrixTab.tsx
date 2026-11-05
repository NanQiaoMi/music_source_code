"use client";

import { useState, useCallback } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { RefreshCw, Zap, ScrollText, Lock } from "lucide-react";
import { useSourceConfigStore, isSourceUsable } from "@/store/sourceConfigStore";
import { useUserAccountStore, isPlatformLoggedIn, PlatformType } from "@/store/userAccountStore";
import { QualityTier, SingleSourceConfig } from "@/types/sourceConfig";
import type { MusicSourceId } from "@/types/sourceConfig";
import {
  ErrorBanner,
  SettingSection,
  SettingRow,
  SourceHealthSummary,
  type HealthRow,
  type StatusKind,
} from "@/components/ui/settings";
import { EmptyState, LoadingSkeleton } from "@/components/shared/Glass";

const QUALITY_OPTIONS: { value: QualityTier; label: string; tag: string }[] = [
  { value: "auto", label: "自适应最高 (Auto)", tag: "AUTO" },
  { value: "hires", label: "母带 Hi-Res / DSD", tag: "HI-RES" },
  { value: "flac", label: "无损 FLAC (96k/24bit)", tag: "FLAC" },
  { value: "320k", label: "极高品 320kbps", tag: "320K" },
  { value: "128k", label: "标准 128kbps (省流)", tag: "128K" },
];

/** 需要登录后才能解码的平台 */
const OFFICIAL_IDS: MusicSourceId[] = ["netease", "qq", "kugou", "kuwo", "qishui"];
/** 本地母带与洛雪自定义脚本，无需平台登录 */
const EXTENDED_IDS: MusicSourceId[] = ["local", "lx_custom"];

interface SourceMatrixTabProps {
  sourceList: SingleSourceConfig[];
  isDiagnosing: boolean;
  onRunDiagnose: () => void;
  /** 上游配置拉取中。缺省（undefined）时保持原有渲染，由外壳 Task 10 接线。 */
  loading?: boolean;
  /** 拉取失败文案。缺省时不渲染错误态。 */
  error?: string | null;
  /** 错误态「重试」回调。缺省时按钮仍渲染但为空操作。 */
  onRetry?: () => void;
}

export function SourceMatrixTab({
  sourceList,
  isDiagnosing,
  onRunDiagnose,
  loading,
  error,
  onRetry,
}: SourceMatrixTabProps) {
  const shouldReduceMotion = useReducedMotion() ?? false;
  const {
    resolutionMode,
    setResolutionMode,
    toggleSource,
    setSourceQuality,
    setSourcePriority,
    setSourceConfig,
    resetToDefaults,
  } = useSourceConfigStore();

  /** 同一时刻只展开一行：描述、登录入口与配置表单都收在这里面 */
  const [expandedId, setExpandedId] = useState<MusicSourceId | null>(null);

  // 非阻断错误横幅：同步失败时挂在正常内容上方，不再整块替换列表
  // （本地 store 里本就有的音源数据应当照常显示，仅额外提示上游故障）。
  const errorBanner = error ? (
    <ErrorBanner message={error} onRetry={onRetry}>
      <button
        type="button"
        onClick={resetToDefaults}
        className="h-7 px-3 rounded-full bg-white/[0.06] hover:bg-white/10 text-[12px] text-white/70 transition-colors"
      >
        恢复默认
      </button>
    </ErrorBanner>
  ) : null;

  const handleCustomApiBlur = useCallback(
    (id: MusicSourceId, rawVal: string) => {
      const trimmed = rawVal.trim();
      if (!trimmed) {
        setSourceConfig(id, { customApiBase: "" });
        return;
      }
      if (!trimmed.startsWith("http://") && !trimmed.startsWith("https://")) {
        const isLocal =
          /^localhost(:\d+)?(\/|$)/i.test(trimmed) ||
          /^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}(:\d+)?(\/|$)/.test(trimmed);
        const completed = (isLocal ? "http://" : "https://") + trimmed;
        setSourceConfig(id, { customApiBase: completed });
      }
    },
    [setSourceConfig]
  );

  // 三态分派（优先级 loading > 横幅 + （空态 | 正常内容））。
  // 错误不再阻断：横幅可与空态或正常矩阵同时出现。
  if (loading) {
    return (
      <div data-skeleton="true" className="space-y-3">
        <LoadingSkeleton count={4} variant="card" />
      </div>
    );
  }

  if (sourceList.length === 0) {
    return (
      <>
        {errorBanner}
        <EmptyState
          title="还没有可用音源"
          description="导入或恢复默认配置后即可管理 7 大平台通道"
          actionLabel="恢复默认"
          onAction={resetToDefaults}
        />
      </>
    );
  }

  const sourceById = new Map(sourceList.map((src) => [src.id, src]));

  const statusOf = (src: SingleSourceConfig): StatusKind => {
    if (!isSourceUsable(src.id)) return "idle";
    switch (src.health?.status) {
      case "normal":
        return "ok";
      case "degraded":
        return "warn";
      case "error":
        return "error";
      default:
        return "idle";
    }
  };

  const renderRow = (id: MusicSourceId) => {
    const src = sourceById.get(id);
    if (!src) return null;

    const isNetwork = id !== "local" && id !== "lx_custom";
    const isLogged = isNetwork ? isPlatformLoggedIn(id) : true;
    const isEnabled = src.enabled && isLogged;
    const expanded = expandedId === id;
    const latencyMs = src.health && src.health.latencyMs > 0 ? src.health.latencyMs : undefined;

    const openLogin = () => {
      // 未登录时点击开关 / 登录入口自动定向打开登录弹窗
      useUserAccountStore.getState().setActivePlatform(id as PlatformType);
      useUserAccountStore.getState().setIsAccountModalOpen(true);
    };

    const handleToggle = () => {
      if (isNetwork && !isLogged) {
        openLogin();
        return;
      }
      toggleSource(id);
    };

    return (
      <SettingRow
        key={id}
        title={src.name}
        badge={!isLogged ? "需登录" : undefined}
        status={statusOf(src)}
        latencyMs={latencyMs}
        description={src.description}
        control={
          <button
            type="button"
            onClick={handleToggle}
            aria-label={`${src.name} 开关`}
            className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
              isEnabled ? "bg-cyan-500" : "bg-white/15"
            }`}
          >
            <motion.div
              layout={!shouldReduceMotion}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 500, damping: 30 }
              }
              className={`w-4 h-4 rounded-full bg-white absolute top-1 shadow-md ${
                isEnabled ? "right-1" : "left-1"
              }`}
            />
          </button>
        }
        expandable
        expanded={expanded}
        onToggle={() => setExpandedId((prev) => (prev === id ? null : id))}
      >
        {/* 以下全部只在展开态渲染，保证默认态每行等高 */}
        <p className="text-[12px] leading-relaxed text-white/50 mb-3">{src.description}</p>

        {!isLogged && (
          <div className="flex items-center gap-2 mb-3">
            <button
              type="button"
              onClick={openLogin}
              className="px-2.5 py-1 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 text-[11px] font-medium border border-cyan-400/25 transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Lock className="w-3 h-3 text-cyan-400" />
              <span>去登录账号</span>
            </button>
          </div>
        )}

        {isEnabled && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-white/10 text-xs">
            <div>
              <label className="text-[10px] text-white/40 block mb-1">音质偏好</label>
              <select
                value={src.qualityPreference}
                onChange={(e) => setSourceQuality(src.id, e.target.value as QualityTier)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-white text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/80 focus-visible:border-cyan-300/50 cursor-pointer"
              >
                {QUALITY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value} className="bg-[#121626]">
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-white/40 block mb-1">抢答优先级 (1-10)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={src.priority}
                onChange={(e) => setSourcePriority(src.id, parseInt(e.target.value, 10) || 1)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-white text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/80 focus-visible:border-cyan-300/50"
              />
            </div>

            <div className="col-span-1 sm:col-span-2">
              <label className="text-[10px] text-white/40 block mb-1">
                自定义镜像 / 反代 API 基址 (可选)
              </label>
              <input
                type="text"
                placeholder="留空使用默认服务端代理 (如 https://proxy.music.com)"
                value={src.customApiBase}
                onChange={(e) => setSourceConfig(src.id, { customApiBase: e.target.value })}
                onBlur={(e) => handleCustomApiBlur(src.id, e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-white text-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/80 focus-visible:border-cyan-300/50 placeholder-white/25"
              />
            </div>
          </div>
        )}
      </SettingRow>
    );
  };

  /** 顶部健康摘要的数据源：与卡片行共用 statusOf，避免两套状态映射口径不一致 */
  const healthRows: HealthRow[] = sourceList.map((src) => ({
    id: src.id,
    name: src.name,
    status: statusOf(src),
    latencyMs:
      src.health.status === "untested" || !src.health.lastChecked ? null : src.health.latencyMs,
  }));

  return (
    <>
      {errorBanner}
      <SourceHealthSummary
        sources={healthRows}
        isDiagnosing={isDiagnosing}
        onRunDiagnose={onRunDiagnose}
      />

      {/* 音源矩阵控制台 */}
      <div className="space-y-5">
        {/* 解析链路通道选择器 */}
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-sm">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/10 border border-cyan-400/20 flex items-center justify-center shrink-0">
                <Zap className="w-3.5 h-3.5 text-cyan-400" />
              </div>
              <span className="text-sm font-semibold text-white tracking-tight">
                核心播放链路模式
              </span>
            </div>
            <p className="text-xs text-white/50 mt-1">选择歌曲播放时的底层音源嗅探与解析策略</p>
          </div>

          <div
            role="radiogroup"
            aria-label="核心播放链路模式"
            className="relative flex items-center bg-black/40 border border-white/10 p-1 rounded-2xl shrink-0 gap-1 w-full md:w-auto"
          >
            <button
              type="button"
              role="radio"
              aria-checked={resolutionMode === "hybrid_racing"}
              onClick={() => setResolutionMode("hybrid_racing")}
              className={`relative flex-1 md:flex-none px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 min-h-[36px] ${
                resolutionMode === "hybrid_racing"
                  ? "text-cyan-300 font-medium"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {resolutionMode === "hybrid_racing" && (
                <motion.div
                  layoutId="activeChannelMode"
                  className="absolute inset-0 rounded-xl bg-cyan-500/15 border border-cyan-400/30 shadow-sm pointer-events-none"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 450, damping: 35 }
                  }
                />
              )}
              <Zap className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">通道一：全网智能聚合竞速</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={resolutionMode === "lx_only"}
              onClick={() => setResolutionMode("lx_only")}
              className={`relative flex-1 md:flex-none px-3.5 py-1.5 rounded-xl text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 min-h-[36px] ${
                resolutionMode === "lx_only"
                  ? "text-cyan-300 font-medium"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {resolutionMode === "lx_only" && (
                <motion.div
                  layoutId="activeChannelMode"
                  className="absolute inset-0 rounded-xl bg-cyan-500/15 border border-cyan-400/30 shadow-sm pointer-events-none"
                  transition={
                    shouldReduceMotion
                      ? { duration: 0 }
                      : { type: "spring", stiffness: 450, damping: 35 }
                  }
                />
              )}
              <ScrollText className="relative z-10 w-3.5 h-3.5" />
              <span className="relative z-10">通道二：纯粹落雪音源专属</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-white/50 font-medium">
            已启用 {sourceList.filter((s) => s.enabled).length} / {sourceList.length} 个音源通道
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onRunDiagnose}
              disabled={isDiagnosing}
              className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <RefreshCw className={`w-3 h-3 ${isDiagnosing ? "animate-spin" : ""}`} />
              <span>实时测速</span>
            </button>
          </div>
        </div>

        <SettingSection
          title="官方音源"
          description="需要登录后才能解码的平台"
          action={
            resolutionMode === "lx_only" ? (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-white/[0.06] text-white/50 border border-white/10">
                当前通道已旁路（纯落雪优先）
              </span>
            ) : null
          }
        >
          <div className={resolutionMode === "lx_only" ? "opacity-60 transition-opacity" : ""}>
            {OFFICIAL_IDS.map(renderRow)}
          </div>
        </SettingSection>

        <SettingSection title="扩展" description="本地母带与洛雪自定义脚本">
          {EXTENDED_IDS.map(renderRow)}
        </SettingSection>
      </div>
    </>
  );
}
