/**
 * Arknights / Hypergryph Four-Layer Zero-Drop Lyrics Engine & Official MV Poetic Copy System.
 *
 * Layer 1: `useLyricsCoverStore.loadLyric(songId)` (user-edited / imported LRC with `lastModified`)
 * Layer 2: `currentSong.lyrics` / `translationLyrics` / `transliterationLyrics`
 * Layer 3: Enhanced LRC parser supporting `[m:ss.xx]`, `[mm:ss:xx]`, `[offset:±ms]`,
 *          `<mm:ss.xx>` karaoke word tags (with `estimateLineUnits` fallback), and
 *          automatic same-timestamp bilingual line splitting (no `" / "` mush!).
 * Layer 4: Un-timestamped plain-text weighted timeline distribution (metadata filtered).
 *
 * When a track is instrumental / lacks lyrics (or `lyricFillMode === 2`), produces a
 * 4.8s–7.2s/shot official MV poetic storyboard (3.5s–4.5s during chorus peaks; ~28–36 shots
 * for a 3-minute track), blending valid `useLinerNotesStore` notes (filtered via
 * `isOldRepetitiveFallback`), `useEmotionStore` quadrant, and 6×20 curated bilingual MV copies.
 */

import type { LyricData } from "@/store/lyricsCoverStore";
import { isOldRepetitiveFallback } from "@/store/linerNotesStore";
import { estimateLineUnits, type TimedLyricUnit } from "./lyricTimeline";
import { segmentLyricFilmGraphemes } from "./lyricFilmComposition";
import { clamp, hashString, isCjkDominant } from "./arknightsTheme";
import type { ArkEmotionHint } from "./arknightsStyleDirector";

export interface ArkPoeticEntry {
  text: string;
  translation: string;
  code: string;
}

export interface ArkResolvedLyricLine {
  index: number;
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
  wordUnits: readonly TimedLyricUnit[];
  source: "store-lrc" | "song-lrc" | "plain-text" | "poetic-mv";
}

export interface ArkLyricsResolutionResult {
  lines: ArkResolvedLyricLine[];
  hasRealLyrics: boolean;
  sourceKind: "store-lrc" | "song-lrc" | "plain-text" | "poetic-mv" | "minimal-instrumental";
  /** First real lyric timestamp (if any) to decide >= 1.8s intro title card. */
  firstLyricStart: number | null;
}

// ---------------------------------------------------------------------------
// 6 Art Styles × 20 Curated Bilingual Official MV Poetic Copy Bank (120 total)
// ---------------------------------------------------------------------------

