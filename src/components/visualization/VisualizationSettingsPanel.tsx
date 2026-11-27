"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useVisualizationStore } from "@/store/visualizationStore";
import { useStatsAchievementsStore } from "@/store/statsAchievementsStore";
import { Settings, X, Save, Trash2, Sparkles } from "lucide-react";
import {
  HANDWRITTEN_FONT_LABELS,
  HANDWRITTEN_PALETTES,
} from "@/components/visualization/effects/handwrittenPalette";
import { SIGNAL_SCENE_NAMES } from "@/components/visualization/effects/kiroSignalMotion";
import { COSMIC_SCENE_NAMES } from "@/components/visualization/effects/kiroCosmicVoyage";
import { COLLAGE_SCENE_NAMES } from "@/components/visualization/effects/kiroSunnyCollage";
import { HOLO_SCENE_NAMES } from "@/components/visualization/effects/kiroHoloLyricMV";
import { CHROME_SCENE_NAMES } from "@/components/visualization/effects/kiroChromeTribal";
import { CINEMA_SCENE_NAMES } from "@/components/visualization/effects/kiroCinemaShowcase";
import {
  ARK_STYLE_MODE_NAMES,
  ARK_THEME_NAMES,
} from "@/components/visualization/effects/arknightsKineticCanvas";

interface VisualizationSettingsPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

const SettingSlider = ({
  label,
  value,
  min,
  max,
  step,
  onChange,
  onTrackUsage,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  onTrackUsage?: () => void;
}) => {
  const progress = ((value - min) / (max - min)) * 100;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm text-white/80">{label}</label>
        <span className="text-xs text-white/40 font-mono tabular-nums bg-white/5 px-2 py-0.5 rounded-md">
          {typeof value === "number" ? (Number.isInteger(step) ? value : value.toFixed(1)) : value}
        </span>
      </div>
      <div className="relative">
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          onChange={(e) => {
            onChange(parseFloat(e.target.value));
            onTrackUsage?.();
          }}
          className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-transparent relative z-10"
          style={{
            background: `linear-gradient(to right, rgba(236,72,153,0.8) ${progress}%, rgba(255,255,255,0.1) ${progress}%)`,
          }}
        />
      </div>
    </div>
  );
};

