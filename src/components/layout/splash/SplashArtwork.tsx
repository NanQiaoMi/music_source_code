import React, { type CSSProperties } from "react";
import {
  CANTO_SPEAR_ANATOMY,
  CANTO_STAR_NODE_PATHS,
  CANTO_STAR_NODE_RADIUS,
  CANTO_TAPERED_ORBIT_PATHS,
} from "../cantoEmblemGeometry";
import { CANTO_CRESCENT_PATH } from "../cantoEmblemPaths";
import {
  SPLASH_BAR_ANGLE_DEG,
  SPLASH_BAR_POSE,
  SPLASH_CAPTION,
  SPLASH_COLUMN_EDGES_VW,
  SPLASH_HOLE_LABEL,
  SPLASH_LAYOUT,
  SPLASH_LOCK_MARKS,
  SPLASH_META,
  SPLASH_ORBIT_REVEAL,
  SPLASH_PRIMITIVES,
  columnEdgeVw,
} from "./splashComposition";
import {
  LETTER_STEP,
  LOCK_MARK_LEN,
  SPEAR_STEP,
  SPLASH_CUES,
  SPLASH_STEPS,
  SPLASH_TIMING,
  WORDMARK,
  cueVars,
  staggerCue,
  toMs,
  type SplashCue,
} from "./splashTimeline";
import styles from "./CantoSplash.module.css";

/**
 * 开屏的一整张构图。live=true 时带全部过渡元素并按时间轴播放；
 * live=false 是静态终态（退场裂开的两半用），不渲染任何过渡元素。
 */

const TERRA = "#D97757";
const PAPER = "#F5F1E8";
const INK = "#191715";

type CssVars = Record<`--${string}`, string | number>;
const vars = (v: CssVars): CSSProperties => v as CSSProperties;
const u = (n: number) => `calc(var(--u) * ${n})`;
export const cx = (...names: Array<string | false | undefined>) => names.filter(Boolean).join(" ");
const timed = (cue: SplashCue, extra: CssVars = {}): CSSProperties => ({
  ...cueVars(cue),
  ...vars(extra),
});
/** 位移量（徽标单位）。每层都显式写全，防止内层继承外层的 --dx/--dy。 */
const offset = (dx: number, dy: number): CssVars => ({ "--dx": dx, "--dy": dy });

const GRID_LINE_STAGGER_MS = 24;

export const SPLASH_ROOT_VARS = vars({
  "--ox-wide": `${columnEdgeVw(SPLASH_LAYOUT.originColumn)}vw`,
  "--wm-x-wide": `${columnEdgeVw(SPLASH_LAYOUT.wordmarkColumn)}vw`,
  "--s-wide": `clamp(${SPLASH_LAYOUT.emblem.minPx}px, min(${SPLASH_LAYOUT.emblem.maxVw}vw, ${SPLASH_LAYOUT.emblem.maxVh}vh), ${SPLASH_LAYOUT.emblem.maxPx}px)`,
  "--bar-len": SPLASH_BAR_POSE.length,
  "--bar-thick": SPLASH_BAR_POSE.thickness,
  "--bar-underline": SPLASH_BAR_POSE.underlineLength,
  "--bar-scale": SPLASH_BAR_POSE.finalScale,
  "--bar-dx": SPLASH_BAR_POSE.diagonalLeftEnd.dx,
  "--bar-dy": SPLASH_BAR_POSE.diagonalLeftEnd.dy,
  "--bar-angle": `${SPLASH_BAR_ANGLE_DEG}deg`,
  "--fade-ms": `${SPLASH_TIMING.fadeExitMs}ms`,
  "--split-ms": `${SPLASH_TIMING.splitExitMs}ms`,
});

interface CompositionProps {
  /** false = 静态终态（退场裂开用的两半），不渲染任何过渡元素 */
  live: boolean;
  idPrefix: string;
}