export const ARK_STYLE_POETIC_BANK: readonly (readonly ArkPoeticEntry[])[] = [
  // 0: PRTS-01 — Rhodes Island Tactical Terminal
  [
    {
      text: "在灰烬与星辰之间建立神经连接",
      translation: "NEURAL LINK ACROSS ASH AND STARLIGHT",
      code: "PRTS-SYNC",
    },
    {
      text: "黑夜的尽头是尚未命名的黎明",
      translation: "BEYOND THE NIGHT LIES AN UNNAMED DAWN",
      code: "PRTS-DAWN",
    },
    {
      text: "源石结晶在风暴边缘静默生长",
      translation: "ORIGINIUM CRYSTALS GROW ALONG THE STORM",
      code: "PRTS-ORIG",
    },
    {
      text: "每一道脉冲都是幸存者的证词",
      translation: "EVERY PULSE IS A SURVIVOR'S TESTIMONY",
      code: "PRTS-WITN",
    },
    {
      text: "甲板之上，铁锈与雨水同频共振",
      translation: "ON THE DECK, RUST AND RAIN RESONATE",
      code: "PRTS-DECK",
    },
    {
      text: "跨越封锁线，把微光递给下一代人",
      translation: "CROSS THE BLOCKADE, PASS THE EMBER ON",
      code: "PRTS-PASS",
    },
    {
      text: "当信号坠入静默，心跳成为信标",
      translation: "WHEN SIGNALS FADE, HEARTBEAT BECOMES BEACON",
      code: "PRTS-BEAC",
    },
    {
      text: "罗德岛的航迹切开失序的荒原",
      translation: "RHODES ISLAND CARVES THROUGH THE WASTELAND",
      code: "PRTS-WAKE",
    },
    {
      text: "在裂隙深处校准最后的坐标",
      translation: "CALIBRATING FINAL COORDINATES IN THE RIFT",
      code: "PRTS-COOR",
    },
    {
      text: "哪怕大地崩裂，依然记得启程时的誓言",
      translation: "EVEN IF TERRA SHATTERS, KEEP THE VOW",
      code: "PRTS-OATH",
    },
    {
      text: "风声穿过观测塔，回荡未竟的答卷",
      translation: "WIND THROUGH THE TOWER, ECHOING THE UNANSWERED",
      code: "PRTS-TOWR",
    },
    {
      text: "以冷静的刻度丈量沸腾的意志",
      translation: "MEASURING BURNING WILL WITH COLD PRECISION",
      code: "PRTS-SCAL",
    },
    {
      text: "所有的伤痕终将汇成星图的航线",
      translation: "ALL SCARS CONVERGE INTO STAR-CHART ROUTES",
      code: "PRTS-CHAR",
    },
    {
      text: "此刻，所有频道向同一频率收敛",
      translation: "ALL CHANNELS CONVERGE ON ONE FREQUENCY",
      code: "PRTS-CONV",
    },
    {
      text: "黑曜石般的夜色下，金色航灯未曾熄灭",
      translation: "UNDER OBSIDIAN SKIES, AMBER BEACONS ENDURE",
      code: "PRTS-LAMP",
    },
    {
      text: "我们不是风暴的旁观者，而是破局之人",
      translation: "NOT WITNESSES TO THE STORM, BUT BREAKERS OF IT",
      code: "PRTS-BRKR",
    },
    {
      text: "从废墟拾起频率，重新拼合世界的轮廓",
      translation: "REBUILDING THE WORLD FROM SCATTERED SIGNALS",
      code: "PRTS-REBL",
    },
    {
      text: "记忆在终端闪烁，宛如永不沉没的孤舟",
      translation: "MEMORY FLICKERS LIKE AN UNSINKABLE VESSEL",
      code: "PRTS-ARK",
    },
    {
      text: "当黎明抵达，所有等待都获得回响",
      translation: "WHEN DAWN ARRIVES, EVERY VIGIL FINDS ECHO",
      code: "PRTS-ECHO",
    },
    {
      text: "观测尚未结束，新的纪元正在写入",
      translation: "OBSERVATION CONTINUES // NEW ERA RECORDING",
      code: "PRTS-NEXT",
    },
  ],
  // 1: RL-02 — Rhine Lab Lone Trail
  [
    {
      text: "冲破苍穹的假幕，凝望真实的群星",
      translation: "PIERCE THE FALSE SKY, GAZE UPON TRUE STARS",
      code: "RLAB-APEX",
    },
    {
      text: "在零重力轨道上倾听宇宙的呼吸",
      translation: "LISTENING TO COSMIC BREATH IN ZERO GRAVITY",
      code: "RLAB-ZERO",
    },
    {
      text: "特里蒙的灯火在云层之下渐行渐远",
      translation: "TRIMOUNT'S LIGHTS RECEDE BENEATH THE CLOUDS",
      code: "RLAB-TRMT",
    },
    {
      text: "总有人甘愿化作孤独的轨迹指向苍穹",
      translation: "SOME CHOOSE A LONE TRAIL POINTING HEAVENWARD",
      code: "RLAB-TRAIL",
    },
    {
      text: "当穹顶裂开细缝，光年之外的风涌入眼眸",
      translation: "AS THE DOME CRACKS, LIGHT-YEAR WINDS POUR IN",
      code: "RLAB-DOME",
    },
    {
      text: "用理性的火焰照亮未知的边界",
      translation: "ILLUMINATING THE UNKNOWN WITH RATIONAL FLAME",
      code: "RLAB-EDGE",
    },
    {
      text: "引力试图挽留，而梦想拒绝下坠",
      translation: "GRAVITY HOLDS ON, YET DREAMS REFUSE TO FALL",
      code: "RLAB-GRAV",
    },
    {
      text: "遥测指针越过临界，星海在眼前展开",
      translation: "TELEMETRY PASSES CRITICAL, THE STAR SEA OPENS",
      code: "RLAB-SEAS",
    },
    {
      text: "在六千五百米之上，天空不再是尽头",
      translation: "ABOVE SIXTY-FIVE HUNDRED METERS, SKY IS NOT THE END",
      code: "RLAB-HIGH",
    },
    {
      text: "银蓝色的尾焰写给未来的一封长信",
      translation: "SILVER-BLUE EXHAUST WRITING LETTERS TO TOMORROW",
      code: "RLAB-MAIL",
    },
    {
      text: "我们曾仰望同一轮虚假的星轨",
      translation: "WE ONCE GAZED AT THE SAME FALSE ORBIT",
      code: "RLAB-ORBT",
    },
    {
      text: "真理从不免费，却值得以一生去叩问",
      translation: "TRUTH IS NEVER FREE, YET WORTH A LIFETIME'S KNOCK",
      code: "RLAB-TRTH",
    },
    {
      text: "失重之中，唯有信念保持恒定矢量",
      translation: "IN WEIGHTLESSNESS, CONVICTION HOLDS ITS VECTOR",
      code: "RLAB-VECT",
    },
    {
      text: "倒计时归零，群星为开拓者让路",
      translation: "T-MINUS ZERO // STARS PART FOR THE PIONEER",
      code: "RLAB-IGNT",
    },
    {
      text: "玻璃幕墙映出黎明前最深邃的蔚蓝",
      translation: "GLASS FACADES REFLECT THE DEEPEST PRE-DAWN BLUE",
      code: "RLAB-BLUE",
    },
    {
      text: "每一次升空都是对命运的一次温柔反叛",
      translation: "EVERY ASCENT IS A GENTLE REBELLION AGAINST FATE",
      code: "RLAB-RISE",
    },
    {
      text: "沿着孤星的弧线，驶向没有坐标的远方",
      translation: "ALONG THE LONE STAR ARC, BEYOND ALL CHARTS",
      code: "RLAB-FAR",
    },
    {
      text: "无线电静默里，宇宙回以亘古的银辉",
      translation: "IN RADIO SILENCE, THE COSMOS ANSWERS IN SILVER",
      code: "RLAB-SILV",
    },
    {
      text: "别害怕高处的寒风，那是星辰迎面的拥抱",
      translation: "FEAR NOT THE HIGH COLD, IT IS THE STARS' EMBRACE",
      code: "RLAB-WIND",
    },
    {
      text: "致敬所有抬头望向穹顶之外的灵魂",
      translation: "TO EVERY SOUL WHO LOOKED BEYOND THE SKYLINE",
      code: "RLAB-SOUL",
    },
  ],
  // 2: BBL-03 — Babel Cotton Archive (Light)
  [
    {
      text: "泛黄纸页间，仍残留着卡兹戴尔的余温",
      translation: "AMONG YELLOWED PAGES LINGERS KAZDEL'S WARMTH",
      code: "BBL-PAGE",
    },
    {
      text: "朱砂划过的段落，是无法涂抹的历史",
      translation: "LINES MARKED IN CRIMSON REFUSE ERASURE",
      code: "BBL-RED",
    },
    {
      text: "我们曾在高塔之下许诺同一个明天",
      translation: "BENEATH THE TOWER WE PROMISED ONE TOMORROW",
      code: "BBL-VOW",
    },
    {
      text: "旧档案封存了姓名，却封不住花开的季节",
      translation: "ARCHIVES SEAL NAMES, NEVER THE SEASON OF BLOOM",
      code: "BBL-BLOM",
    },
    {
      text: "风沙吹过棉纸，留下细密而滚烫的折痕",
      translation: "SAND CROSSES COTTON PAPER, LEAVING WARM CREASES",
      code: "BBL-FOLD",
    },
    {
      text: "在遗忘与铭记之间，写下沉重的一笔",
      translation: "BETWEEN FORGETTING AND MEMORY, ONE HEAVY STROKE",
      code: "BBL-INK",
    },
    {
      text: "黑曜与素白交错，宛如漫长的告别仪式",
      translation: "OBSIDIAN MEETS IVORY LIKE A LONG FAREWELL",
      code: "BBL-PART",
    },
    {
      text: "那些未寄出的信件，仍在风中轻轻作响",
      translation: "UNSENT LETTERS STILL RUSTLE SOFTLY IN THE WIND",
      code: "BBL-LTR",
    },
    {
      text: "高塔倾塌之后，种子已在瓦砾下发芽",
      translation: "AFTER THE TOWER FELL, SEEDS SPROUTED IN RUBBLE",
      code: "BBL-SEED",
    },
    {
      text: "以温热的墨迹对抗漫长岁月的风化",
      translation: "WARM INK STANDING AGAINST CENTURIES OF EROSION",
      code: "BBL-TIME",
    },
    {
      text: "请记住我们的声音，而非仅仅记住灰烬",
      translation: "REMEMBER OUR VOICES, NOT MERELY THE ASHES",
      code: "BBL-VOIC",
    },
    {
      text: "白昼的光穿过书脊，照亮被隐藏的脚注",
      translation: "DAYLIGHT THROUGH THE SPINE ILLUMINATES HIDDEN NOTES",
      code: "BBL-NOTE",
    },
    {
      text: "每一页涂黑的密文背后，都是一场守护",
      translation: "BEHIND EVERY REDACTED LINE LIES A VIGIL KEPT",
      code: "BBL-KEEP",
    },
    {
      text: "苦难不是勋章，活下去才是答案",
      translation: "SUFFERING IS NO MEDAL; SURVIVING IS THE ANSWER",
      code: "BBL-LIVE",
    },
    {
      text: "当钟声再度敲响，旧日的花环重回枝头",
      translation: "WHEN BELLS TOLL AGAIN, OLD WREATHS RETURN",
      code: "BBL-BELL",
    },
    {
      text: "纸张虽轻，却承载着整片大地的重量",
      translation: "PAPER IS LIGHT, YET CARRIES ALL OF TERRA'S WEIGHT",
      code: "BBL-WGHT",
    },
    {
      text: "在历史的留白处，允许温柔悄然栖息",
      translation: "IN HISTORY'S MARGINS, LET TENDERNESS REST",
      code: "BBL-REST",
    },
    {
      text: "所有的离别都在重逢的序章里埋下伏笔",
      translation: "EVERY PARTING PLANTS THE PROLOGUE OF REUNION",
      code: "BBL-MEET",
    },
    {
      text: "巴别塔的回声从未散去，它化作了灯火",
      translation: "BABEL'S ECHO NEVER FADED; IT BECAME LANTERN LIGHT",
      code: "BBL-GLOW",
    },
    {
      text: "翻开新的一页，愿未来不再有未竟之约",
      translation: "TURN THE PAGE // MAY NO PROMISE STAY UNFULFILLED",
      code: "BBL-OPEN",
    },
  ],
  // 3: EF-04 — Endfield Talos-II Industrial
  [
    {
      text: "跨越协议之门，踏入塔卫二的未知旷野",
      translation: "CROSS THE PROTOCOL GATE INTO TALOS-II",
      code: "ENDF-GATE",
    },
    {
      text: "工业矩阵启动，荒原亮起明黄的拓荒信标",
      translation: "INDUSTRIAL MATRIX ONLINE // PIONEER BEACONS LIT",
      code: "ENDF-GRID",
    },
    {
      text: "重型履带碾过寒霜，划出文明的第一道弧线",
      translation: "HEAVY TREADS CARVE CIVILIZATION'S FIRST ARC",
      code: "ENDF-ARC",
    },
    {
      text: "在零下风暴中校准全息地平线",
      translation: "CALIBRATING HOLOGRAPHIC HORIZONS IN SUBZERO GALES",
      code: "ENDF-HORZ",
    },
    {
      text: "每一座中继塔都是向黑夜索要的领地",
      translation: "EACH RELAY TOWER RECLAIMS GROUND FROM THE DARK",
      code: "ENDF-RLAY",
    },
    {
      text: "钢铁与算法共鸣，奏响新边疆的序曲",
      translation: "STEEL AND ALGORITHM RESONATE FOR THE FRONTIER",
      code: "ENDF-FRNT",
    },
    {
      text: "突破边界协议，重组失落纪元的能源脉络",
      translation: "REFORGING LOST-ERA CONDUITS BEYOND THE PROTOCOL",
      code: "ENDF-COND",
    },
    {
      text: "高能预警解除，主干总线全速同步",
      translation: "WARNING CLEARED // BACKBONE BUS AT FULL SYNC",
      code: "ENDF-SYNC",
    },
    {
      text: "苍白雾气散尽，远方矗立着崭新的地标",
      translation: "PALE MIST CLEARS TO REVEAL A NEW LANDMARK",
      code: "ENDF-MARK",
    },
    {
      text: "在无人的矿脉深处点燃第一簇工业之火",
      translation: "IGNITING FIRST FORGE-FIRE IN UNCHARTED VEINS",
      code: "ENDF-FIRE",
    },
    {
      text: "几何网格铺展大地，将混沌编织成秩序",
      translation: "GEOMETRIC GRIDS WEAVE CHAOS INTO ARCHITECTURE",
      code: "ENDF-ORDR",
    },
    {
      text: "开拓者的脚步从不因风雪而停滞半秒",
      translation: "PIONEER FOOTSTEPS NEVER PAUSE FOR THE BLIZZARD",
      code: "ENDF-STEP",
    },
    {
      text: "青蓝数据流在明黄警戒线之间疾驰",
      translation: "TEAL DATA STREAMS RACE BETWEEN VOLT-YELLOW LINES",
      code: "ENDF-FLOW",
    },
    {
      text: "旧世界的残响成为新世界的基石",
      translation: "ECHOES OF THE OLD WORLD BECOME BEDROCK OF THE NEW",
      code: "ENDF-BASE",
    },
    {
      text: "从零构建星际中枢，每一帧皆为实证",
      translation: "BUILDING INTERSTELLAR HUBS FROM ZERO PROOF",
      code: "ENDF-HUB",
    },
    {
      text: "频率攀升至峰值，地平线被电弧点亮",
      translation: "FREQUENCY PEAKS // HORIZON LIT BY ELECTRIC ARCS",
      code: "ENDF-PEAK",
    },
    {
      text: "在铁与火的秩序中守护生机与希望",
      translation: "GUARDING LIFE AND HOPE INSIDE IRON ORDER",
      code: "ENDF-LIFE",
    },
    {
      text: "坐标已锁定，向未知扇区全速推进",
      translation: "COORDINATES LOCKED // ADVANCING INTO UNKNOWN SECTOR",
      code: "ENDF-ADVN",
    },
    {
      text: "塔卫二的风正在记住我们的名字",
      translation: "THE WINDS OF TALOS-II ARE LEARNING OUR NAMES",
      code: "ENDF-NAME",
    },
    {
      text: "终末并非结束，而是更高维度的开端",
      translation: "ENDFIELD IS NO FINALE, BUT A HIGHER BEGINNING",
      code: "ENDF-INIT",
    },
  ],
  // 4: SRC-04 — Il Siracusano Neo-Noir Haute Couture
  [
    {
      text: "暴雨落满石板路，霓虹在刀锋上碎裂",
      translation: "RAIN DRENCHES COBBLESTONES, NEON SHATTERS ON STEEL",
      code: "SYRC-RAIN",
    },
    {
      text: "猩红幕布拉起，今夜无人能够全身而退",
      translation: "CRIMSON CURTAIN RISES // NO ONE WALKS AWAY CLEAN",
      code: "SYRC-ACT1",
    },
    {
      text: "在礼服与暗影之间，秩序正悄然易主",
      translation: "BETWEEN COUTURE AND SHADOW, ORDER CHANGES HANDS",
      code: "SYRC-NOIR",
    },
    {
      text: "狼群穿过午夜的回廊，只听从自己的心跳",
      translation: "WOLVES CROSS MIDNIGHT ARCADES BY HEARTBEAT ALONE",
      code: "SYRC-WOLF",
    },
    {
      text: "每一盏熄灭的街灯，都是一句未出口的判决",
      translation: "EACH EXTINGUISHED LAMP IS AN UNSPOKEN VERDICT",
      code: "SYRC-JURY",
    },
    {
      text: "优雅是锋利的伪装，沉默是最深的宣言",
      translation: "ELEGANCE IS A SHARP DISGUISE; SILENCE THE DEEPEST VOW",
      code: "SYRC-SILK",
    },
    {
      text: "黑胶在空荡剧场旋转，往事如烟雾升腾",
      translation: "VINYL SPINS IN AN EMPTY OPERA, MEMORIES RISE LIKE SMOKE",
      code: "SYRC-ARIA",
    },
    {
      text: "于法则崩坏之处，亲手刻下新的律条",
      translation: "WHERE OLD LAW FRACTURES, CARVE A NEW STATUTE",
      code: "SYRC-LAW",
    },
    {
      text: "酒杯折射着红月，今夜的独白只属于清醒者",
      translation: "CRYSTAL REFRACTS THE RED MOON FOR THE AWAKE",
      code: "SYRC-MOON",
    },
    {
      text: "雨幕切割出四十五度的光影走廊",
      translation: "CURTAINS OF RAIN SLICE FORTY-FIVE DEGREE SHADOWS",
      code: "SYRC-CUT",
    },
    {
      text: "没有退路的棋局，反而让人看清真正的自己",
      translation: "A CHESSBOARD WITH NO RETREAT REVEALS WHO YOU ARE",
      code: "SYRC-GAME",
    },
    {
      text: "当终幕的提琴拉响，所有旧债归于寂静",
      translation: "WHEN THE FINAL VIOLIN BOWS, OLD DEBTS TURN STILL",
      code: "SYRC-STRG",
    },
    {
      text: "在叙拉古的长夜里，唯有火焰拒绝妥协",
      translation: "IN SIRACUSA'S LONG NIGHT, ONLY FLAME REFUSES TRUCE",
      code: "SYRC-FIRE",
    },
    {
      text: "风衣掠过潮湿长街，身后是退场的旧时代",
      translation: "COAT HEM SWEEPS WET STREETS AS AN OLD ERA EXITS",
      code: "SYRC-EXIT",
    },
    {
      text: "黑白胶片里唯一一抹赤红，是未熄的尊严",
      translation: "ONE CRIMSON STROKE IN MONOCHROME: UNBROKEN PRIDE",
      code: "SYRC-PRID",
    },
    {
      text: "钟楼敲响十二下，城市在暗流中屏住呼吸",
      translation: "THE BELL STRIKES TWELVE // THE CITY HOLDS ITS BREATH",
      code: "SYRC-NOON",
    },
    {
      text: "与其等待救赎，不如亲手撕开漆黑的帷幕",
      translation: "RATHER THAN AWAIT GRACE, TEAR OPEN THE BLACK VEIL",
      code: "SYRC-VEIL",
    },
    {
      text: "每一场暴雨之后，黎明都显得格外锐利",
      translation: "AFTER EVERY DOWNPOUR, DAWN CUTS TWICE AS SHARP",
      code: "SYRC-EDGE",
    },
    {
      text: "在掌声与枪声之间，她转身步入晨雾",
      translation: "BETWEEN APPLAUSE AND ECHO, SHE STEPS INTO DAWN MIST",
      code: "SYRC-MIST",
    },
    {
      text: "剧终灯亮，真正的故事才刚刚开始",
      translation: "HOUSE LIGHTS UP // THE REAL STORY ONLY BEGINS",
      code: "SYRC-FIN",
    },
  ],
  // 5: YAN-05 — Here a People Sows / Yan Oriental Cartography
  [
    {
      text: "万顷嘉禾随风起伏，天地自有经纬",
      translation: "TEN THOUSAND ACRES SWAY // HEAVEN AND EARTH KEEP MEASURE",
      code: "YANS-SOWS",
    },
    {
      text: "青黛山川入画，朱砂印记落在岁时深处",
      translation: "CELADON RIDGES IN INK, CINNABAR SEALS IN SEASON",
      code: "YANS-SEAL",
    },
    {
      text: "一粒稻种跨越千载，仍听得见春雷回响",
      translation: "ONE GRAIN ACROSS MILLENNIA STILL HEARS SPRING THUNDER",
      code: "YANS-SEED",
    },
    {
      text: "大荒烟雨濛濛，等高线勾勒出故土的眉目",
      translation: "DAHUANG MIST AND RAIN // CONTOURS TRACE HOMELAND",
      code: "YANS-TOPO",
    },
    {
      text: "四时更迭不息，人间烟火是最长情的诗",
      translation: "SEASONS TURN UNCEASING; HEARTH SMOKE IS THE LONGEST POEM",
      code: "YANS-YEAR",
    },
    {
      text: "水墨未干处，清风已掠过青石长堤",
      translation: "BEFORE INK DRIES, CLEAR WIND SKIMS THE STONE DIKE",
      code: "YANS-WIND",
    },
    {
      text: "丈量山河万里，也丈量田埂间一寸晨露",
      translation: "SURVEYING TEN THOUSAND MILES AND ONE INCH OF DEW",
      code: "YANS-DEW",
    },
    {
      text: "谷雨落入泥土，唤醒沉睡百年的清香",
      translation: "GRAIN RAIN SINKS INTO SOIL, WAKING ANCIENT FRAGRANCE",
      code: "YANS-RAIN",
    },
    {
      text: "在松墨与玉青之间，安放一整座江南的梦",
      translation: "BETWEEN PINE INK AND JADE GREEN RESTS A WHOLE DREAM",
      code: "YANS-JADE",
    },
    {
      text: "云雾绕过梯田，远山如卷轴缓缓展开",
      translation: "CLOUDS WRAP TERRACES AS DISTANT PEAKS UNROLL",
      code: "YANS-SCRL",
    },
    {
      text: "岁稔年丰非天赐，是双手与光阴的盟约",
      translation: "ABUNDANT HARVEST IS A PACT OF HANDS AND TIME",
      code: "YANS-PACT",
    },
    {
      text: "一盏孤灯照亮农书，纸背透出麦浪金声",
      translation: "ONE LAMP OVER FARM SCROLLS // GOLDEN WHEAT IN PAPER",
      code: "YANS-LAMP",
    },
    {
      text: "风过竹林沙沙，天地间唯余澄明律动",
      translation: "WIND THROUGH BAMBOO // ONLY LUCID RHYTHM REMAINS",
      code: "YANS-BAMB",
    },
    {
      text: "踏遍九州阡陌，心安之处即是吾乡",
      translation: "TREADING EVERY PATH, WHERE THE HEART RESTS IS HOME",
      code: "YANS-HOME",
    },
    {
      text: "秋霜染红枫叶，山谷回荡丰收的钟磬",
      translation: "AUTUMN FROST TINTS MAPLE // CHIMES ECHO HARVEST",
      code: "YANS-CHIM",
    },
    {
      text: "以朱印定格刹那，以山水寄托长风",
      translation: "CINNABAR FIXES THE INSTANT; MOUNTAINS CARRY THE WIND",
      code: "YANS-PEAK",
    },
    {
      text: "纵使沧海桑田，沃土之上总有新芽破晓",
      translation: "THOUGH SEAS TURN TO FIELDS, NEW SHOOTS GREET DAWN",
      code: "YANS-DAWN",
    },
    {
      text: "千门灯火渐暖，稻香随晚风漫过长街",
      translation: "THOUSAND HEARTHS WARM, RICE FRAGRANCE DRIFTS AT DUSK",
      code: "YANS-DUSK",
    },
    {
      text: "天工与人意相合，谱出大炎不朽的长歌",
      translation: "HEAVEN'S CRAFT AND HUMAN WILL SING YAN'S LONG SONG",
      code: "YANS-SONG",
    },
    {
      text: "此卷既成，愿岁岁平安、禾黍常青",
      translation: "SCROLL COMPLETE // MAY EVERY YEAR BE EVERGREEN",
      code: "YANS-END",
    },
  ],
  // 6: LTR-06 — Laterano Cathedral Stained-Glass & Gilded Vellum
  [
    {
      text: "圣堂高窗透出金箔微光，钟声校准此刻的共鸣",
      translation: "GILDED LIGHT THROUGH STAINED GLASS TUNES THE BELLS",
      code: "LTRN-HALO",
    },
    {
      text: "光环悬浮于礼拜堂穹顶之上，见证缄默的誓约",
      translation: "HALOS HOVER BENEATH THE VAULT, WITNESS TO SILENT VOWS",
      code: "LTRN-VOW",
    },
    {
      text: "每一片琉璃都在折射不同的黎明，却同属一座圣城",
      translation: "EACH PANE REFRACTS ITS OWN DAWN WITHIN ONE SANCTUARY",
      code: "LTRN-ROSE",
    },
    {
      text: "甜点与子弹共享同一份平和，风吹过白色长廊",
      translation: "SWEETS AND BULLETS SHARE THE SAME PEACE IN WHITE HALLS",
      code: "LTRN-PEACE",
    },
    {
      text: "从礼拜日到无尽长夜，圣咏的旋律从未熄灭",
      translation: "FROM SUNDAY INTO ENDLESS NIGHT, THE CANTICLE BURNS ON",
      code: "LTRN-HYMN",
    },
    {
      text: "白金羽毛落在羊皮纸扉页，记下无罪者的祷词",
      translation: "WHITE FEATHERS REST ON VELLUM WITH UNBURDENED PRAYERS",
      code: "LTRN-VELL",
    },
    {
      text: "秩序的几何花窗旋转不息，将尘世噪音滤成纯音",
      translation: "GEOMETRIC ROSE WINDOWS FILTER WORLDLY NOISE TO CHORD",
      code: "LTRN-CHRD",
    },
    {
      text: "金色经纬交错成网，托起所有迷途者的微光",
      translation: "GILDED MERIDIANS CRADLE EVERY STRAYED PILGRIM'S SPARK",
      code: "LTRN-PILG",
    },
    {
      text: "管风琴的震颤穿透石柱，唤醒沉睡在光影里的名字",
      translation: "PIPE ORGAN TREMORS WAKE NAMES SLEEPING IN RADIANCE",
      code: "LTRN-ORGN",
    },
    {
      text: "即便铳火划破黄昏，心里的圣歌依然温柔而坚定",
      translation: "EVEN AS GUNFIRE CUTS DUSK, THE INNER HYMN STANDS STEADFAST",
      code: "LTRN-GENT",
    },
    {
      text: "律法与共感并行不悖，这是拉特兰独有的浪漫",
      translation: "THE LAW AND EMPATHY WALK SIDE BY SIDE IN LATERANO",
      code: "LTRN-LAW",
    },
    {
      text: "阳光把钴蓝与琥珀洒在石阶，每一步皆有回响",
      translation: "COBALT AND AMBER SPILL ACROSS STEPS WITH EVERY FOOTFALL",
      code: "LTRN-STEP",
    },
    {
      text: "双翼掠过万神殿尖塔，带回远方游子的信笺",
      translation: "WINGS SKIM THE PANTHEON SPIRE WITH LETTERS FROM AFAR",
      code: "LTRN-WING",
    },
    {
      text: "当圣钟敲响第七声，所有祈愿都化作金色星尘",
      translation: "ON THE SEVENTH CHIME, EVERY WISH BECOMES GOLD STARDUST",
      code: "LTRN-BELL",
    },
    {
      text: "羊皮卷上的朱红句读，标注着灵魂最轻盈的节拍",
      translation: "RUBRIC MARKS ON PARCHMENT TIME THE SOUL'S LIGHTEST BEAT",
      code: "LTRN-RUBR",
    },
    {
      text: "不必害怕黑暗漫长，因为我们自己就是发光的窗棂",
      translation: "FEAR NOT THE LONG DARK // WE ARE THE LUMINOUS MULLIONS",
      code: "LTRN-GLOW",
    },
    {
      text: "圣城的天空永远晴朗，云端传来轻快的号角",
      translation: "CLEAR SKIES ABOVE THE HOLY CITY // TRUMPETS ON HIGH",
      code: "LTRN-SKY",
    },
    {
      text: "在金色圣辉的最高点，旋律与祈祷合二为一",
      translation: "AT THE ZENITH OF AUREOLE, MELODY AND PRAYER MERGE",
      code: "LTRN-ZEN",
    },
    {
      text: "礼赞落幕之时，微光依然静静照亮归途",
      translation: "AS THE CANTICLE CLOSES, SOFT LIGHT GUIDES THE WAY HOME",
      code: "LTRN-HOME",
    },
    {
      text: "愿光环永不黯淡，圣咏终章落印成诗",
      translation: "MAY THE HALO NEVER DIM // FINAL CANTICLE SEALED",
      code: "LTRN-FIN",
    },
  ],
  // 7: AEG-07 — Aegir Abyssal Bathymetry & Bioluminescent Etching
  [
    {
      text: "下潜至四千米深海，声呐在绝对寂静中回响",
      translation: "DESCENDING FOUR THOUSAND METERS // SONAR IN PURE SILENCE",
      code: "AGIR-DEEP",
    },
    {
      text: "深海穹顶的荧光脉络，记录着阿戈尔失落的坐标",
      translation: "BIOLUMINESCENT VEINS TRACE LOST AEGIR COORDINATES",
      code: "AGIR-VEIN",
    },
    {
      text: "高压水壁之外是未知的潮汐，之内是文明最后的火种",
      translation: "OUTSIDE LIES THE TIDE // WITHIN BURNS CIVILIZATION'S EMBER",
      code: "AGIR-DOME",
    },
    {
      text: "海沟等深线如铜版蚀刻，一笔一划镌刻海洋的记忆",
      translation: "TRENCH ISOBATHS ETCH OCEAN MEMORY LIKE COPPERPLATE",
      code: "AGIR-ETCH",
    },
    {
      text: "当暗流涌过灯塔废墟，古老的声波再次苏醒",
      translation: "UNDERCURRENTS SWEEP SUNKEN BEACONS // OLD WAVES AWAKE",
      code: "AGIR-WAKE",
    },
    {
      text: "冰冷的海水无法熄灭理性，反而让旋律愈发澄澈",
      translation: "ABYSSAL COLD SHARPENS REASON AND PURIFIES THE CHORD",
      code: "AGIR-PURE",
    },
    {
      text: "游弋在深渊边缘的猎手，将浪涛的怒吼化作节拍",
      translation: "HUNTERS AT THE ABYSS TURN ROARING SURGES INTO TEMPO",
      code: "AGIR-HUNT",
    },
    {
      text: "珊瑚与钢铁共生，构筑起海面之下最坚固的防线",
      translation: "CORAL AND STEEL FORGE THE DEEPEST BULWARK BENEATH",
      code: "AGIR-REEF",
    },
    {
      text: "蓝绿荧光沿着观测窗流淌，宛如水下的星河倒影",
      translation: "CYAN LUMINESCENCE FLOWS LIKE SUNKEN STARLIGHT",
      code: "AGIR-CYAN",
    },
    {
      text: "声呐脉冲一次次扫过未知海床，寻回遗忘的航迹",
      translation: "SONAR SWEEPS UNCHARTED SEABEDS FOR FORGOTTEN ROUTES",
      code: "AGIR-PING",
    },
    {
      text: "风暴属于海面，而深海只服从最深沉的共振",
      translation: "STORMS RULE THE SURFACE // THE ABYSS OBEYS RESONANCE",
      code: "AGIR-RESO",
    },
    {
      text: "铜质六分仪与深潜器仪表盘，共同指向上浮的微光",
      translation: "BRASS SEXTANT AND BATHYSCAPHE POINT TOWARD ASCENT",
      code: "AGIR-RISE",
    },
    {
      text: "每一道海流折线都是阿戈尔写给陆地的密信",
      translation: "EVERY CURRENT CONTOUR IS AEGIR'S CIPHER TO THE SHORE",
      code: "AGIR-CIPH",
    },
    {
      text: "在无人抵达的马里亚纳之底，心跳与潮汐同频",
      translation: "AT UNREACHED DEPTHS, HEARTBEAT AND TIDE LOCK IN PHASE",
      code: "AGIR-TIDE",
    },
    {
      text: "愚人号的甲板已沉入雾霭，但导航灯从未真正熄灭",
      translation: "STULTIFERA NAVIS LIES IN MIST, YET ITS BEACONS ENDURE",
      code: "AGIR-NAVS",
    },
    {
      text: "以水压淬炼意志，以歌声照亮幽蓝的深渊海沟",
      translation: "TEMPERED BY PRESSURE // SONG ILLUMINATES THE TRENCH",
      code: "AGIR-SONG",
    },
    {
      text: "水波纹在蚀刻铜板上扩散，勾勒出新的海图边界",
      translation: "RIPPLES EXPAND ON COPPERPLATE TO CHART NEW HORIZONS",
      code: "AGIR-CHRT",
    },
    {
      text: "当所有声呐信号汇聚一点，深海与星空在此重逢",
      translation: "WHERE SONAR SIGNALS CONVERGE, ABYSS MEETS STARRY SKY",
      code: "AGIR-CONV",
    },
    {
      text: "潮汐退去后的静谧海床上，留下最纯粹的回响",
      translation: "ON STILL SEABEDS AFTER EBB TIDE, PURE ECHOES REMAIN",
      code: "AGIR-EBB",
    },
    {
      text: "海图绘制完毕，深潜器上浮迎接黎明的第一缕光",
      translation: "BATHYMETRY COMPLETE // ASCENDING TO FIRST DAWN LIGHT",
      code: "AGIR-FIN",
    },
  ],
  // 8: KJR-08 — Kjerag Sacred Glacier Woodcut (Light)
  [
    {
      text: "风雪越过喀兰圣山，钟声在冰川裂隙间回荡",
      translation: "SNOW CROSSES KARLAN'S PEAK // BELLS RING IN GLACIER RIFTS",
      code: "KJRG-PEAK",
    },
    {
      text: "银白雪线之上，古老的祷文刻入玄冰与岩石",
      translation: "ABOVE THE SNOWLINE, ANCIENT PRAYERS CARVE INTO ICE",
      code: "KJRG-VOW",
    },
    {
      text: "云海托起玛尼石堆，每一道风标都指向晴空",
      translation: "CLOUD SEAS LIFT CAIRNS // PRAYER FLAGS POINT TO CLEAR SKIES",
      code: "KJRG-FLAG",
    },
    {
      text: "群山缄默守护着谷底灯火，凛冬终有归期",
      translation: "SILENT PEAKS GUARD VALLEY HEARTHS // WINTER HAS ITS RETURN",
      code: "KJRG-GLOW",
    },
    {
      text: "木刻刀锋落于冰面，印出群峰冷峻的年轮",
      translation: "WOODCUT BLADE MEETS ICE, PRINTING STERN MOUNTAIN RINGS",
      code: "KJRG-WOOD",
    },
    {
      text: "松枝覆雪不折，在漫长寒夜里蓄积春意",
      translation: "SNOW-LADEN PINES BEND UNBROKEN, HOLDING SPRING INSIDE",
      code: "KJRG-PINE",
    },
    {
      text: "沿着商队的铃声攀登，雾尽处便是圣城回廊",
      translation: "FOLLOW CARAVAN BELLS BEYOND THE MIST TO SANCTUARY HALLS",
      code: "KJRG-BELL",
    },
    {
      text: "湛蓝冰河折射天光，洗净尘世积攒的迷惘",
      translation: "CERULEAN GLACIERS REFRACT DAYLIGHT AND CLEAR THE MIND",
      code: "KJRG-ICE",
    },
    {
      text: "高塔钟摆停驻刹那，雪花在肩头化作清泉",
      translation: "AT THE PENDULUM'S PAUSE, SNOWFLAKES MELT TO CLEAR SPRINGS",
      code: "KJRG-THAW",
    },
    {
      text: "炉火映暖经卷，远行者在此重整行囊",
      translation: "HEARTHFIRE WARMS THE SCRIPTURES WHERE TRAVELERS REST",
      code: "KJRG-HRTH",
    },
    {
      text: "石阶层叠直入云端，风雪吹不散彼此的誓约",
      translation: "STONE STEPS CLIMB INTO CLOUDS // STORMS CANNOT PART THIS OATH",
      code: "KJRG-STEP",
    },
    {
      text: "当第一缕晨曦染红雪顶，山谷听见新的序曲",
      translation: "FIRST SUNRISE TINTS THE SUMMIT // THE VALLEY HEARS OVERTURE",
      code: "KJRG-DAWN",
    },
    {
      text: "冰晶在寒风中起舞，宛如写给苍穹的版画诗",
      translation: "ICE CRYSTALS DANCE LIKE A WOODCUT POEM FOR THE SKY",
      code: "KJRG-POEM",
    },
    {
      text: "纵使山路陡峭，只要望见圣山便不再孤单",
      translation: "THOUGH STEEP THE PASS, NONE WALK ALONE IN SIGHT OF KARLAN",
      code: "KJRG-PATH",
    },
  ],
  // 9: VIC-09 — Victoria Londinium Brass & Velvet Opera
  [
    {
      text: "黄铜齿轮咬合夜色，伦敦雾中奏响帝国的序曲",
      translation: "BRASS GEARS BITE THE NIGHT // LONDON MIST SOUNDS THE OVERTURE",
      code: "VICT-GEAR",
    },
    {
      text: "猩红丝绒幕布垂落，烛火照亮皇冠与旧约",
      translation: "CRIMSON VELVET DRAPES AS CANDLES LIGHT CROWN AND COVENANT",
      code: "VICT-CRWN",
    },
    {
      text: "钟楼指针掠过午夜，每声钟鸣都在重铸王座",
      translation: "CLOCK HANDS SWEEP MIDNIGHT // EACH CHIME REFORGES THE THRONE",
      code: "VICT-CHIM",
    },
    {
      text: "蒸汽漫过石砌拱门，高塔之上仍有不屈的诗行",
      translation: "STEAM FILLS STONE ARCHES WHILE PROUD VERSE ENDURES ABOVE",
      code: "VICT-ARCH",
    },
    {
      text: "金箔与铁锈交织成歌剧最辉煌的终幕咏叹",
      translation: "GOLD LEAF AND IRON RUST WEAVE THE GRAND FINALE ARIA",
      code: "VICT-ARIA",
    },
    {
      text: "雨滴敲打彩色穹顶，长剑与琴弓共同起舞",
      translation: "RAIN TAPS STAINED VAULTS // SWORDS AND VIOLIN BOWS DANCE",
      code: "VICT-BOW",
    },
    {
      text: "在伦蒂尼姆的灰烬深处，旧日荣光化作火炬",
      translation: "FROM LONDINIUM'S ASHES, ANCIENT GLORY RISES AS A TORCH",
      code: "VICT-TRCH",
    },
    {
      text: "大管风琴低鸣震颤，唤醒沉睡百年的石狮",
      translation: "GREAT ORGAN RUMBLES TO WAKE STONE LIONS OF A CENTURY",
      code: "VICT-LION",
    },
    {
      text: "礼服袖口的金线暗藏锋芒，优雅从不向风暴低头",
      translation: "GOLD-THREADED CUFFS HIDE STEEL // GRACE NEVER BOWS TO GALES",
      code: "VICT-SILK",
    },
    {
      text: "剧院包厢的暗影里，棋手落子改变整座城邦",
      translation: "IN SHADOWED OPERA BOXES, ONE MOVE RESHAPES THE REALM",
      code: "VICT-MOVE",
    },
    {
      text: "钟表匠以精密发条丈量宿命余下的秒针",
      translation: "HOROLOGISTS MEASURE FATE'S REMAINING SECONDS IN BRASS",
      code: "VICT-TICK",
    },
    {
      text: "火光映红泰晤士河雾，号角吹散沉重的阴霾",
      translation: "FLAME PAINTS RIVER FOG // BRASS HORNS SCATTER THE GLOOM",
      code: "VICT-HORN",
    },
    {
      text: "每一座高炉都是帝国的心跳，轰鸣不曾停歇",
      translation: "EVERY BLAST FURNACE BEATS LIKE AN EMPIRE'S TIRELESS HEART",
      code: "VICT-BEAT",
    },
    {
      text: "幕终掌声散尽之后，唯有真挚誓言留在舞台",
      translation: "AFTER APPLAUSE FADES, ONLY TRUE VOWS REMAIN ON STAGE",
      code: "VICT-FIN",
    },
  ],
  // 10: SAM-10 — Sami Boreal Aurora Woodcut
  [
    {
      text: "极光在萨米冻原铺展，翡翠绸带切开永夜天幕",
      translation: "AURORA UNFOLDS OVER SAMI TUNDRA // EMERALD SILK PARTS NIGHT",
      code: "SAMI-AUR",
    },
    {
      text: "冰原深处传来古木的低吟，雪地铭刻星辰符文",
      translation: "ANCIENT TIMBER HUMS BELOW SNOW // STAR RUNES ETCH THE FROST",
      code: "SAMI-RUNE",
    },
    {
      text: "驯鹿踏过冻土微光，把迷途的回声带回篝火旁",
      translation: "REINDEER TREAD LUMINOUS FROST, BRINGING ECHOES TO THE FIRE",
      code: "SAMI-FIRE",
    },
    {
      text: "紫罗兰色的长夜里，冰晶折射出远古的预言",
      translation: "IN VIOLET NIGHT, ICE CRYSTALS REFRACT FORGOTTEN PROPHECY",
      code: "SAMI-ICE",
    },
    {
      text: "风穿过无尽白桦林梢，沙沙声是萨满的低语",
      translation: "WIND THROUGH ENDLESS BIRCH CROWN WHISPERS AN OLD CHANT",
      code: "SAMI-WIND",
    },
    {
      text: "雪祭司高举骨杖，在虚无边缘点亮指引的星",
      translation: "SNOWPRIESTS RAISE BONE STAVES TO LIGHT STARS AT THE VOID",
      code: "SAMI-STAR",
    },
    {
      text: "每一次呼吸都凝成白霜，却熄不灭胸膛里的歌",
      translation: "BREATH FREEZES TO RIME, YET NEVER STILLS THE SONG WITHIN",
      code: "SAMI-SONG",
    },
    {
      text: "极夜边界之外的雾霭，正在被碧绿极光缓缓驱散",
      translation: "MIST BEYOND THE POLAR EDGE PARTS BEFORE JADE AURORA",
      code: "SAMI-MIST",
    },
    {
      text: "冰河裂纹宛如大地的脉络，静候春天重新搏动",
      translation: "GLACIAL FRACTURES TRACE EARTH'S VEINS AWAITING SPRING",
      code: "SAMI-VEIN",
    },
    {
      text: "森林记得每个旅人的足迹，即便风雪将其掩埋",
      translation: "THE FOREST REMEMBERS EVERY STEP BENEATH BLIZZARD DRIFTS",
      code: "SAMI-STEP",
    },
    {
      text: "木雕面具凝视无垠冰海，聆听天地原初的节拍",
      translation: "CARVED MASKS WATCH ICE SEAS, LISTENING TO PRIMAL TEMPO",
      code: "SAMI-MASK",
    },
    {
      text: "绿色光浪与星尘交融，为寒夜织就温暖的披风",
      translation: "EMERALD WAVES AND STARDUST WEAVE A CLOAK FOR COLD NIGHTS",
      code: "SAMI-WAVE",
    },
    {
      text: "北境的号角穿越冰壁，唤醒沉睡千年的守望者",
      translation: "NORTHERN HORNS PIERCE ICE WALLS TO WAKE ANCIENT WATCHERS",
      code: "SAMI-HORN",
    },
    {
      text: "直到天际泛起极昼微光，萨米的诗行仍在流传",
      translation: "TILL POLAR DAYLIGHT BREAKS, SAMI'S VERSES ECHO ON",
      code: "SAMI-DAWN",
    },
  ],
  // 11: KZM-11 — Kazimierz Grand Knight Arena
  [
    {
      text: "十万道聚光灯刺破夜空，骑士之名在霓虹中闪烁",
      translation: "A HUNDRED THOUSAND SPOTLIGHTS PIERCE NIGHT // KNIGHTHOOD SHINES",
      code: "KZMR-SPOT",
    },
    {
      text: "大竞技场的欢呼化作音浪，金甲与电弧同台竞技",
      translation: "ARENA ROARS TURN TO SOUNDWAVES // GOLD ARMOR MEETS ARC",
      code: "KZMR-ROAR",
    },
    {
      text: "战枪指向霓虹天顶，荣誉从不由赞助商定义",
      translation: "LANCES AIM AT NEON SKIES // HONOR IS NEVER BOUGHT OR SOLD",
      code: "KZMR-LNCE",
    },
    {
      text: "赛场记分牌疯狂跳动，而真正的心跳早已超越秒表",
      translation: "SCOREBOARDS RACE WHILE TRUE HEARTBEATS OUTRUN THE CLOCK",
      code: "KZMR-CLCK",
    },
    {
      text: "冲锋的残影划破赛场，每一次突刺都是生死豪赌",
      translation: "AFTERIMAGES SLASH THE TURF // EVERY CHARGE IS ALL OR NOTHING",
      code: "KZMR-DASH",
    },
    {
      text: "镁光灯之外的暗巷，无名骑士依然擦拭旧徽章",
      translation: "BEYOND ARENA LIGHTS, NAMELESS KNIGHTS POLISH OLD CRESTS",
      code: "KZMR-CRST",
    },
    {
      text: "琥珀金与品红流光交错，大骑士领今夜无人入眠",
      translation: "AMBER GOLD AND MAGENTA CROSS // GRAND KNIGHTHOOD SLEEPS NOT",
      code: "KZMR-NEON",
    },
    {
      text: "铁蹄踏碎虚假的剧本，以真实战意回应全场目光",
      translation: "HOOVES SHATTER RIGGED SCRIPTS WITH UNBROKEN COMBAT WILL",
      code: "KZMR-WILL",
    },
    {
      text: "当终场倒计时归零，高举的双刃点燃整座城市",
      translation: "AT ZERO COUNTDOWN, RAISED BLADES IGNITE THE ENTIRE CITY",
      code: "KZMR-BLDE",
    },
    {
      text: "广告牌下沉默的少年，正把微光握成未来的黎明",
      translation: "SILENT YOUTH BENEATH BILLBOARDS HOLDS TOMORROW'S DAWN",
      code: "KZMR-DAWN",
    },
    {
      text: "箭矢破风而来，在慢镜头里切开命运的帷幕",
      translation: "ARROWS CLEAVE THE WIND, PARTING FATE IN SLOW MOTION",
      code: "KZMR-ARRW",
    },
    {
      text: "没有退场的骑士，只有不断刷新的最高纪录",
      translation: "NO KNIGHT EXITS HERE // ONLY RECORDS BROKEN ANEW",
      code: "KZMR-RCRD",
    },
    {
      text: "赛场熄灯之前，再为自己的信念冲刺最后一回合",
      translation: "BEFORE ARENA LIGHTS DIM, CHARGE ONE FINAL ROUND FOR FAITH",
      code: "KZMR-RNDS",
    },
    {
      text: "破晓降临大骑士领，凯旋的旋律响彻每条长街",
      translation: "DAWN BREAKS OVER KAZIMIERZ // TRIUMPH RINGS EVERY STREET",
      code: "KZMR-VICT",
    },
  ],
] as const;