export function VisualizationSettingsPanel({ isOpen, onClose }: VisualizationSettingsPanelProps) {
  const {
    currentEffect,
    effectSettings,
    updateEffectSettings,
    savePreset,
    presets,
    loadPreset,
    deletePreset,
    currentPresetId,
  } = useVisualizationStore();
  const reportUsage = useStatsAchievementsStore((state) => state.reportProToolsUsage);
  const [presetName, setPresetName] = useState("");
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  if (!isOpen) return null;

  const handleSavePreset = () => {
    if (presetName.trim()) {
      savePreset(presetName.trim());
      reportUsage("save_preset");
      setPresetName("");
      setShowSaveDialog(false);
    }
  };

  const effectLabels: Record<string, string> = {
    orientalLandscape: "青绿千里",
    cinematicOrientalInk: "千里江山",
    cinematicSilkAurora: "流金丝绸",
    spatialMesh: "流光幻境",
    cyberpunkParticles: "神经之网",
    organicFluid: "生命流体",
    auroraWave: "极光幻影",
    spectrumRing: "频谱奇点",
    nebulaField: "星海漫游",
    vinylGroove: "量子空间",
    cyberMatrix: "赛博矩阵",
    prismPulse: "棱镜脉冲",
    cinematicLyricDrift: "温光浮字",
    animeHandwrittenMV: "动漫手书 MV",
    kiroSignalMotion: "AE 动力矩阵",
    kiroCosmicVoyage: "星海铬金",
    kiroSunnyCollage: "阳光拼贴",
    kiroHoloLyricMV: "全息恋人 MV",
    kiroChromeTribal: "部落铬金",
    kiroCinemaShowcase: "影院展映台",
    arknightsKineticCanvas: "泰拉无限画布",
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, x: 300 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: 300 }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
        className="absolute right-0 top-0 bottom-0 w-[340px] bg-black/70 backdrop-blur-[40px] border-l border-white/10 z-50 flex flex-col"
      >
        {/* Header */}
        <div className="p-5 flex items-center justify-between border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-emerald-500 via-teal-600 to-amber-500 flex items-center justify-center">
              <Settings className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">可视化设置</h2>
              <p className="text-[10px] text-white/40">
                {effectLabels[currentEffect] || currentEffect}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center hover:bg-white/15 transition-all"
          >
            <X className="w-4 h-4 text-white/70" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 space-y-6 min-h-0">
          {/* Effect Params */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3 h-3" /> 效果参数
            </h3>

            {currentEffect === "orientalLandscape" && (
              <div className="space-y-4">
                <SettingSlider
                  label="丁达尔神光穿透度"
                  value={effectSettings.orientalLandscape?.lightRays ?? 1.0}
                  min={0.0}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("orientalLandscape", { lightRays: v })}
                />
                <SettingSlider
                  label="远山呼吸律动感"
                  value={effectSettings.orientalLandscape?.mountainBreath ?? 1.0}
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("orientalLandscape", { mountainBreath: v })}
                />
                <SettingSlider
                  label="水镜涟漪灵敏度"
                  value={effectSettings.orientalLandscape?.waterRipple ?? 1.0}
                  min={0.0}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("orientalLandscape", { waterRipple: v })}
                />
                <SettingSlider
                  label="锦绫金丝辉光"
                  value={effectSettings.orientalLandscape?.goldGlow ?? 1.2}
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("orientalLandscape", { goldGlow: v })}
                />
                <SettingSlider
                  label="电影胶片暗角"
                  value={effectSettings.orientalLandscape?.filmVignette ?? 0.65}
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  onChange={(v) => updateEffectSettings("orientalLandscape", { filmVignette: v })}
                />
              </div>
            )}

            {currentEffect === "cinematicOrientalInk" && (
              <div className="space-y-4">
                <SettingSlider
                  label="丁达尔体积光强度"
                  value={effectSettings.cinematicOrientalInk?.godraysIntensity ?? 1.2}
                  min={0.0}
                  max={2.5}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicOrientalInk", { godraysIntensity: v })
                  }
                />
                <SettingSlider
                  label="金箔微粒密度"
                  value={effectSettings.cinematicOrientalInk?.particleCount ?? 450}
                  min={100}
                  max={900}
                  step={50}
                  onChange={(v) =>
                    updateEffectSettings("cinematicOrientalInk", { particleCount: v })
                  }
                />
                <SettingSlider
                  label="水墨流动速率"
                  value={effectSettings.cinematicOrientalInk?.inkFlowSpeed ?? 1.0}
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicOrientalInk", { inkFlowSpeed: v })
                  }
                />
                <SettingSlider
                  label="电影呼吸暗角"
                  value={effectSettings.cinematicOrientalInk?.filmVignette ?? 0.65}
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  onChange={(v) =>
                    updateEffectSettings("cinematicOrientalInk", { filmVignette: v })
                  }
                />
                <SettingSlider
                  label="东方调色方案 (0青绿 1水墨 2暮霞)"
                  value={effectSettings.cinematicOrientalInk?.colorScheme ?? 0}
                  min={0}
                  max={2}
                  step={1}
                  onChange={(v) => updateEffectSettings("cinematicOrientalInk", { colorScheme: v })}
                />
              </div>
            )}

            {currentEffect === "cinematicSilkAurora" && (
              <div className="space-y-4">
                <SettingSlider
                  label="丝绸流体层数"
                  value={effectSettings.cinematicSilkAurora?.silkCount ?? 6}
                  min={3}
                  max={8}
                  step={1}
                  onChange={(v) => updateEffectSettings("cinematicSilkAurora", { silkCount: v })}
                />
                <SettingSlider
                  label="流体涌动速率"
                  value={effectSettings.cinematicSilkAurora?.flowSpeed ?? 1.0}
                  min={0.2}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cinematicSilkAurora", { flowSpeed: v })}
                />
                <SettingSlider
                  label="次表面辉光强度"
                  value={effectSettings.cinematicSilkAurora?.glowIntensity ?? 1.2}
                  min={0.5}
                  max={2.2}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicSilkAurora", { glowIntensity: v })
                  }
                />
                <SettingSlider
                  label="大光圈光斑密度"
                  value={effectSettings.cinematicSilkAurora?.bokehDensity ?? 1.0}
                  min={0.3}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cinematicSilkAurora", { bokehDensity: v })}
                />
                <SettingSlider
                  label="逸散流萤微火数量"
                  value={effectSettings.cinematicSilkAurora?.firefliesCount ?? 25}
                  min={10}
                  max={50}
                  step={5}
                  onChange={(v) =>
                    updateEffectSettings("cinematicSilkAurora", { firefliesCount: v })
                  }
                />
                <SettingSlider
                  label="电影体积光束强度"
                  value={effectSettings.cinematicSilkAurora?.godRaysIntensity ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicSilkAurora", { godRaysIntensity: v })
                  }
                />
                <SettingSlider
                  label="3D 空间纵深跨度"
                  value={effectSettings.cinematicSilkAurora?.spatialDepth ?? 1.2}
                  min={0.5}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cinematicSilkAurora", { spatialDepth: v })}
                />
                <SettingSlider
                  label="宽银幕变形耀斑"
                  value={effectSettings.cinematicSilkAurora?.anamorphicFlare ?? 1.0}
                  min={0.0}
                  max={2.5}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicSilkAurora", { anamorphicFlare: v })
                  }
                />
              </div>
            )}

            {currentEffect === "spatialMesh" && (
              <div className="space-y-4">
                <SettingSlider
                  label="流体模糊强度"
                  value={effectSettings.spatialMesh.blurIntensity}
                  min={10}
                  max={200}
                  step={5}
                  onChange={(v) => updateEffectSettings("spatialMesh", { blurIntensity: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
                <SettingSlider
                  label="呼吸速度"
                  value={effectSettings.spatialMesh.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spatialMesh", { speed: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
                <SettingSlider
                  label="色彩强度"
                  value={effectSettings.spatialMesh.colorIntensity}
                  min={0.1}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spatialMesh", { colorIntensity: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
              </div>
            )}

            {currentEffect === "cyberpunkParticles" && (
              <div className="space-y-4">
                <SettingSlider
                  label="星尘微粒数量"
                  value={effectSettings.cyberpunkParticles.particleCount}
                  min={200}
                  max={1800}
                  step={50}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { particleCount: v })}
                />
                <SettingSlider
                  label="神经元尺寸"
                  value={effectSettings.cyberpunkParticles.particleSize}
                  min={0.5}
                  max={6.0}
                  step={0.2}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { particleSize: v })}
                />
                <SettingSlider
                  label="星系演化速度"
                  value={effectSettings.cyberpunkParticles.speed}
                  min={0.2}
                  max={4.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { speed: v })}
                />
                <SettingSlider
                  label="引力透镜强度"
                  value={effectSettings.cyberpunkParticles.gravityLens ?? 1.0}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { gravityLens: v })}
                />
                <SettingSlider
                  label="动作电位流光速度"
                  value={effectSettings.cyberpunkParticles.pulseSpeed ?? 1.2}
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { pulseSpeed: v })}
                />
                <SettingSlider
                  label="吸积盘自转率"
                  value={effectSettings.cyberpunkParticles.accretionSpin ?? 1.0}
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { accretionSpin: v })}
                />
                <SettingSlider
                  label="焦外散景光斑强度"
                  value={effectSettings.cyberpunkParticles.bokehAmount ?? 1.0}
                  min={0.0}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { bokehAmount: v })}
                />
                <SettingSlider
                  label="量子辉光强度"
                  value={effectSettings.cyberpunkParticles.glowIntensity}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberpunkParticles", { glowIntensity: v })}
                />
              </div>
            )}

            {currentEffect === "organicFluid" && (
              <div className="space-y-4">
                <SettingSlider
                  label="形态复杂度"
                  value={effectSettings.organicFluid.complexity}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("organicFluid", { complexity: v })}
                />
                <SettingSlider
                  label="演化速度"
                  value={effectSettings.organicFluid.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("organicFluid", { speed: v })}
                />
                <SettingSlider
                  label="色彩偏移"
                  value={effectSettings.organicFluid.colorShift}
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  onChange={(v) => updateEffectSettings("organicFluid", { colorShift: v })}
                />
              </div>
            )}

            {currentEffect === "auroraWave" && (
              <div className="space-y-4">
                <SettingSlider
                  label="流动速度"
                  value={effectSettings.auroraWave.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("auroraWave", { speed: v })}
                />
                <SettingSlider
                  label="色彩强度"
                  value={effectSettings.auroraWave.colorIntensity}
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("auroraWave", { colorIntensity: v })}
                />
                <SettingSlider
                  label="核心复杂度"
                  value={effectSettings.auroraWave.coreComplexity}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("auroraWave", { coreComplexity: v })}
                />
                <SettingSlider
                  label="镜头光晕"
                  value={effectSettings.auroraWave.flareAmount}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("auroraWave", { flareAmount: v })}
                />
                <SettingSlider
                  label="界面细节"
                  value={effectSettings.auroraWave.hudDetail}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("auroraWave", { hudDetail: v })}
                />
              </div>
            )}
            {currentEffect === "spectrumRing" && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label className="text-sm text-white/80 font-medium">光环形态 / Halo Style</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { v: 0, label: "棱镜" },
                      { v: 1, label: "星尘" },
                      { v: 2, label: "液态" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() => updateEffectSettings("spectrumRing", { haloStyle: m.v })}
                        className={`py-2 rounded-lg text-[10px] font-bold uppercase transition-all ${effectSettings.spectrumRing.haloStyle === m.v ? "bg-pink-500/30 text-pink-300 border border-pink-500/40" : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"}`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SettingSlider
                  label="光环层数"
                  value={effectSettings.spectrumRing.ringCount}
                  min={1}
                  max={5}
                  step={1}
                  onChange={(v) => updateEffectSettings("spectrumRing", { ringCount: v })}
                />
                <SettingSlider
                  label="旋转速度"
                  value={effectSettings.spectrumRing.rotationSpeed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spectrumRing", { rotationSpeed: v })}
                />
                <SettingSlider
                  label="频率条宽"
                  value={effectSettings.spectrumRing.barWidth}
                  min={1.0}
                  max={8.0}
                  step={0.5}
                  onChange={(v) => updateEffectSettings("spectrumRing", { barWidth: v })}
                />
                <SettingSlider
                  label="镜头光晕"
                  value={effectSettings.spectrumRing.flareAmount}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spectrumRing", { flareAmount: v })}
                />
                <SettingSlider
                  label="色差强度"
                  value={effectSettings.spectrumRing.chromaticIntensity}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spectrumRing", { chromaticIntensity: v })}
                />
                <SettingSlider
                  label="界面细节"
                  value={effectSettings.spectrumRing.hudDetail}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("spectrumRing", { hudDetail: v })}
                />
                <div className="space-y-2">
                  <label className="text-sm text-white/80">配色方案</label>
                  <div className="flex gap-2">
                    {[
                      { v: 0, label: "彩虹" },
                      { v: 1, label: "冰蓝" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() => updateEffectSettings("spectrumRing", { colorMode: m.v })}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-all ${effectSettings.spectrumRing.colorMode === m.v ? "bg-pink-500/30 text-pink-300 border border-pink-500/40" : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"}`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {currentEffect === "nebulaField" && (
              <div className="space-y-4">
                <SettingSlider
                  label="星星数量"
                  value={effectSettings.nebulaField.starCount}
                  min={200}
                  max={1500}
                  step={50}
                  onChange={(v) => updateEffectSettings("nebulaField", { starCount: v })}
                />
                <SettingSlider
                  label="星云强度"
                  value={effectSettings.nebulaField.nebulaIntensity}
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("nebulaField", { nebulaIntensity: v })}
                />
                <SettingSlider
                  label="漂移速度"
                  value={effectSettings.nebulaField.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("nebulaField", { speed: v })}
                />
                <SettingSlider
                  label="深度感"
                  value={effectSettings.nebulaField.depth}
                  min={0.5}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("nebulaField", { depth: v })}
                />
                <SettingSlider
                  label="镜头光晕"
                  value={effectSettings.nebulaField.flareAmount}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("nebulaField", { flareAmount: v })}
                />
                <SettingSlider
                  label="界面细节"
                  value={effectSettings.nebulaField.hudDetail}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("nebulaField", { hudDetail: v })}
                />
              </div>
            )}

            {currentEffect === "vinylGroove" && (
              <div className="space-y-4">
                <SettingSlider
                  label="旋转速度"
                  value={effectSettings.vinylGroove.spinSpeed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("vinylGroove", { spinSpeed: v })}
                />
                <SettingSlider
                  label="核心形变"
                  value={effectSettings.vinylGroove.grooveIntensity}
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("vinylGroove", { grooveIntensity: v })}
                />
                <SettingSlider
                  label="光学效果"
                  value={effectSettings.vinylGroove.opticalComplexity}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("vinylGroove", { opticalComplexity: v })}
                />
                <SettingSlider
                  label="色差强度"
                  value={effectSettings.vinylGroove.chromaticIntensity}
                  min={0.0}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("vinylGroove", { chromaticIntensity: v })}
                />
                <SettingSlider
                  label="整体发光"
                  value={effectSettings.vinylGroove.glowAmount}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("vinylGroove", { glowAmount: v })}
                />
              </div>
            )}

            {currentEffect === "cyberMatrix" && (
              <div className="space-y-4">
                <SettingSlider
                  label="下落速度"
                  value={effectSettings.cyberMatrix.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberMatrix", { speed: v })}
                />
                <SettingSlider
                  label="矩阵密度"
                  value={effectSettings.cyberMatrix.density}
                  min={0.2}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cyberMatrix", { density: v })}
                />
              </div>
            )}

            {currentEffect === "prismPulse" && (
              <div className="space-y-4">
                <SettingSlider
                  label="几何复杂度"
                  value={effectSettings.prismPulse.complexity}
                  min={3}
                  max={12}
                  step={1}
                  onChange={(v) => updateEffectSettings("prismPulse", { complexity: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
                <SettingSlider
                  label="折射强度"
                  value={effectSettings.prismPulse.refraction}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("prismPulse", { refraction: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
                <SettingSlider
                  label="色彩漂移"
                  value={effectSettings.prismPulse.drift}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("prismPulse", { drift: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
                <SettingSlider
                  label="变换速度"
                  value={effectSettings.prismPulse.speed}
                  min={0.1}
                  max={3.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("prismPulse", { speed: v })}
                  onTrackUsage={() => reportUsage("visualizer_config")}
                />
              </div>
            )}

            {currentEffect === "cinematicLyricDrift" && effectSettings.cinematicLyricDrift && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">字体风格</label>
                    <span className="text-xs text-amber-300/80 font-mono bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                      {HANDWRITTEN_FONT_LABELS[
                        Math.round(effectSettings.cinematicLyricDrift.fontStyle || 0)
                      ] || HANDWRITTEN_FONT_LABELS[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={1}
                    value={effectSettings.cinematicLyricDrift.fontStyle || 0}
                    onChange={(e) =>
                      updateEffectSettings("cinematicLyricDrift", {
                        fontStyle: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">色彩风格</label>
                    <span className="text-xs text-white/40 font-mono bg-white/5 px-2 py-0.5 rounded-md">
                      {HANDWRITTEN_PALETTES[
                        Math.round(effectSettings.cinematicLyricDrift.colorScheme || 0)
                      ]?.name || HANDWRITTEN_PALETTES[0]?.name}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    step={1}
                    value={effectSettings.cinematicLyricDrift.colorScheme || 0}
                    onChange={(e) =>
                      updateEffectSettings("cinematicLyricDrift", {
                        colorScheme: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>

                <SettingSlider
                  label="主镜头歌词字号"
                  value={effectSettings.cinematicLyricDrift.heroFontSize ?? 54}
                  min={36}
                  max={72}
                  step={2}
                  onChange={(v) => updateEffectSettings("cinematicLyricDrift", { heroFontSize: v })}
                />
                <SettingSlider
                  label="落笔墨光 / 字缘光晕"
                  value={effectSettings.cinematicLyricDrift.shimmerFeather ?? 50}
                  min={20}
                  max={100}
                  step={5}
                  onChange={(v) =>
                    updateEffectSettings("cinematicLyricDrift", { shimmerFeather: v })
                  }
                />
                <SettingSlider
                  label="镜头与灯光运动速度"
                  value={effectSettings.cinematicLyricDrift.fluidSpeed ?? 0.8}
                  min={0.2}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("cinematicLyricDrift", { fluidSpeed: v })}
                />
                <SettingSlider
                  label="阳光与纸面光强"
                  value={effectSettings.cinematicLyricDrift.ambientGlowIntensity ?? 0.9}
                  min={0.2}
                  max={1.5}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("cinematicLyricDrift", { ambientGlowIntensity: v })
                  }
                />
                <SettingSlider
                  label="胶片颗粒强度"
                  value={effectSettings.cinematicLyricDrift.filmGrain ?? 0.15}
                  min={0.0}
                  max={0.5}
                  step={0.02}
                  onChange={(v) => updateEffectSettings("cinematicLyricDrift", { filmGrain: v })}
                />
                <SettingSlider
                  label="暗角强度"
                  value={effectSettings.cinematicLyricDrift.vignetteStrength ?? 0.65}
                  min={0.0}
                  max={1.0}
                  step={0.05}
                  onChange={(v) =>
                    updateEffectSettings("cinematicLyricDrift", { vignetteStrength: v })
                  }
                />
              </div>
            )}

            {currentEffect === "animeHandwrittenMV" && effectSettings.animeHandwrittenMV && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">手绘调色盘</label>
                    <span className="text-xs text-amber-300/80 font-mono bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                      {["日光暖纸", "暮色群青", "秋叶山吹", "封面自适应"][
                        Math.round(effectSettings.animeHandwrittenMV.colorScheme || 0)
                      ] || "日光暖纸"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    step={1}
                    value={effectSettings.animeHandwrittenMV.colorScheme || 0}
                    onChange={(e) =>
                      updateEffectSettings("animeHandwrittenMV", {
                        colorScheme: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>

                <SettingSlider
                  label="AE 镜头俯冲推近倍率"
                  value={effectSettings.animeHandwrittenMV.zoomScale ?? 1.8}
                  min={1.2}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("animeHandwrittenMV", { zoomScale: v })}
                />
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">动漫作画抽帧模式</label>
                    <span className="text-xs text-cyan-300/80 font-mono bg-cyan-500/10 px-2 py-0.5 rounded-md border border-cyan-500/20">
                      {Math.round(effectSettings.animeHandwrittenMV.frameRate || 12) === 24
                        ? "24fps (丝滑电影)"
                        : "12fps (动漫作画手书)"}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={12}
                    max={24}
                    step={12}
                    value={effectSettings.animeHandwrittenMV.frameRate || 12}
                    onChange={(e) =>
                      updateEffectSettings("animeHandwrittenMV", {
                        frameRate: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <SettingSlider
                  label="重拍墨渍爆裂强度"
                  value={effectSettings.animeHandwrittenMV.inkSplatter ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("animeHandwrittenMV", { inkSplatter: v })}
                />
                <SettingSlider
                  label="纸面微光与氛围"
                  value={effectSettings.animeHandwrittenMV.ambientGlow ?? 0.8}
                  min={0.2}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("animeHandwrittenMV", { ambientGlow: v })}
                />
              </div>
            )}

            {currentEffect === "kiroSignalMotion" && effectSettings.kiroSignalMotion && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">镜头编排模式</label>
                    <span className="text-xs text-blue-300/90 font-mono bg-blue-500/15 px-2 py-0.5 rounded-md border border-blue-500/25">
                      {SIGNAL_SCENE_NAMES[
                        Math.round(effectSettings.kiroSignalMotion.sceneMode ?? 0)
                      ] || SIGNAL_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={SIGNAL_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroSignalMotion.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroSignalMotion", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-white/80">色彩矩阵</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { v: 0, label: "克莱因经典" },
                      { v: 1, label: "赛博青粉" },
                      { v: 2, label: "酸性荧光" },
                      { v: 3, label: "封面自适应" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() =>
                          updateEffectSettings("kiroSignalMotion", { colorScheme: m.v })
                        }
                        className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                          Math.round(effectSettings.kiroSignalMotion.colorScheme ?? 0) === m.v
                            ? "bg-blue-500/30 text-blue-200 border border-blue-400/40"
                            : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SettingSlider
                  label="参考节拍 BPM"
                  value={effectSettings.kiroSignalMotion.bpm ?? 120}
                  min={60}
                  max={180}
                  step={2}
                  onChange={(v) => updateEffectSettings("kiroSignalMotion", { bpm: v })}
                />
                <SettingSlider
                  label="鼓点故障切片强度"
                  value={effectSettings.kiroSignalMotion.glitchIntensity ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSignalMotion", { glitchIntensity: v })}
                />
                <SettingSlider
                  label="色差通道分离"
                  value={effectSettings.kiroSignalMotion.chromaAmount ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSignalMotion", { chromaAmount: v })}
                />
                <SettingSlider
                  label="AE 科技 HUD 细节"
                  value={effectSettings.kiroSignalMotion.hudDetail ?? 1.0}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSignalMotion", { hudDetail: v })}
                />
              </div>
            )}

            {currentEffect === "kiroCosmicVoyage" && effectSettings.kiroCosmicVoyage && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">宇宙分镜模式</label>
                    <span className="text-xs text-indigo-300/90 font-mono bg-indigo-500/15 px-2 py-0.5 rounded-md border border-indigo-400/25">
                      {COSMIC_SCENE_NAMES[
                        Math.round(effectSettings.kiroCosmicVoyage.sceneMode ?? 0)
                      ] || COSMIC_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={COSMIC_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroCosmicVoyage.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroCosmicVoyage", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <SettingSlider
                  label="星海 / 星系密度"
                  value={effectSettings.kiroCosmicVoyage.starDensity ?? 1.0}
                  min={0.4}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCosmicVoyage", { starDensity: v })}
                />
                <SettingSlider
                  label="铬金属高光与星芒"
                  value={effectSettings.kiroCosmicVoyage.chromeSheen ?? 1.2}
                  min={0.3}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCosmicVoyage", { chromeSheen: v })}
                />
                <SettingSlider
                  label="曲速跃迁速度"
                  value={effectSettings.kiroCosmicVoyage.warpSpeed ?? 1.0}
                  min={0.3}
                  max={2.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCosmicVoyage", { warpSpeed: v })}
                />
                <SettingSlider
                  label="快切故障强度"
                  value={effectSettings.kiroCosmicVoyage.glitchIntensity ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCosmicVoyage", { glitchIntensity: v })}
                />
                <SettingSlider
                  label="VJ 信息层透明度"
                  value={effectSettings.kiroCosmicVoyage.hudDetail ?? 1.0}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCosmicVoyage", { hudDetail: v })}
                />
              </div>
            )}

            {currentEffect === "kiroSunnyCollage" && effectSettings.kiroSunnyCollage && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">拼贴分镜选择</label>
                    <span className="text-xs text-amber-300/90 font-mono bg-amber-500/15 px-2 py-0.5 rounded-md border border-amber-400/25">
                      {COLLAGE_SCENE_NAMES[
                        Math.round(effectSettings.kiroSunnyCollage.sceneMode ?? 0)
                      ] || COLLAGE_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={COLLAGE_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroSunnyCollage.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroSunnyCollage", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-white/80">定格抖动帧率 (Boil FPS)</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { v: 8, label: "8fps 复古" },
                      { v: 12, label: "12fps 经典" },
                      { v: 24, label: "24fps 流畅" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() =>
                          updateEffectSettings("kiroSunnyCollage", { stopMotionFps: m.v })
                        }
                        className={`py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                          Math.round(effectSettings.kiroSunnyCollage.stopMotionFps ?? 12) === m.v
                            ? "bg-amber-500/30 text-amber-200 border border-amber-400/40"
                            : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SettingSlider
                  label="克莱因蓝冷暖故障反差"
                  value={effectSettings.kiroSunnyCollage.glitchContrast ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSunnyCollage", { glitchContrast: v })}
                />
                <SettingSlider
                  label="手绘白笔涂鸦密度"
                  value={effectSettings.kiroSunnyCollage.doodleDensity ?? 1.0}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSunnyCollage", { doodleDensity: v })}
                />
                <SettingSlider
                  label="阳光暖色辉光"
                  value={effectSettings.kiroSunnyCollage.warmBloom ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroSunnyCollage", { warmBloom: v })}
                />
              </div>
            )}

            {currentEffect === "kiroHoloLyricMV" && effectSettings.kiroHoloLyricMV && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">全息分镜模式</label>
                    <span className="text-xs text-cyan-300/90 font-mono bg-cyan-500/15 px-2 py-0.5 rounded-md border border-cyan-400/25">
                      {HOLO_SCENE_NAMES[
                        Math.round(effectSettings.kiroHoloLyricMV.sceneMode ?? 0)
                      ] || HOLO_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={HOLO_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroHoloLyricMV.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroHoloLyricMV", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-white/80">全息配色方案</label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { v: 0, label: "全息青粉" },
                      { v: 1, label: "银白无粉" },
                      { v: 2, label: "霓虹紫金" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() =>
                          updateEffectSettings("kiroHoloLyricMV", { colorScheme: m.v })
                        }
                        className={`py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                          Math.round(effectSettings.kiroHoloLyricMV.colorScheme ?? 0) === m.v
                            ? "bg-cyan-500/30 text-cyan-200 border border-cyan-400/40"
                            : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <label className="text-sm text-white/80">逐字卡拉 OK 歌词</label>
                  <button
                    onClick={() =>
                      updateEffectSettings("kiroHoloLyricMV", {
                        showLyrics: (effectSettings.kiroHoloLyricMV.showLyrics ?? 1) >= 0.5 ? 0 : 1,
                      })
                    }
                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${
                      (effectSettings.kiroHoloLyricMV.showLyrics ?? 1) >= 0.5
                        ? "bg-cyan-500/30 text-cyan-200 border border-cyan-400/40"
                        : "bg-white/5 text-white/50 border border-white/10"
                    }`}
                  >
                    {(effectSettings.kiroHoloLyricMV.showLyrics ?? 1) >= 0.5 ? "已开启" : "已隐藏"}
                  </button>
                </div>
                <SettingSlider
                  label="2.39:1 宽银幕遮幅"
                  value={effectSettings.kiroHoloLyricMV.letterbox ?? 1.0}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroHoloLyricMV", { letterbox: v })}
                />
                <SettingSlider
                  label="全息辉光强度"
                  value={effectSettings.kiroHoloLyricMV.glowIntensity ?? 1.0}
                  min={0.3}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroHoloLyricMV", { glowIntensity: v })}
                />
                <SettingSlider
                  label="节拍色差故障"
                  value={effectSettings.kiroHoloLyricMV.glitchIntensity ?? 0.8}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroHoloLyricMV", { glitchIntensity: v })}
                />
              </div>
            )}

            {currentEffect === "kiroChromeTribal" && effectSettings.kiroChromeTribal && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">棚拍分镜阶段</label>
                    <span className="text-xs text-lime-300/90 font-mono bg-lime-500/15 px-2 py-0.5 rounded-md border border-lime-400/25">
                      {CHROME_SCENE_NAMES[
                        Math.round(effectSettings.kiroChromeTribal.sceneMode ?? 0)
                      ] || CHROME_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={CHROME_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroChromeTribal.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroChromeTribal", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-white/80">高反差反光色板</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { v: 0, label: "酸性荧光绿" },
                      { v: 1, label: "银白极光" },
                      { v: 2, label: "克莱因电蓝" },
                      { v: 3, label: "炽金烈焰" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() =>
                          updateEffectSettings("kiroChromeTribal", { accentTheme: m.v })
                        }
                        className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                          Math.round(effectSettings.kiroChromeTribal.accentTheme ?? 0) === m.v
                            ? "bg-lime-500/25 text-lime-200 border border-lime-400/40"
                            : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SettingSlider
                  label="刀锋星芒强度"
                  value={effectSettings.kiroChromeTribal.glintIntensity ?? 1.2}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroChromeTribal", { glintIntensity: v })}
                />
                <SettingSlider
                  label="3D 运镜能量"
                  value={effectSettings.kiroChromeTribal.cameraEnergy ?? 1.0}
                  min={0.3}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroChromeTribal", { cameraEnergy: v })}
                />
                <SettingSlider
                  label="铬金属反光锐度"
                  value={effectSettings.kiroChromeTribal.chromeContrast ?? 1.2}
                  min={0.5}
                  max={2.0}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroChromeTribal", { chromeContrast: v })}
                />
              </div>
            )}

            {currentEffect === "kiroCinemaShowcase" && effectSettings.kiroCinemaShowcase && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-sm text-white/80">展映分镜章节</label>
                    <span className="text-xs text-blue-300/90 font-mono bg-blue-500/15 px-2 py-0.5 rounded-md border border-blue-400/25">
                      {CINEMA_SCENE_NAMES[
                        Math.round(effectSettings.kiroCinemaShowcase.sceneMode ?? 0)
                      ] || CINEMA_SCENE_NAMES[0]}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={CINEMA_SCENE_NAMES.length - 1}
                    step={1}
                    value={effectSettings.kiroCinemaShowcase.sceneMode ?? 0}
                    onChange={(e) =>
                      updateEffectSettings("kiroCinemaShowcase", {
                        sceneMode: parseInt(e.target.value, 10),
                      })
                    }
                    className="w-full h-1.5 rounded-full appearance-none cursor-pointer bg-white/10"
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm text-white/80">展映色板</label>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { v: 0, label: "克莱因经典" },
                      { v: 1, label: "霓虹青粉" },
                      { v: 2, label: "酸性工业" },
                      { v: 3, label: "封面自适应" },
                    ].map((m) => (
                      <button
                        key={m.v}
                        onClick={() =>
                          updateEffectSettings("kiroCinemaShowcase", { colorScheme: m.v })
                        }
                        className={`py-1.5 rounded-lg text-xs font-medium transition-all ${
                          Math.round(effectSettings.kiroCinemaShowcase.colorScheme ?? 0) === m.v
                            ? "bg-blue-500/30 text-blue-200 border border-blue-400/40"
                            : "bg-white/5 text-white/50 border border-transparent hover:bg-white/10"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>
                <SettingSlider
                  label="参考节拍 BPM"
                  value={effectSettings.kiroCinemaShowcase.bpm ?? 120}
                  min={60}
                  max={180}
                  step={2}
                  onChange={(v) => updateEffectSettings("kiroCinemaShowcase", { bpm: v })}
                />
                <SettingSlider
                  label="2.39:1 宽银幕遮幅"
                  value={effectSettings.kiroCinemaShowcase.letterbox ?? 0.7}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCinemaShowcase", { letterbox: v })}
                />
                <SettingSlider
                  label="鼓点故障与色差"
                  value={effectSettings.kiroCinemaShowcase.glitchIntensity ?? 1.0}
                  min={0.0}
                  max={2.0}
                  step={0.1}
                  onChange={(v) =>
                    updateEffectSettings("kiroCinemaShowcase", { glitchIntensity: v })
                  }
                />
                <SettingSlider
                  label="章节条与 HUD 细节"
                  value={effectSettings.kiroCinemaShowcase.hudDetail ?? 1.0}
                  min={0.0}
                  max={1.5}
                  step={0.1}
                  onChange={(v) => updateEffectSettings("kiroCinemaShowcase", { hudDetail: v })}
                />
              </div>
            )}

            {currentEffect === "arknightsKineticCanvas" &&
              effectSettings.arknightsKineticCanvas && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-sm text-white/80">MV 导演画风模式 (6 大画风)</label>
                    <button
                      onClick={() =>
                        updateEffectSettings("arknightsKineticCanvas", { styleMode: 0 })
                      }
                      className={`w-full py-2 px-3 rounded-lg text-xs font-medium transition-all ${
                        Math.round(effectSettings.arknightsKineticCanvas.styleMode ?? 0) === 0
                          ? "bg-amber-400/25 text-amber-200 border border-amber-400/45"
                          : "bg-white/5 text-white/60 border border-transparent hover:bg-white/10"
                      }`}
                    >
                      {ARK_STYLE_MODE_NAMES[0]}
                    </button>
                    <div className="grid grid-cols-2 gap-2">
                      {ARK_THEME_NAMES.map((label, v) => (
                        <button
                          key={v}
                          onClick={() =>
                            updateEffectSettings("arknightsKineticCanvas", {
                              styleMode: v + 1,
                              colorScheme: v,
                            })
                          }
                          className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-all truncate ${
                            Math.round(effectSettings.arknightsKineticCanvas.styleMode ?? 0) ===
                            v + 1
                              ? "bg-amber-400/25 text-amber-200 border border-amber-400/45"
                              : "bg-white/5 text-white/55 border border-transparent hover:bg-white/10"
                          }`}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm text-white/80">歌词与无歌词文案模式</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { v: 0, label: "自动诗意" },
                        { v: 1, label: "极简器乐" },
                        { v: 2, label: "强制诗意" },
                      ].map((m) => (
                        <button
                          key={m.v}
                          onClick={() =>
                            updateEffectSettings("arknightsKineticCanvas", { lyricFillMode: m.v })
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                            Math.round(effectSettings.arknightsKineticCanvas.lyricFillMode ?? 0) ===
                            m.v
                              ? "bg-amber-400/25 text-amber-200 border border-amber-400/45"
                              : "bg-white/5 text-white/55 border border-transparent hover:bg-white/10"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-sm text-white/80">局部文字抽帧率 (Boil FPS)</label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { v: 12, label: "12fps 鹰角" },
                        { v: 24, label: "24fps 电影" },
                        { v: 60, label: "60fps 顺滑" },
                      ].map((m) => (
                        <button
                          key={m.v}
                          onClick={() =>
                            updateEffectSettings("arknightsKineticCanvas", { boilFps: m.v })
                          }
                          className={`py-1.5 rounded-lg text-[11px] font-medium transition-all ${
                            Math.round(effectSettings.arknightsKineticCanvas.boilFps ?? 12) === m.v
                              ? "bg-amber-400/25 text-amber-200 border border-amber-400/45"
                              : "bg-white/5 text-white/55 border border-transparent hover:bg-white/10"
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <SettingSlider
                    label="2.39:1 宽银幕电影黑边"
                    value={effectSettings.arknightsKineticCanvas.letterbox ?? 0.65}
                    min={0.0}
                    max={1.0}
                    step={0.05}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { letterbox: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="风格化专辑封面图版"
                    value={effectSettings.arknightsKineticCanvas.coverArtPlate ?? 1.0}
                    min={0.0}
                    max={1.0}
                    step={1.0}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { coverArtPlate: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="胶片颗粒与棉纸材质质感"
                    value={effectSettings.arknightsKineticCanvas.grainTexture ?? 0.85}
                    min={0.0}
                    max={1.5}
                    step={0.05}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { grainTexture: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="AE 拉镜力度与摆幅"
                    value={effectSettings.arknightsKineticCanvas.cameraEnergy ?? 1.0}
                    min={0.3}
                    max={1.8}
                    step={0.1}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { cameraEnergy: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="2.5D 景深视差强度"
                    value={effectSettings.arknightsKineticCanvas.parallaxDepth ?? 1.0}
                    min={0.0}
                    max={1.8}
                    step={0.1}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { parallaxDepth: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="蓝图网格与焊线密度"
                    value={effectSettings.arknightsKineticCanvas.blueprintDensity ?? 1.0}
                    min={0.2}
                    max={1.8}
                    step={0.1}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { blueprintDensity: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="快门动态模糊与印刷色差"
                    value={effectSettings.arknightsKineticCanvas.motionFx ?? 1.0}
                    min={0.0}
                    max={1.5}
                    step={0.1}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { motionFx: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                  <SettingSlider
                    label="取景器 HUD 与轨迹小地图"
                    value={effectSettings.arknightsKineticCanvas.hudDetail ?? 1.0}
                    min={0.0}
                    max={1.5}
                    step={0.1}
                    onChange={(v) =>
                      updateEffectSettings("arknightsKineticCanvas", { hudDetail: v })
                    }
                    onTrackUsage={() => reportUsage("visualizer_config")}
                  />
                </div>
              )}
          </div>

          {/* Presets */}
          <div className="space-y-4">
            <h3 className="text-xs font-semibold text-white/50 uppercase tracking-wider">
              预设管理
            </h3>

            <button
              onClick={() => setShowSaveDialog(!showSaveDialog)}
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-pink-500/20 to-purple-500/20 hover:from-pink-500/30 hover:to-purple-500/30 border border-pink-500/20 text-white text-sm font-medium transition-all flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" />
              保存当前设置
            </button>

            {showSaveDialog && (
              <motion.div
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                className="space-y-2 overflow-hidden"
              >
                <input
                  type="text"
                  placeholder="输入预设名称..."
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-white/5 border border-white/10 text-white text-sm placeholder-white/30 focus:outline-none focus:border-pink-500/50"
                />
                <div className="flex gap-2">
                  <button
                    onClick={handleSavePreset}
                    className="flex-1 py-2 rounded-lg bg-pink-500 hover:bg-pink-600 text-white text-sm font-medium transition-all"
                  >
                    保存
                  </button>
                  <button
                    onClick={() => setShowSaveDialog(false)}
                    className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-white text-sm transition-all"
                  >
                    取消
                  </button>
                </div>
              </motion.div>
            )}

            {presets.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-xs text-white/30">已保存的预设</h4>
                {presets.map((preset) => (
                  <div
                    key={preset.id}
                    className={`flex items-center justify-between p-3 rounded-xl transition-all ${
                      currentPresetId === preset.id
                        ? "bg-pink-500/20 border border-pink-500/30"
                        : "bg-white/5 border border-transparent hover:bg-white/10"
                    }`}
                  >
                    <button
                      onClick={() => loadPreset(preset.id)}
                      className="flex-1 text-left text-sm text-white/80 hover:text-white transition-colors"
                    >
                      {preset.name}
                    </button>
                    <button
                      onClick={() => deletePreset(preset.id)}
                      className="p-1.5 rounded-lg hover:bg-white/10 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-white/30 hover:text-red-400" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
