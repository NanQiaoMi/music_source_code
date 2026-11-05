"use client";

import { useState, useCallback } from "react";
import { Download, RotateCcw } from "lucide-react";
import { useSourceConfigStore, PRESET_SCHEMES } from "@/store/sourceConfigStore";
import { ErrorBanner } from "@/components/ui/settings";
import { EmptyState, LoadingSkeleton } from "@/components/shared/Glass";

interface BackupTabProps {
  /** 预设/备份数据拉取中。缺省（undefined）时保持原有渲染，由外壳 Task 10 接线。 */
  loading?: boolean;
  /** 拉取失败文案。缺省时不渲染错误态。 */
  error?: string | null;
  /** 错误态「重试」回调。缺省时按钮仍渲染但为空操作。 */
  onRetry?: () => void;
}

export function BackupTab({ loading, error, onRetry }: BackupTabProps = {}) {
  // 订阅整店以便状态变化时重渲染；动作来自 hook。
  const { activePreset, exportConfigJson, importConfigJson, resetToDefaults, applyPreset } =
    useSourceConfigStore();
  // 音源表直接读当前值：renderToStaticMarkup 下 hook 快照是初始值（getInitialState），
  // 而空态判据必须反映「此刻」的 store，故用 getState 读取，客户端也由上面的订阅保证更新。
  const sources = useSourceConfigStore.getState().sources;

  const [importJsonText, setImportJsonText] = useState("");
  const [importFeedback, setImportFeedback] = useState<string | null>(null);
  const [copyFeedback, setCopyFeedback] = useState(false);

  // Copy JSON config
  const handleCopyConfig = useCallback(() => {
    const json = exportConfigJson();
    navigator.clipboard.writeText(json);
    setCopyFeedback(true);
    setTimeout(() => setCopyFeedback(false), 2000);
  }, [exportConfigJson]);

  // Import JSON config
  const handleImportConfig = useCallback(() => {
    if (!importJsonText.trim()) return;
    const ok = importConfigJson(importJsonText);
    if (ok) {
      setImportFeedback("配置方案导入成功！已应用最新音源设置。");
      setImportJsonText("");
    } else {
      setImportFeedback("JSON 格式错误或缺少必填字段，导入失败。");
    }
  }, [importConfigJson, importJsonText]);

  // 三态分派（优先级 loading > 横幅 + （空态 | 正常）），全部由可选 props / 本组件 sources 推导。
  // 错误不再阻断：横幅可与空态或正常备份面板同时出现。
  if (loading) {
    return (
      <div data-skeleton="true" className="space-y-3">
        <LoadingSkeleton count={4} variant="card" />
      </div>
    );
  }

  const errorBanner = error ? <ErrorBanner message={error} onRetry={onRetry} /> : null;

  if (Object.keys(sources).length === 0) {
    return (
      <>
        {errorBanner}
        <EmptyState
          title="还没有任何可用音源"
          description="恢复默认配置后即可套用预设方案并导出备份"
          actionLabel="恢复默认"
          onAction={resetToDefaults}
        />
      </>
    );
  }

  return (
    <>
      {errorBanner}
      {/* TAB 4: 预设方案与备份 */}
      <div className="space-y-5">
        <div>
          <h3 className="text-sm font-semibold text-white mb-2.5">开箱即用预设方案</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {PRESET_SCHEMES.map((scheme) => {
              const isActive = activePreset === scheme.id;
              const cleanDescription = (scheme.description || "")
                .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
                .trim();

              return (
                <div
                  key={scheme.id}
                  className={`p-4 rounded-2xl border flex flex-col justify-between gap-3.5 transition-all shadow-sm ${
                    isActive
                      ? "bg-cyan-500/10 border-cyan-400/40 shadow-cyan-500/10"
                      : "bg-white/[0.03] hover:bg-white/[0.05] border-white/10"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{scheme.name}</span>
                      {isActive && (
                        <span className="px-1.5 py-0.5 rounded-full text-[10px] font-medium bg-cyan-500/15 text-cyan-300 border border-cyan-400/25">
                          生效中
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-white/50 mt-1 leading-relaxed">
                      {cleanDescription}
                    </p>
                  </div>
                  <button
                    onClick={() => applyPreset(scheme.id)}
                    className={`w-full py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                      isActive
                        ? "bg-cyan-500 text-black font-semibold shadow-sm"
                        : "bg-white/10 hover:bg-white/15 text-white active:scale-95"
                    }`}
                  >
                    {isActive ? "当前使用中" : "应用此方案"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Export & Import */}
        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3.5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h4 className="text-xs font-semibold text-white tracking-tight">
                配置备份与导入导出
              </h4>
              <p className="text-[11px] text-white/50 mt-0.5">
                支持将当前 7 大音源配置方案导出为 JSON 备份
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={handleCopyConfig}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-white/80 border border-white/10 text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer shadow-sm"
              >
                <Download className="w-3.5 h-3.5 text-cyan-400" />
                <span>{copyFeedback ? "已复制到剪贴板！" : "一键导出 JSON"}</span>
              </button>
              <button
                onClick={resetToDefaults}
                className="px-3 py-1.5 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>恢复出厂设置</span>
              </button>
            </div>
          </div>

          <div>
            <textarea
              rows={3}
              placeholder="粘贴外部 JSON 配置文件并点击导入..."
              value={importJsonText}
              onChange={(e) => setImportJsonText(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl p-2.5 font-mono text-[11px] text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/80 focus-visible:border-cyan-300/50 placeholder-white/30"
            />
            <div className="flex items-center justify-between mt-2">
              <span className="text-xs text-cyan-300">{importFeedback}</span>
              <button
                onClick={handleImportConfig}
                disabled={!importJsonText.trim()}
                className="px-3.5 py-1.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-black font-semibold text-xs disabled:opacity-40 cursor-pointer transition-all active:scale-95 shadow-sm"
              >
                导入并应用配置
              </button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