// ---------------------------------------------------------------------------
// Hero Keyword Extractor (Deterministic CJK 2–4 char / Latin high-weight word)
// ---------------------------------------------------------------------------

const CJK_STOPWORDS = new Set([
  "的",
  "了",
  "在",
  "是",
  "我",
  "你",
  "他",
  "她",
  "它",
  "们",
  "着",
  "过",
  "把",
  "被",
  "给",
  "让",
  "就",
  "都",
  "而",
  "与",
  "和",
  "也",
  "还",
  "不",
  "很",
  "那",
  "这",
  "啊",
  "吧",
  "呢",
  "吗",
  "呀",
  "哦",
  "之",
  "于",
  "以",
  "为",
  "向",
  "从",
  "里",
  "上",
  "下",
  "中",
  "一",
  "个",
  "有",
  "没",
  "会",
  "要",
  "去",
]);

const LATIN_STOPWORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "that",
  "this",
  "from",
  "into",
  "your",
  "you",
  "are",
  "was",
  "were",
  "have",
  "been",
  "will",
  "can",
  "not",
  "but",
  "out",
  "all",
  "one",
  "our",
  "they",
  "them",
  "their",
  "then",
  "than",
  "when",
  "what",
  "where",
  "who",
  "how",
  "its",
  "just",
  "like",
  "over",
  "under",
  "through",
  "about",
]);