export function SplashArtwork({ live, idPrefix }: CompositionProps) {
  const C = SPLASH_CUES;
  const P = SPLASH_PRIMITIVES;
  const maskId = `${idPrefix}-orbit-reveal`;

  return (
    <div className={cx(styles.stage, !live && styles.static)} aria-hidden="true">
      {/* 外框角标 */}
      {(["cornerTL", "cornerTR", "cornerBL", "cornerBR"] as const).map((corner) => (
        <span
          key={corner}
          className={cx(styles.corner, styles[corner], styles.cue)}
          style={timed(C.frame)}
        />
      ))}

      {/* 步骤索引 */}
      <ol className={cx(styles.steps, styles.mono)}>
        {SPLASH_STEPS.map((step, i) => (
          <li key={step.id} className={styles.step}>
            <span className={styles.stepMark}>
              <span
                className={cx(styles.stepFill, styles.cue)}
                style={timed({ at: step.at, len: 0.5 })}
              />
            </span>
            <span
              className={cx(styles.stepLabel, styles.cue)}
              style={timed({ at: step.at, len: 0.5 })}
            >
              {String(i + 1).padStart(2, "0")} {step.label}
            </span>
          </li>
        ))}
      </ol>
      <span className={cx(styles.meta, styles.mono, styles.cue)} style={timed(C.frame)}>
        {SPLASH_META}
      </span>

      {/* 网格 + 基准轴：终态退为盲印 */}
      <div className={cx(styles.ghost, styles.cue)} style={timed(C.ghost)}>
        {SPLASH_COLUMN_EDGES_VW.map((edge, i) => (
          <span
            key={edge}
            className={cx(styles.gridLine, styles.cue)}
            style={{
              left: `${edge}vw`,
              ...vars({
                "--t": `${toMs(C.grid.at) + i * GRID_LINE_STAGGER_MS}ms`,
                "--len": `${toMs(C.grid.len)}ms`,
              }),
            }}
          />
        ))}
        <span className={cx(styles.axisH, styles.cue)} style={timed(C.axisH)} />
        <span className={cx(styles.axisV, styles.cue)} style={timed(C.axisV)} />
      </div>

      {/* 斜杠 → 下划线（在徽标之下，被停泊的内孔「切」出一个缺口） */}
      <div className={cx(styles.bar, styles.cue)} style={timed(C.barMorph)}>
        <div className={cx(styles.barInner, styles.cue)} style={timed(C.bar)} />
      </div>

      <div className={styles.emblem}>
        {live && (
          <>
            {/* 基准原点准星 */}
            <div
              className={cx(styles.reticle, styles.vanish, styles.cue)}
              style={timed(C.transientOut)}
            >
              <div className={cx(styles.reticleRing, styles.cue)} style={timed(C.reticle)} />
            </div>

            {/* 布尔相减：赤陶圆 − 纸色内孔 ≈ 月牙 */}
            <div className={cx(styles.layer, styles.vanish, styles.cue)} style={timed(C.lunaOut)}>
              <div
                className={cx(styles.layer, styles.riseIn, styles.cue)}
                style={timed(C.disc, offset(0, P.disc.enterDy))}
              >
                <svg className={styles.svg} viewBox="0 0 100 100">
                  <circle cx={P.disc.cx} cy={P.disc.cy} r={P.disc.r} fill={TERRA} />
                </svg>
              </div>
              <div
                className={cx(styles.layer, styles.slideIn, styles.cue)}
                style={timed(C.carve, offset(P.hole.parkDx, 0))}
              >
                <div
                  className={cx(styles.layer, styles.riseIn, styles.cue)}
                  style={timed(C.hole, offset(0, P.hole.enterDy))}
                >
                  <svg className={styles.svg} viewBox="0 0 100 100">
                    <circle
                      cx={P.hole.cx}
                      cy={P.hole.cy}
                      r={P.hole.r}
                      fill={PAPER}
                      stroke={INK}
                      strokeOpacity={0.55}
                      strokeWidth={1}
                      vectorEffect="non-scaling-stroke"
                    />
                  </svg>
                </div>
              </div>
            </div>

            {/* 唯一一条尺寸标注：内孔半径 */}
            <div className={cx(styles.layer, styles.blip, styles.cue)} style={timed(C.holeLabel)}>
              <svg className={styles.svg} viewBox="0 0 100 100">
                <line
                  x1={SPLASH_HOLE_LABEL.x}
                  y1={50}
                  x2={SPLASH_HOLE_LABEL.x}
                  y2={50 - P.hole.r}
                  stroke={INK}
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                />
                <text
                  x={SPLASH_HOLE_LABEL.x}
                  y={SPLASH_HOLE_LABEL.y}
                  fill={INK}
                  fontSize={3.2}
                  textAnchor="middle"
                  style={{ fontFamily: "var(--font-mono)" }}
                  letterSpacing={0.6}
                >
                  {SPLASH_HOLE_LABEL.text}
                </text>
              </svg>
            </div>

            {/* 落位定位记号 */}
            {SPLASH_LOCK_MARKS.map((mark) => (
              <span
                key={mark.id}
                className={cx(styles.lockMark, styles.blip, styles.cue)}
                style={{
                  left: u(mark.at.x - 2.5),
                  top: u(mark.at.y - 2.5),
                  ...timed({ at: mark.cueAt, len: LOCK_MARK_LEN }),
                }}
              />
            ))}
          </>
        )}

        {/* 轨道：遮罩笔画顺时针描出 */}
        <div className={styles.layer}>
          <svg className={styles.svg} viewBox="0 0 100 100">
            <defs>
              <mask id={maskId}>
                {(["outer", "inner"] as const).map((key, i) => (
                  <path
                    key={key}
                    d={SPLASH_ORBIT_REVEAL[key].d}
                    fill="none"
                    stroke="#fff"
                    strokeWidth={SPLASH_ORBIT_REVEAL[key].width}
                    pathLength={1}
                    strokeDasharray="1 1"
                    className={cx(styles.draw, styles.cue)}
                    style={timed(staggerCue(C.orbits, i, 0.25))}
                  />
                ))}
              </mask>
            </defs>
            <g mask={`url(#${maskId})`} fill={TERRA}>
              <path d={CANTO_TAPERED_ORBIT_PATHS.outer} />
              <path d={CANTO_TAPERED_ORBIT_PATHS.inner} opacity={0.88} />
            </g>
          </svg>
        </div>

        {/* 真月牙盖在布尔结果上 */}
        <div className={cx(styles.layer, styles.fadeIn, styles.cue)} style={timed(C.crescent)}>
          <svg className={styles.svg} viewBox="0 0 100 100">
            <path d={CANTO_CRESCENT_PATH} fill={TERRA} data-part="crescent" />
          </svg>
        </div>

        {/* 光矛：从根部按层级依次伸出 */}
        {CANTO_SPEAR_ANATOMY.map((spear) => (
          <div
            key={spear.id}
            className={cx(styles.layer, styles.grow, styles.cue)}
            style={{
              transformOrigin: `${spear.base.x}% ${spear.base.y}%`,
              ...timed(staggerCue(C.spears, spear.delayOrder, SPEAR_STEP)),
            }}
          >
            <svg className={styles.svg} viewBox="0 0 100 100">
              <path d={spear.d} fill={TERRA} data-part="spear" />
            </svg>
          </div>
        ))}

        {/* 方块滑入 → 拧成四角星 */}
        {CANTO_STAR_NODE_PATHS.map((star, i) => {
          const sq = P.squares[i];
          const R = CANTO_STAR_NODE_RADIUS;
          return (
            <React.Fragment key={star.id}>
              {live && (
                <div
                  className={cx(styles.slot, styles.riseIn, styles.cue)}
                  style={{
                    left: u(sq.cx - sq.half),
                    top: u(sq.cy - sq.half),
                    width: u(sq.half * 2),
                    height: u(sq.half * 2),
                    ...timed(C.squares, offset(0, sq.enterDy)),
                  }}
                >
                  <div className={cx(styles.square, styles.cue)} style={timed(C.stars)} />
                </div>
              )}
              <div
                className={cx(styles.slot, styles.twistIn, styles.cue)}
                style={{
                  left: u(star.cx - R),
                  top: u(star.cy - R),
                  width: u(R * 2),
                  height: u(R * 2),
                  ...timed(C.stars),
                }}
              >
                <svg
                  className={styles.svg}
                  viewBox={`${star.cx - R} ${star.cy - R} ${R * 2} ${R * 2}`}
                >
                  <path d={star.d} fill={TERRA} data-part="star" />
                </svg>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* 字标：逐字从基准线下方升起 */}
      <div className={styles.wordmark}>
        {WORDMARK.split("").map((letter, i) => (
          <span
            key={`${letter}-${i}`}
            className={cx(styles.letter, styles.cue)}
            style={timed(staggerCue(C.letters, i, LETTER_STEP), { "--i": i })}
          >
            {letter}
          </span>
        ))}
      </div>
      <span className={cx(styles.caption, styles.mono, styles.cue)} style={timed(C.caption)}>
        {SPLASH_CAPTION}
      </span>

      {live && (
        <span
          className={cx(styles.skipHint, styles.mono, styles.cue)}
          style={timed({ at: 2, len: 2 })}
        >
          Click / any key — skip
        </span>
      )}
    </div>
  );
}