/**
 * Deterministically extract the most visually impactful hero keyword from a lyric line:
 * - CJK lines: a 2–4 character imagery/content span (preferring non-stopword runs).
 * - Latin lines: the highest-weight non-stopword content word.
 */
export function extractHeroKeyword(text: string): string {
  const cleaned = text.trim();
  if (!cleaned) return "";

  if (isCjkDominant(cleaned)) {
    // Split on punctuation and spaces to keep natural clauses intact
    const clauses = cleaned
      .split(/[\s,，。！？、；：…—–\-/·「」『』《》()（）[\]]+/u)
      .map((s) => s.trim())
      .filter(Boolean);

    let bestSpan = "";
    let bestScore = -1;

    for (const clause of clauses) {
      const chars = segmentLyricFilmGraphemes(clause);
      if (chars.length === 0) continue;

      // Extract contiguous non-stopword runs
      let run: string[] = [];
      const flushRun = () => {
        if (run.length === 0) return;
        const candidate =
          run.length <= 4
            ? run.join("")
            : run
                .slice(Math.floor((run.length - 4) * 0.5), Math.floor((run.length - 4) * 0.5) + 4)
                .join("");
        const len = segmentLyricFilmGraphemes(candidate).length;
        // Prefer 2–4 chars, slight bonus for 2–3 chars imagery words
        const score =
          (len >= 2 && len <= 4 ? 10 : len === 1 ? 2 : 6) + (len === 2 || len === 3 ? 2 : 0);
        if (score > bestScore) {
          bestScore = score;
          bestSpan = candidate;
        }
        run = [];
      };

      for (const ch of chars) {
        if (CJK_STOPWORDS.has(ch)) {
          flushRun();
        } else {
          run.push(ch);
        }
      }
      flushRun();
    }

    if (bestSpan && segmentLyricFilmGraphemes(bestSpan).length >= 2) {
      return bestSpan;
    }
    const allChars = segmentLyricFilmGraphemes(cleaned.replace(/[\s\p{P}\p{S}]+/gu, ""));
    return allChars.slice(0, Math.min(3, allChars.length)).join("");
  }

  // Latin / English: highest-weight non-stopword
  const words = cleaned
    .split(/[^A-Za-z0-9'’-]+/)
    .map((w) => w.replace(/^['’-]+|['’-]+$/g, ""))
    .filter(Boolean);
  if (words.length === 0) return cleaned.slice(0, 8);

  let bestWord = words[0]!;
  let bestWeight = -1;
  for (const w of words) {
    const lower = w.toLowerCase();
    const isStop = LATIN_STOPWORDS.has(lower);
    const weight =
      (isStop ? 0.5 : 4) +
      Math.min(10, w.length) * (isStop ? 0.2 : 1.1) +
      (/^[A-Z]{2,}$/.test(w) ? 2 : 0);
    if (weight > bestWeight) {
      bestWeight = weight;
      bestWord = w;
    }
  }
  return bestWord;
}

// ---------------------------------------------------------------------------
// Enhanced LRC Parser ([m:ss.xx], [mm:ss:xx], [offset:±ms], <mm:ss.xx>, Bilingual Split)
// ---------------------------------------------------------------------------

const ENHANCED_LRC_TAG = /\[(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
const LRC_OFFSET_HEADER = /\[offset:\s*([+-]?\d+)\s*\]/i;
const LRC_META_TAG = /^\[(ti|ar|al|by|re|ve|length|id|sign|hash|total|qq|kana):[^\]]*\]$/i;
const INLINE_WORD_TAG = /<(\d{1,3}):(\d{2})(?:[.:](\d{1,3}))?>/g;

function parseTimeTag(minStr: string, secStr: string, fracStr?: string): number {
  const m = Number.parseInt(minStr, 10) || 0;
  const s = Number.parseInt(secStr, 10) || 0;
  let ms = 0;
  if (fracStr) {
    if (fracStr.length === 1) ms = Number.parseInt(fracStr, 10) * 100;
    else if (fracStr.length === 2) ms = Number.parseInt(fracStr, 10) * 10;
    else ms = Number.parseInt(fracStr.slice(0, 3), 10);
  }
  return m * 60 + s + ms / 1000;
}

function isMetadataContent(text: string): boolean {
  const trimmed = text.trim();
  if (!trimmed) return true;
  return (
    /^(作词|作曲|编曲|制作|混音|录音|母带|吉他|贝斯|鼓手|鼓|钢琴|弦乐|和声|配唱|人声|监制|企划|文案|出品|发行|提供|翻唱|原唱|统筹|词曲|制作人|录音室|混音室|版权|翻译|润色|校对|OP|SP|Written|Composed|Arranged|Produced|Mixed|Mastered|Vocals?|Lyrics|Music|Guitar|Bass|Drums|Piano|Strings|Engineer|Publisher|Record)[\s:：]/i.test(
      trimmed
    ) ||
    /^(QQ音乐|网易云音乐|酷狗|酷我|咪咕|Kugou|Netease|TME|纯音乐[，,]?\s*请欣赏|此歌曲为没有填词的纯音乐[，,]?\s*请欣赏)$/i.test(
      trimmed
    ) ||
    /^(?:歌词|翻译).{0,6}(?:由|来自|提供)/.test(trimmed)
  );
}

interface RawParsedEntry {
  start: number;
  text: string;
  rawWithWordTags: string;
  ordinal: number;
}

function parseInlineWordUnits(
  rawWithWordTags: string,
  lineStart: number,
  lineEnd: number,
  lineIndex: number,
  offsetSec: number
): TimedLyricUnit[] | null {
  INLINE_WORD_TAG.lastIndex = 0;
  const matches = Array.from(rawWithWordTags.matchAll(INLINE_WORD_TAG));
  if (matches.length === 0) return null;

  const units: TimedLyricUnit[] = [];
  for (let i = 0; i < matches.length; i += 1) {
    const m = matches[i]!;
    const tagStart = Math.max(0, parseTimeTag(m[1]!, m[2]!, m[3]) - offsetSec);
    const contentStart = (m.index ?? 0) + m[0].length;
    const contentEnd =
      i + 1 < matches.length
        ? (matches[i + 1]!.index ?? rawWithWordTags.length)
        : rawWithWordTags.length;
    const text = rawWithWordTags.slice(contentStart, contentEnd);
    if (!text) continue;
    const nextStart =
      i + 1 < matches.length
        ? Math.max(
            tagStart + 0.04,
            parseTimeTag(matches[i + 1]![1]!, matches[i + 1]![2]!, matches[i + 1]![3]) - offsetSec
          )
        : Math.max(tagStart + 0.08, lineEnd);
    units.push({
      text,
      start: Math.max(lineStart, tagStart),
      end: Math.min(Math.max(lineEnd, tagStart + 0.08), nextStart),
      lineIndex,
    });
  }
  return units.length > 0 ? units : null;
}

export interface ParsedEnhancedLine {
  start: number;
  text: string;
  translation: string | null;
  rawWithWordTags: string;
  offsetSec: number;
}

/**
 * Parse LRC with `[m:ss.xx]`, `[mm:ss:xx]`, `[offset:±ms]`, `<mm:ss.xx>` karaoke tags,
 * and automatic same-timestamp bilingual splitting (`text` + `translation`).
 */
export function parseEnhancedLrc(raw: string): ParsedEnhancedLine[] {
  if (typeof raw !== "string" || !raw.trim()) return [];

  // Extract [offset:±ms] header (positive offset shifts lyrics earlier in standard LRC)
  let offsetSec = 0;
  const offsetMatch = raw.match(LRC_OFFSET_HEADER);
  if (offsetMatch) {
    const ms = Number.parseInt(offsetMatch[1]!, 10);
    if (Number.isFinite(ms)) offsetSec = ms / 1000;
  }

  const entries: RawParsedEntry[] = [];
  let ordinal = 0;

  for (const rawLine of raw.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || LRC_META_TAG.test(trimmed) || LRC_OFFSET_HEADER.test(trimmed)) continue;

    ENHANCED_LRC_TAG.lastIndex = 0;
    const matches = Array.from(trimmed.matchAll(ENHANCED_LRC_TAG));
    if (matches.length === 0) continue;

    const rawBody = trimmed.replace(ENHANCED_LRC_TAG, "").trim();
    const cleanText = rawBody.replace(INLINE_WORD_TAG, "").trim();
    if (!cleanText || isMetadataContent(cleanText)) continue;

    for (const m of matches) {
      const rawStart = parseTimeTag(m[1]!, m[2]!, m[3]);
      const start = Math.max(0, rawStart - offsetSec);
      entries.push({
        start,
        text: cleanText,
        rawWithWordTags: rawBody,
        ordinal: ordinal++,
      });
    }
  }

  if (entries.length === 0) return [];
  entries.sort((a, b) => a.start - b.start || a.ordinal - b.ordinal);

  // Group entries sharing identical (or within 20ms) timestamps -> automatic bilingual split!
  const result: ParsedEnhancedLine[] = [];
  for (const entry of entries) {
    const prev = result[result.length - 1];
    if (prev && Math.abs(prev.start - entry.start) <= 0.02) {
      if (entry.text !== prev.text) {
        prev.translation = prev.translation ? `${prev.translation} · ${entry.text}` : entry.text;
      }
      continue;
    }
    result.push({
      start: entry.start,
      text: entry.text,
      translation: null,
      rawWithWordTags: entry.rawWithWordTags,
      offsetSec,
    });
  }

  return result;
}

/**
 * Distribute un-timestamped plain-text lyrics across the track duration weighted by character count.
 */
export function distributePlainTextLyrics(raw: string, duration: number): ParsedEnhancedLine[] {
  if (typeof raw !== "string" || !raw.trim()) return [];
  const safeDur = Math.max(12, Number.isFinite(duration) ? duration : 180);

  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.replace(ENHANCED_LRC_TAG, "").replace(INLINE_WORD_TAG, "").trim())
    .filter((l) => l.length > 0 && !LRC_META_TAG.test(l) && !isMetadataContent(l));

  if (lines.length === 0) return [];

  const introLead = Math.min(4.2, safeDur * 0.06);
  const outroTail = Math.min(5.0, safeDur * 0.08);
  const span = Math.max(6, safeDur - introLead - outroTail);

  const weights = lines.map((l) => {
    const chars = segmentLyricFilmGraphemes(l.replace(/\s+/g, "")).length;
    const punctBonus = /[。！？!?.…]$/.test(l) ? 2.5 : 0;
    return Math.max(3, chars + punctBonus);
  });
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let cursor = introLead;
  return lines.map((text, idx) => {
    const start = cursor;
    const dur = (weights[idx]! / Math.max(1, totalWeight)) * span;
    cursor += dur;
    return {
      start,
      text,
      translation: null,
      rawWithWordTags: text,
      offsetSec: 0,
    };
  });
}

function attachOneToOneTrack(
  primary: ParsedEnhancedLine[],
  secondary: readonly ParsedEnhancedLine[]
): void {
  if (primary.length === 0 || secondary.length === 0) return;
  const usedSec = new Uint8Array(secondary.length);
  const matchedSecIdx = new Int32Array(primary.length).fill(-1);

  // Pass 1: Exact timestamp lock (<= 80ms) — guarantees zero cross-line theft
  for (let i = 0; i < primary.length; i += 1) {
    if (primary[i]!.translation) continue;
    let bestIdx = -1;
    let bestDiff = 0.08;
    for (let j = 0; j < secondary.length; j += 1) {
      if (usedSec[j]) continue;
      const diff = Math.abs(secondary[j]!.start - primary[i]!.start);
      if (diff <= bestDiff) {
        bestDiff = diff;
        bestIdx = j;
      }
    }
    if (bestIdx >= 0) {
      usedSec[bestIdx] = 1;
      matchedSecIdx[i] = bestIdx;
      primary[i]!.translation = secondary[bestIdx]!.text;
    }
  }

  // Pass 2: One-to-one monotonic fuzzy alignment (<= 450ms) for remaining unmatched lines
  let minSecIdx = 0;
  for (let i = 0; i < primary.length; i += 1) {
    if (matchedSecIdx[i]! >= 0) {
      minSecIdx = Math.max(minSecIdx, matchedSecIdx[i]! + 1);
      continue;
    }
    if (primary[i]!.translation) continue;

    // Respect next exact-locked upper bound so translations never cross over
    let maxSecIdx = secondary.length - 1;
    for (let k = i + 1; k < primary.length; k += 1) {
      if (matchedSecIdx[k]! >= 0) {
        maxSecIdx = matchedSecIdx[k]! - 1;
        break;
      }
    }

    let bestIdx = -1;
    let bestDiff = 0.45;
    for (let j = minSecIdx; j <= maxSecIdx; j += 1) {
      if (usedSec[j]) continue;
      const diff = Math.abs(secondary[j]!.start - primary[i]!.start);
      if (diff <= bestDiff) {
        bestDiff = diff;
        bestIdx = j;
      }
    }
    if (bestIdx >= 0) {
      usedSec[bestIdx] = 1;
      minSecIdx = bestIdx + 1;
      primary[i]!.translation = secondary[bestIdx]!.text;
    }
  }
}

function attachExternalTranslations(
  primary: ParsedEnhancedLine[],
  externalTranslationText: string,
  externalTranslitText: string
): void {
  const transLines = parseEnhancedLrc(externalTranslationText);
  const translitLines = parseEnhancedLrc(externalTranslitText);

  attachOneToOneTrack(primary, transLines);
  attachOneToOneTrack(primary, translitLines);
}

// ---------------------------------------------------------------------------
// Public Four-Layer Lyrics Resolver + Poetic MV Generator
// ---------------------------------------------------------------------------

export interface ArkLyricsEngineInput {
  songId: string | null;
  title: string;
  artist: string;
  album: string;
  duration: number;
  storedLyric?: LyricData | null;
  lyricsText?: string;
  translationLyricsText?: string;
  transliterationLyricsText?: string;
  lyricFillMode?: number;
  cachedLinerNote?: string | null;
  emotion?: ArkEmotionHint | null;
}

export function resolveArknightsLyrics(input: ArkLyricsEngineInput): ArkLyricsResolutionResult {
  const safeDuration = Math.max(12, Number.isFinite(input.duration) ? input.duration : 180);
  const fillMode = Math.round(Number.isFinite(input.lyricFillMode) ? input.lyricFillMode! : 0);

  // Mode 2: Force Official Poetic MV Script regardless of embedded lyrics
  if (fillMode === 2) {
    return {
      lines: [],
      hasRealLyrics: false,
      sourceKind: "poetic-mv",
      firstLyricStart: null,
    };
  }

  let parsed: ParsedEnhancedLine[] = [];
  let sourceKind: ArkLyricsResolutionResult["sourceKind"] = "poetic-mv";

  // Layer 1: useLyricsCoverStore user-imported / edited lyrics
  if (
    input.storedLyric &&
    Array.isArray(input.storedLyric.lines) &&
    input.storedLyric.lines.length > 0
  ) {
    const sorted = [...input.storedLyric.lines]
      .filter(
        (l) => typeof l.text === "string" && l.text.trim().length > 0 && !isMetadataContent(l.text)
      )
      .sort((a, b) => a.time - b.time);

    if (sorted.length > 0) {
      for (const l of sorted) {
        const prev = parsed[parsed.length - 1];
        if (prev && Math.abs(prev.start - l.time) <= 0.02 && !l.translation) {
          if (l.text.trim() !== prev.text) {
            prev.translation = prev.translation
              ? `${prev.translation} · ${l.text.trim()}`
              : l.text.trim();
          }
          continue;
        }
        parsed.push({
          start: Math.max(0, l.time),
          text: l.text.trim(),
          translation: l.translation?.trim() || null,
          rawWithWordTags: l.text.trim(),
          offsetSec: 0,
        });
      }
      sourceKind = "store-lrc";
    }
  }

  // Layer 2 & 3: song.lyrics enhanced LRC parser
  if (parsed.length === 0 && input.lyricsText && input.lyricsText.trim().length > 0) {
    const lrcParsed = parseEnhancedLrc(input.lyricsText);
    if (lrcParsed.length > 0) {
      parsed = lrcParsed;
      sourceKind = "song-lrc";
    } else {
      // Layer 4: un-timestamped plain text distributed by weighted character count
      const plainParsed = distributePlainTextLyrics(input.lyricsText, safeDuration);
      if (plainParsed.length > 0) {
        parsed = plainParsed;
        sourceKind = "plain-text";
      }
    }
  }

  if (parsed.length === 0) {
    return {
      lines: [],
      hasRealLyrics: false,
      sourceKind: fillMode === 1 ? "minimal-instrumental" : "poetic-mv",
      firstLyricStart: null,
    };
  }

  attachExternalTranslations(
    parsed,
    input.translationLyricsText ?? "",
    input.transliterationLyricsText ?? ""
  );

  // Convert to full ArkResolvedLyricLine with inline karaoke or estimateLineUnits()
  const lines: ArkResolvedLyricLine[] = parsed.map((item, idx) => {
    const nextStart = parsed[idx + 1]?.start ?? safeDuration;
    const tEnd = Math.max(item.start + 0.35, Math.min(safeDuration, nextStart));
    const lineDur = Math.max(0.35, tEnd - item.start);
    const visibleChars = segmentLyricFilmGraphemes(item.text.replace(/\s+/g, "")).length;
    // Complete reveal within <=56% of line duration so fast-paced / rap lines always retain >=44% full-line reading dwell
    const maxReveal = Math.max(0.28, lineDur * 0.56);
    const revealSpan = clamp(visibleChars * 0.095, Math.min(0.28, maxReveal), maxReveal);
    const tRevealEnd = Math.min(tEnd, item.start + revealSpan);

    const inlineUnits = parseInlineWordUnits(
      item.rawWithWordTags,
      item.start,
      tRevealEnd,
      idx,
      item.offsetSec
    );
    const wordUnits = inlineUnits ?? estimateLineUnits(item.text, item.start, tRevealEnd, idx);

    return {
      index: idx,
      tStart: item.start,
      tEnd,
      tRevealEnd,
      text: item.text,
      translation: item.translation,
      wordUnits,
      source:
        sourceKind === "store-lrc"
          ? "store-lrc"
          : sourceKind === "plain-text"
            ? "plain-text"
            : "song-lrc",
    };
  });

  return {
    lines,
    hasRealLyrics: true,
    sourceKind,
    firstLyricStart: lines[0]?.tStart ?? null,
  };
}

/**
 * Pick a poetic entry for a given art style (`styleId` 0..5) and deterministic offset.
 */
export function pickStylePoeticEntry(styleId: number, seed: number): ArkPoeticEntry {
  const bank =
    ARK_STYLE_POETIC_BANK[clamp(Math.round(styleId), 0, ARK_STYLE_POETIC_BANK.length - 1)] ??
    ARK_STYLE_POETIC_BANK[0]!;
  return bank[Math.abs(seed) % bank.length]!;
}

/**
 * Build a full official-MV poetic storyboard for tracks without lyrics (or `lyricFillMode === 2`).
 * - Cadence: 4.8s–7.2s/shot (3.5s–4.5s during chorus peaks; ~28–36 shots for a 3-minute track).
 * - Fuses valid cached `useLinerNotesStore` notes (filtered via `isOldRepetitiveFallback`)
 *   + emotion quadrant + 6-style curated bilingual MV poetic bank.
 */
export function buildPoeticMvDraftLines(options: {
  title: string;
  artist: string;
  album: string;
  duration: number;
  seed: string;
  minimalMode: boolean;
  cachedLinerNote?: string | null;
  emotion?: ArkEmotionHint | null;
  resolveStyleIdAtTime: (t: number) => number;
}): Array<{
  section: "intro" | "verse" | "pre-chorus" | "chorus" | "bridge" | "outro";
  tStart: number;
  tEnd: number;
  tRevealEnd: number;
  text: string;
  translation: string | null;
  subLabel: string;
}> {
  const safeDuration = Math.max(24, Number.isFinite(options.duration) ? options.duration : 180);
  const safeTitle = options.title.trim() || "TERRA INFINITE CANVAS";
  const safeArtist = options.artist.trim() || "MONSTER SIREN RECORDS";
  const safeAlbum = options.album.trim() || "ARKNIGHTS OFFICIAL MV";

  // Target 4.8s–7.2s average shot cadence (3min -> ~30–34 shots; 210s -> ~34 shots; bounded 16..38 for >= 80s tracks)
  const rawCount = Math.round(safeDuration / 5.8);
  const nodeCount =
    safeDuration < 60 ? clamp(Math.round(safeDuration / 4.8), 6, 14) : clamp(rawCount, 16, 38);

  const baseHash = hashString(options.seed);
  const validLinerNote =
    options.cachedLinerNote && !isOldRepetitiveFallback(options.cachedLinerNote)
      ? options.cachedLinerNote.trim()
      : null;

  // Assign dramatic section arc across the timeline (chorus windows faster 3.5s–4.5s feel)
  const sections: Array<"intro" | "verse" | "pre-chorus" | "chorus" | "bridge" | "outro"> = [];
  const weights: number[] = [];

  for (let i = 0; i < nodeCount; i += 1) {
    const frac = i / Math.max(1, nodeCount - 1);
    let sec: "intro" | "verse" | "pre-chorus" | "chorus" | "bridge" | "outro";
    if (i === 0) sec = "intro";
    else if (i === nodeCount - 1) sec = "outro";
    else if ((frac >= 0.28 && frac <= 0.44) || (frac >= 0.66 && frac <= 0.84)) sec = "chorus";
    else if ((frac >= 0.21 && frac < 0.28) || (frac >= 0.6 && frac < 0.66)) sec = "pre-chorus";
    else if (frac >= 0.5 && frac < 0.6) sec = "bridge";
    else sec = "verse";

    sections.push(sec);
    // Chorus shots are brisker (weight ~0.72 -> 3.5–4.5s), verse/bridge 4.8–7.2s
    const jitter = ((baseHash + i * 37) % 100) / 100;
    const w =
      sec === "intro" || sec === "outro"
        ? 1.15
        : sec === "chorus"
          ? 0.68 + jitter * 0.16
          : 0.94 + jitter * 0.28;
    weights.push(w);
  }

  const totalW = weights.reduce((a, b) => a + b, 0);
  const usedIndicesByStyle = new Map<number, number>();
  let cursor = 0;

  return sections.map((section, idx) => {
    const dur = (weights[idx]! / Math.max(0.01, totalW)) * safeDuration;
    const tStart = cursor;
    const tEnd = idx === nodeCount - 1 ? safeDuration : cursor + dur;
    cursor = tEnd;

    const styleId = options.resolveStyleIdAtTime(tStart);
    const styleOffset = usedIndicesByStyle.get(styleId) ?? 0;
    usedIndicesByStyle.set(styleId, styleOffset + 1);

    if (idx === 0) {
      return {
        section: "intro",
        tStart,
        tEnd,
        tRevealEnd: Math.min(tEnd, tStart + Math.min(2.0, dur * 0.52)),
        text: safeTitle,
        translation: `${safeArtist} · ${safeAlbum}`,
        subLabel: "OPENING // TITLE SEQUENCE",
      };
    }

    if (idx === nodeCount - 1) {
      return {
        section: "outro",
        tStart,
        tEnd,
        tRevealEnd: Math.min(tEnd, tStart + Math.min(2.0, dur * 0.52)),
        text: safeTitle,
        translation: `${safeArtist} · FINALE`,
        subLabel: "FINALE // END CREDITS",
      };
    }

    if (options.minimalMode) {
      const minimalTitles = [
        { text: safeTitle, sub: "MOVEMENT // 01", trans: safeArtist },
        { text: safeArtist, sub: "RESONANCE // SIGNAL", trans: safeAlbum },
        { text: safeAlbum, sub: "ARCHIVE // ACOUSTIC", trans: safeTitle },
        {
          text: `CHAPTER ${String(idx).padStart(2, "0")}`,
          sub: section.toUpperCase(),
          trans: safeTitle,
        },
      ];
      const pick = minimalTitles[(idx + baseHash) % minimalTitles.length]!;
      return {
        section,
        tStart,
        tEnd,
        tRevealEnd: Math.min(tEnd, tStart + Math.min(1.8, dur * 0.5)),
        text: pick.text,
        translation: pick.trans,
        subLabel: pick.sub,
      };
    }

    // Fuse valid cached AI liner note on an early dramatic verse/pre-chorus beat
    if (validLinerNote && idx === 2) {
      return {
        section,
        tStart,
        tEnd,
        tRevealEnd: Math.min(tEnd, tStart + Math.min(2.4, dur * 0.62)),
        text: validLinerNote,
        translation: `${safeTitle} · LINER NOTES`,
        subLabel: "LINER NOTE // CURATED",
      };
    }

    // Interleave track metadata naturally at the mid-track bridge so MV credits breathe
    if (idx === Math.floor(nodeCount * 0.5)) {
      return {
        section,
        tStart,
        tEnd,
        tRevealEnd: Math.min(tEnd, tStart + Math.min(2.0, dur * 0.55)),
        text: safeTitle,
        translation: `${safeArtist} // ${safeAlbum}`,
        subLabel: "INTERMEZZO // CREDIT PLATE",
      };
    }

    // Emotion-biased selection inside the active art style's 20-entry poetic bank
    const emotionShift =
      options.emotion && Number.isFinite(options.emotion.x) && Number.isFinite(options.emotion.y)
        ? (options.emotion.x >= 0 ? 0 : 7) + (options.emotion.y >= 0 ? 0 : 4)
        : 0;
    const entry = pickStylePoeticEntry(styleId, baseHash + emotionShift + styleOffset * 3);

    return {
      section,
      tStart,
      tEnd,
      tRevealEnd: Math.min(tEnd, tStart + Math.min(2.2, dur * 0.6)),
      text: entry.text,
      translation: entry.translation,
      subLabel: `${section.toUpperCase()} // ${entry.code}`,
    };
  });
}
