import { GARAGE_TIERS, KARTS, SERIES } from "./garage.js?v=bb4d1fdd";
export { GARAGE_TIERS, KARTS, SERIES };
import { EXPANSION_TRACKS } from "./catalog.js?v=bb4d1fdd";
import * as T from "./vendor/three.module.js";
// Speed affects almost every metre, acceleration only the approach to
// cruise. Budget much smaller differences in the former. A driver's ratios
// never change with class, race position or the controller used.
export const CHARACTERS = [
  {
    id: "gold",
    name: "小金毛",
    tag: "元气领跑员",
    color: "#eeae55",
    speed: 1,
    accel: 1.08,
    grip: 1.05,
  },
  {
    id: "white",
    name: "小白",
    tag: "漂移小天才",
    color: "#74b8b2",
    speed: 1.0005,
    accel: 1.035,
    grip: 1.195,
  },
  {
    id: "dora",
    name: "哆啦 A 梦",
    tag: "口袋里的惊喜",
    color: "#36a4df",
    speed: 0.99925,
    accel: 1.15,
    grip: 1,
  },
  {
    id: "mario",
    name: "马里奥",
    tag: "全能老司机",
    color: "#e65f53",
    speed: 1.002,
    accel: 1,
    grip: 1.04,
  },
  {
    id: "bunny",
    name: "桃桃兔",
    tag: "轻巧弯道王",
    color: "#e99fbe",
    speed: 0.9985,
    accel: 1.14,
    grip: 1.15,
  },
  {
    id: "bear",
    name: "薄荷熊",
    tag: "稳稳向前冲",
    color: "#71bbae",
    speed: 1.00225,
    accel: 0.94,
    grip: 1.07,
  },
  {
    id: "nova",
    name: "星星队长",
    tag: "星际赛车手",
    color: "#f5ba46",
    speed: 1.0005,
    accel: 1.06,
    grip: 1.08,
  },
  {
    id: "milo",
    name: "泡泡探险家",
    tag: "快乐巡航员",
    color: "#a388d5",
    speed: 0.9996,
    accel: 1.12,
    grip: 1.125,
  },
];
export const TRACKS = [
  {
    id: "meadow",
    theme: 0,
    name: "花田晴空环线",
    tag: "FLOWER VALLEY",
    desc: "大风车、花田与长长的加速直道",
    level: "推荐首赛",
    width: 16,
    sky: 0x8bd5f0,
    fog: 0xc3e6ed,
    ground: 0x7abc57,
    road: 0x5c7083,
    curb: 0xf3a981,
    accent: "#e8a057",
    points: [
      [0, 0, 0],
      [8, 0, 95],
      [80, 3, 158],
      [158, 6, 130],
      [188, 4, 48],
      [137, 1, -15],
      [157, 0, -88],
      [75, 1, -125],
      [-18, 3, -87],
    ],
  },
  {
    id: "candy",
    theme: 1,
    name: "蜜桃糖果海湾",
    tag: "CANDY COAST",
    desc: "奶油弯道、糖果路灯与薄荷海",
    level: "弯道练习",
    width: 16,
    sky: 0xccecf2,
    fog: 0xefe6ee,
    ground: 0xeccab1,
    road: 0x87738d,
    curb: 0xf0abc8,
    accent: "#dc86ad",
    points: [
      [0, 1, 0],
      [5, 1, 88],
      [70, 4, 132],
      [142, 6, 98],
      [172, 3, 25],
      [102, 1, -19],
      [157, 2, -90],
      [110, 0, -153],
      [23, 0, -113],
      [-46, 2, -50],
    ],
  },
  {
    id: "starlight",
    theme: 2,
    name: "星光云端公路",
    tag: "STARDUST WAY",
    desc: "在发光的弯道上追逐流星",
    level: "进阶挑战",
    width: 17,
    sky: 0x202747,
    fog: 0x303757,
    ground: 0x37446e,
    road: 0x5b658a,
    curb: 0x93a4f5,
    accent: "#8f9fe9",
    points: [
      [0, 3, 0],
      [0, 6, 87],
      [62, 14, 141],
      [133, 18, 118],
      [169, 11, 43],
      [113, 5, -18],
      [149, 12, -100],
      [70, 18, -144],
      [-22, 10, -100],
      [-52, 4, -48],
    ],
  },
  // v2.8: six more tracks in five themes (two new: snow and desert), for
  // the 冒险杯 and the 大师杯. `pads` places the boost pads (fraction of the
  // lap, lane) on straights; the first three tracks keep their v2.7 pads.
  {
    id: "pier",
    theme: 1,
    name: "棉花糖码头",
    tag: "MARSHMALLOW PIER",
    desc: "沿着海湾的栈桥，连续 S 弯接长直道",
    level: "冒险杯",
    width: 16,
    accent: "#e889b3",
    pads: [[0.168, 3], [0.598, -3], [0.754, 3]],
    points: [[0, 1, 0], [4, 1, 70], [40, 2, 112], [96, 3, 104], [118, 2, 62], [158, 1, 40], [200, 2, 64], [214, 3, 118], [258, 2, 140], [290, 1, 96], [262, 0, 22], [214, 0, -30], [140, 0, -52], [70, 0, -78], [16, 1, -50]],
  },
  {
    id: "snowfall",
    theme: 3,
    name: "雪绒花滑道",
    tag: "SNOWFLAKE RUN",
    desc: "从雪山腰一路滑下，弯道流畅",
    level: "冒险杯",
    width: 16,
    accent: "#6fb6e8",
    pads: [[0.12, 3], [0.436, -3], [0.83, 3]],
    points: [[0, 8, 0], [-6, 10, 80], [26, 13, 150], [92, 15, 170], [150, 12, 128], [140, 9, 66], [182, 6, 20], [236, 4, 30], [262, 3, -30], [214, 2, -92], [140, 2, -104], [76, 4, -66], [26, 6, -60]],
  },
  {
    id: "oasis",
    theme: 4,
    name: "金沙绿洲",
    tag: "GOLDEN OASIS",
    desc: "最快的赛道：长直道与大半径弯",
    level: "冒险杯",
    width: 17,
    accent: "#e2a24a",
    pads: [[0.128, 3], [0.502, -3], [0.86, 3]],
    points: [[0, 0, 0], [0, 0, 120], [36, 1, 186], [104, 2, 196], [140, 2, 150], [136, 1, 80], [180, 1, 40], [250, 2, 58], [282, 1, 0], [250, 0, -66], [168, 0, -92], [90, 0, -86], [30, 0, -62]],
  },
  {
    id: "icecanyon",
    theme: 3,
    name: "冰晶峡谷",
    tag: "CRYSTAL CANYON",
    desc: "九个弯一个接一个，漂移节奏决定一切",
    level: "大师杯",
    width: 15,
    accent: "#7fd3f2",
    pads: [[0.192, 3], [0.45, -3], [0.798, 3]],
    points: [[0, 4, 0], [0, 6, 70], [-26, 9, 120], [-6, 12, 170], [50, 13, 182], [86, 11, 146], [80, 9, 96], [118, 8, 66], [176, 9, 84], [214, 8, 136], [262, 7, 120], [270, 5, 60], [226, 4, 18], [232, 3, -40], [184, 2, -84], [116, 2, -70], [70, 2, -96], [22, 3, -62]],
  },
  {
    id: "redrock",
    theme: 4,
    name: "赤岩峡谷",
    tag: "RED ROCK CANYON",
    desc: "红岩之间的急弯与连续变向",
    level: "大师杯",
    width: 15,
    accent: "#d9673f",
    pads: [[0.198, 3], [0.498, -3], [0.864, 3]],
    points: [[0, 2, 0], [8, 3, 66], [-24, 5, 112], [6, 7, 158], [64, 8, 170], [96, 6, 124], [70, 4, 78], [110, 3, 40], [170, 4, 54], [204, 6, 104], [250, 6, 92], [252, 4, 30], [214, 2, -30], [150, 1, -54], [110, 1, -22], [58, 1, -56], [8, 1, -46]],
  },
  {
    id: "ladder",
    theme: 2,
    name: "银河天梯",
    tag: "GALAXY LADDER",
    desc: "之字形发卡弯一路爬上星空，再长长地俯冲下来",
    level: "大师杯",
    width: 16,
    accent: "#a98cf5",
    pads: [[0.314, 3], [0.47, -3], [0.716, 3]],
    points: [[0, 3, 0], [0, 5, 70], [30, 8, 112], [96, 11, 114], [146, 13, 126], [150, 15, 166], [104, 17, 176], [44, 19, 178], [-4, 20, 192], [-2, 21, 232], [48, 22, 244], [118, 23, 246], [182, 21, 222], [206, 17, 160], [204, 13, 92], [184, 9, 30], [140, 6, -16], [86, 4, -44], [34, 3, -52], [2, 3, -34]],
  },
  {
    id: "orchard", theme: 0, name: "风铃果园", tag: "ORCHARD RUN",
    desc: "沿果棚长直道蓄速，穿过连弯回到钟楼", level: "巡回杯", width: 18, accent: "#ae8747",
    pads: [[0.104, 3], [0.545, -3], [0.837, 3]],
    points: [[0,1,0],[0,1,76],[22,3,143],[86,6,168],[152,5,143],[175,4,89],[158,3,46],[197,2,-13],[183,1,-70],[118,1,-108],[63,1,-92],[18,1,-61]],
  },
  {
    id: "beacon", theme: 1, name: "灯塔回潮湾", tag: "BEACON HARBOUR",
    desc: "绕过灯塔双顶点弯，沿堤岸回切入湾", level: "巡回杯", width: 16, accent: "#c77d66",
    pads: [[0.111, 3], [0.502, -3], [0.777, 3]],
    points: [[0,2,0],[0,2,73],[-31,4,128],[-17,6,180],[40,7,191],[88,6,154],[92,3,98],[141,2,71],[205,2,82],[237,4,39],[213,5,-17],[153,4,-31],[104,2,-76],[51,2,-87],[9,2,-52]],
  },
  {
    id: "observatory", theme: 2, name: "天文台折返线", tag: "ORBIT SUMMIT",
    desc: "爬上天文台山脊，在连续回头弯间衔接氮气", level: "巡回杯", width: 15, accent: "#9d94d7",
    pads: [[0.082, 3], [0.427, -3], [0.796, 3]],
    points: [[0,2,0],[0,4,61],[-36,8,103],[-44,12,155],[-7,17,183],[45,22,160],[84,24,179],[132,23,164],[137,20,120],[88,18,88],[93,15,43],[151,12,31],[200,9,51],[239,7,26],[233,5,-24],[182,3,-55],[119,3,-48],[65,2,-76],[15,2,-56]],
  },
  ...EXPANSION_TRACKS,
];
// Themes (v2.8): the look of a track (ATMOS in art.js), its music, and the
// garage's grouping of tracks, KartRider style.
export const THEMES = [
  { id: "meadow", name: "花田", time: "正午", icon: "🌼" },
  { id: "candy", name: "糖果海湾", time: "夕阳", icon: "🍑" },
  { id: "star", name: "星光", time: "星夜", icon: "✨" },
  { id: "snow", name: "冰雪", time: "清晨", icon: "❄️" },
  { id: "desert", name: "沙漠", time: "午后", icon: "🌵" },
  { id: "harbour", name: "港区", time: "晨光", icon: "⚓" },
  { id: "grove", name: "竹林", time: "薄雾", icon: "🎋" },
  { id: "citadel", name: "古城", time: "晚照", icon: "🏮" },
  { id: "orbit", name: "太空", time: "星环", icon: "🪐" },
  { id: "mine", name: "矿山", time: "矿灯", icon: "⛏️" },
  { id: "reef", name: "海底", time: "蓝潮", icon: "🐠" },
];
export const themeOf = (index) => TRACKS[index]?.theme ?? index;
// Cups (v2.8): three races each, item or speed rules.
export const CUPS = [
  { id: "sunny", name: "晴空杯", tag: "SUNNY CUP", icon: "🌼", level: "入门", tracks: [0, 1, 2] },
  { id: "adventure", name: "冒险杯", tag: "ADVENTURE CUP", icon: "🧭", level: "进阶", tracks: [5, 4, 3] },
  { id: "master", name: "大师杯", tag: "MASTER CUP", icon: "👑", level: "高手", tracks: [7, 8, 6] },
  { id: "tour", name: "巡回杯", tag: "TOUR CUP", icon: "🧭", level: "五星执照", license: 5, tracks: [9, 10, 11] },
  { id: "sail", name: "启航杯", tag: "FIRST VOYAGE", icon: "⛴️", license: 1, level: "1星执照", tracks: [12,13,14] },
  { id: "terra", name: "风土杯", tag: "TERRA CUP", icon: "🌾", license: 2, level: "2星执照", tracks: [15,16,17] },
  { id: "relay", name: "接力杯", tag: "RELAY CUP", icon: "📡", license: 3, level: "3星执照", tracks: [18,19,20] },
  { id: "wards", name: "街巷杯", tag: "QUARTER CUP", icon: "🏮", license: 3, level: "3星执照", tracks: [21,22,23] },
  { id: "trek", name: "远征杯", tag: "EXPEDITION CUP", icon: "🧊", license: 4, level: "4星执照", tracks: [24,25,26] },
  { id: "summit", name: "山海杯", tag: "SUMMIT CUP", icon: "⛰️", license: 4, level: "4星执照", tracks: [27,28,29] },
  { id: "apex", name: "巅峰杯", tag: "APEX CUP", icon: "🏁", license: 5, level: "5星执照", tracks: [30,31,32] },
  // One expedition. Its five selectable routes always stay at the same star
  // rating for all three legs. Each has an independent record and checkpoint.
  ...["初航","穿行","追逐","疾驰","极限"].map((level, i) => ({
    id: "expedition-" + (i+1), name: "探险 · " + level, tag: "EXPEDITION " + (i+1),
    icon: "🪐", license: i+1, level, tracks: [33 + 3*i, 34 + 3*i, 35 + 3*i],
  })),
];
// Ordered separately from CUPS: storage keys and original schedules stay intact.
export const CUP_GROUPS = [
  { name: "入门", routes: [0,4,1,5] },
  { name: "进阶", routes: [6,7,8,9] },
  { name: "高手", routes: [2,3,10] },
  { name: "探险", routes: [11,12,13,14,15] },
];
export const ITEMS = {
  boost: { name: "冲刺蘑菇", icon: "🍄", desc: "短时极速冲刺" },
  shell: { name: "追踪红壳", icon: "🐢", desc: "追击前方最近的车手" },
  banana: { name: "捣蛋香蕉", icon: "🍌", desc: "留在身后，让对手打滑" },
  shield: { name: "泡泡护盾", icon: "🫧", desc: "6 秒内抵挡一次攻击" },
  star: { name: "无敌星星", icon: "⭐", desc: "5 秒加速，免疫攻击" },
  bolt: { name: "惊喜闪电", icon: "⚡", desc: "干扰前方车手" },
  rocket: { name: "火箭冲刺", icon: "🚀", desc: "落后时才会出现：自动高速冲刺，撞开挡路的车" },
};
export const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
// Tap steering is on or off, so its feel is in how fast the wheel follows
// the thumb (rates per second; v2.6 used 11 both ways and 9 for the tyres).
// Turning in is a little quicker, and letting go centres the wheel faster
// still. Measured on a straight: the kart reaches half its sideways speed in
// 150 ms (167 before); lifting the thumb at full lock it coasts 1.1 m
// further across (1.5 before); a 0.1 s tap moves it 0.7 m (0.8 before). Top
// sideways speed, and so the line through a bend, are unchanged.
export const STEER = { turn: 13, release: 17, grip: 10.5 };
// Drift tiers (blue / orange / purple), shared with the HUD and effects.
// Mario Kart mini-turbo / KartRider instant boost: the longer the drift is
// held (faster when steering into it), the bigger the release. Each tier
// grants a boost time and an instant speed kick, the "push in the back" V2
// lacked: it only raised the target speed and eased toward it at 1.6/s, so
// a blue boost was over before it was felt.
// A controlled countersteer on the way out of a bend straightens the
// chassis. Only the part of the slide actually spent turning counts.
export const CUT = { bendTime: .24, minCharge: .32, mini: .52, kick: 1.9, reserve: 7 };
export const RUSH_SECONDS = 6;
export const DRIFT = {
  levels: [0, 0.65, 1.25, 2.0], // seconds of charge
  boost: [0, 1.0, 1.6, 2.3], // seconds of boost
  kick: [0, 3.5, 5, 7], // m/s added on release
};
export const driftLevel = (charge) =>
  charge >= DRIFT.levels[3] ? 3 : charge >= DRIFT.levels[2] ? 2 : charge >= DRIFT.levels[1] ? 1 : 0;
// Character specials (必杀技), Double Dash / KartRider style: a gauge fills
// from drift boosts, coins, landing hits (and a little from being hit or
// from time); when full, the special fires from its own button.
const PERFECT_WINDOW = 8, PERFECT_COOLDOWN = 2.5;
const MIN_LOCK_GAP = 1.5;
export const SPECIALS = {
  gold: { name: "元气三连冲", icon: "💨", desc: "自动接力三次短冲，出弯时开启" },
  white: { name: "完美漂移", icon: "🌀", desc: `${PERFECT_WINDOW} 秒内漂移直接触发紫火，间隔 ${PERFECT_COOLDOWN} 秒，不回充必杀` },
  dora: { name: "四次元口袋", icon: "🎒", desc: "立即短冲，空道具格各补给一件道具" },
  mario: { name: "火球连发", range: 70, icon: "🔥", desc: "借火球后坐力短冲，向前方三条线发射火球" },
  bunny: { name: "蹦蹦跳", icon: "🐰", desc: "高高跳起，越过一切障碍并加速" },
  bear: { name: "熊抱冲撞", icon: "🐻", desc: "锁定前方最近的车冲撞，无目标时直冲 3 秒" },
  nova: { name: "流星雨", range: 220, icon: "☄️", desc: "乘星光冲刺，流星砸向前方最近的三位车手" },
  milo: { name: "泡泡护航", icon: "🫧", desc: "5 秒大泡泡，可挡两次攻击并短冲" },
};
// Gauge gains (out of 100).
export const GAUGE = { drift: [0, 9, 13, 19], coin: 6, landed: 15, hurt: 12, perSecond: 1.5 };
// AI class affects equipment choice, control and decision timing only.
// Aggression applies to an available target regardless of who drives it.
// A missed opportunity delays the next decision, never the kart itself.
export const AI_SKILL = {
  easy: { aggression: 0.3, dodge: 0.45, cornerDrift: 0.35, start: 0.15, garage: 2, editions: [1,1,0,0], retry: 1.0, liftCurve: 0.024, entry: 24, nitro: [0.8, 2.5] },
  normal: { aggression: 0.5, dodge: 0.75, cornerDrift: 0.6, start: 0.3, garage: 4, editions: [1,1,1,0], retry: 0.72, liftCurve: 0.035, entry: 28, nitro: [0.8, 2.5] },
  hard: { aggression: 0.7, dodge: 0.95, cornerDrift: 0.85, start: 0.5, garage: 7, editions: [1,2,2,2], retry: 0.42, liftCurve: 0.049, entry: 32, nitro: [0.8, 2.5] },
  master: { aggression: 0.8, dodge: 0.98, cornerDrift: 0.97, start: 0.85, garage: 8, editions: [1,2,3,4], retry: 0.2, liftCurve: 0.075, entry: 38, nitro: [0.25, 0.9] },
};
const skill = (d) => AI_SKILL[d] || AI_SKILL.normal;
export const DIFFICULTIES = Object.keys(AI_SKILL);
// Cornering: the outward push in a bend is curvature x speed^2 x PUSH (in
// lane metres per second). Plain steering can hold an ordinary bend; a
// tight one taken flat out needs a drift (or lifting off), as in KartRider.
export const CORNER = { push: 0.098, max: 8.5, driftPush: 0.6, scrub: 0.05 };
// Outward push of a bend (lane m/s), capped just above what full steering
// can hold, so the tightest hairpins call for a drift but never fling a kart.
export const cornerPush = (curve, speed, drifting) =>
  clamp(curve * speed * speed * CORNER.push, -CORNER.max, CORNER.max) * (drifting ? CORNER.driftPush : 1);
// Speed race (竞速赛), KartRider style: no items, coins or specials; drifting
// fills a nitro gauge that stores up to two charges, fired from a button.
export const NITRO_RULES = { perDriftSecond: 42, release: [0, 8, 13, 19], draft: 20, max: 2, boost: 2.3, kick: 8 };
// Bear's ram (熊抱冲撞): locks on to the nearest kart ahead within `range` m
// and chases with a fixed motor setting, independent of the other kart.
// The chase lasts until it connects (at most `chase` s; 3 s with no target).
const FIRE_SPEED = 77; // fixed, including against the leader
export const BEAR_RAM = { range: 50, top: 61, chase: 4.5, reach: 2.9, straightScale: 1.49 };
const GOLD_DASH = { duration: 1, kick: 4, gap: .9 };
// Slipstream (尾流), both modes: sit close behind a kart in its line for a
// moment and you are pulled past with a short boost.
export const DRAFT = { min: 3.5, max: 16, lane: 1.8, charge: 1.1, boost: 1, kick: 3 };
// At equal distances, count tight curvature and genuine changes of direction.
// Narrow roads, vertical relief and additional linked sectors add difficulty.
export function trackStars(track) {
  let tight = 0;
  const turns = [];
  for (let i = 0; i < 120; i++) {
    const curve = track.curvature(i * track.length / 120);
    if (Math.abs(curve) > 0.02) tight++;
    if (Math.abs(curve) > 0.006) turns.push(Math.sign(curve));
  }
  const switches = turns.filter((d, i) => d !== turns[(i + turns.length - 1) % turns.length]).length;
  const heights = track.points.map(p => p.y);
  const score = tight / 10 + switches * 0.3 + (Math.max(...heights) - Math.min(...heights)) / 10
    + (17 - track.width) * 0.35 + (track.config.points.length - 9) * 0.1;
  return 1 + [4, 5.1, 5.8, 7.8].filter(limit => score >= limit).length;
}

// Start boost (起步加速), KartRider style: press (touch anywhere on the
// steering halves, the drift button, or ↑ / Space / Shift) at the moment the
// countdown runs out. A press up to `window` s before GO counts (`perfect`
// within the last moment), and so does one up to `late` s after GO
// (`latePerfect` right at it). Holding on from earlier than that is too early.
export const START = { window: 0.9, perfect: 0.3, late: 0.35, latePerfect: 0.12 };
// Drift economy (v2.6). A drift pays for its boost, as in KartRider: it
// scrubs speed, a lot on a straight and little through a bend it follows,
// and it charges (sparks and nitro) in proportion to how much bend it is
// taking. Drifting every bend wins; holding one drift down a straight or
// along a rail no longer does. `bendRef` is the curvature counted as a full
// bend; `straight*` are the rates on a straight (x the full rate); `drag` is
// the speed scrub in a full bend .. on a straight.
export const DRIFT_ECON = { bendRef: 0.012, straightCharge: 0.3, straightNitro: 0.12, drag: [0.02, 0.12] };
// How far into a bend a drift is turning: 1 through a proper bend, 0 on a
// straight or against the bend.
export const driftBend = (curve, direction) => clamp((-(direction || 0) * curve) / DRIFT_ECON.bendRef, 0, 1);
// The rails are solid (v2.6): a kart that reaches one bounces off it (the
// sideways speed comes back, scaled by `restitution`, plus up to `kick` m/s
// from the forward speed), loses speed by how square it hit (`graze` .. `hard`
// of its speed, at most `maxLoss` m/s at once) and loses its drift charge.
export const WALL = { restitution: 0.55, kick: 3, max: 9, graze: 0.05, hard: 0.22, maxLoss: 9, cooldown: 0.35 };
// Kart contact (v2.6): karts bounce off each other. A side hit sends both
// apart at `side` m/s plus `closing` x the closing speed (at most `max`); a
// rear-end costs the kart behind most of its closing speed and shoves the one
// in front. Sideways bounces decay over about `decay`^-1 s.
export const BUMP = { side: 2.4, closing: 0.5, max: 6.5, rear: 0.75, rearMin: 1.2, rearMax: 8, front: 0.35, frontMax: 3, decay: 5 };
// Firing a special makes its driver invincible (必杀无敌) for a moment:
// nothing can hit or knock it, and it shrugs off bumps. Gold's covers its
// three dashes.
// A protective move already has two shields, a lunge can knock cars
// away. Their initial guard ends sooner than an unprotected dash.
export const SPECIAL_GUARD = { base: 3, gold: 2.7, mario: 3.6, bear: 1.8, milo: 1.3, white: 1.8, dora: 3.5 };
// Signed metres from the start. The sign selects a side of the road.
// Preserve a ground route and a clear run-out between the box rows.
const SPRING_LINES = {
  // The first landing feeds the outside speed strip. On the return
  // straight the inside spring and outside strip offer different lines.
  meadow: [110, -647],
  candy: [688],
  starlight: [-264],
  pier: [-576],
  snowfall: [-658],
  oasis: [-722],
  icecanyon: [-996],
  redrock: [-658],
  ladder: [926],
  orchard: [-236],
  beacon: [-264],
  observatory: [-756],
  quay: [-524],
  tea: [240],
  market: [440],
  clover: [-112, 586],
  fjord: [256],
  dune: [-308, 748],
  canal: [-386, 844],
  gantry: [-458],
  zenith: [-402],
  brook: [-298],
  sorbet: [-462],
  belfry: [270],
  firn: [-278],
  wadi: [-414, 790],
  freight: [592],
  terrace: [-100, 540],
  ridge: [862],
  eclipse: [292, -961],
  drydock: [968],
  cloudpass: [-630],
  citadel: [-667],
  orbital: [-268, 654],
  lode: [-266, 790],
  reef: [146, -590],
  luna: [-388, 712],
  shaft: [530],
  rays: [-428],
  relaymoon: [436],
  geode: [576, -914],
  tide: [536],
  comets: [-118, 486],
  furnace: [610],
  kelp: [-148, 588],
  eventide: [-91, 520],
  bottom: [566],
  trench: [528],
};
export const SPRING = {
  travel: 0.91, peak: 2.15, gate: 16, minSpeed: 19, clear: 0.88,
  boost: 1.05, kick: 4.2, aim: 1.92, // wheel height at the middle of the hoop
};
export function springHeight(seconds) {
  const t = clamp(seconds / SPRING.travel, 0, 1);
  return 4 * SPRING.peak * t * (1 - t);
}
// Only the camera eases into the jump. Keep the kart, collision envelope
// and ring checks on the actual parabola, including the instant of launch.
export function springViewHeight(lift) {
  const z = clamp(lift / SPRING.peak, 0, 1);
  return lift * z * (2 - z);
}
// The route viewer and the race read the same placement data, including
// courses whose artists chose the standard three acceleration strips.
export function boostCourse(track) {
  const placements = track.config.pads || [[0.2, 3], [0.48, -3], [0.77, 3]];
  return placements.map(([fraction, lane]) => ({ distance: track.length * fraction, lane }));
}
export function springCourse(track) {
  const rating = trackStars(track);
  return (SPRING_LINES[track.config.id] || []).map(n => {
    // Leave a complete driving line through the centre of the road. Keep
    // the deck, including its outside springs, inside the narrowest track.
    const side = Math.sign(n), lane = side * (rating <= 2 ? 3.8 : 3.55);
    return {
      distance: Math.abs(n), lane, half: 2.7 - (rating - 1) * .125,
      // Higher tiers need an inward correction in flight.
      target: lane - side * [0, .25, .65, 1.25, 1.87][rating - 1],
      radius: 2.29 - (rating - 1) * .14,
    };
  });
}

export const BOX_ROWS = [0.07, 0.23, 0.39, 0.55, 0.71, 0.87];
export const BOX_LANES = [-6, -3, 0, 3, 6];
export function seeded(seed = 123) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export class Track {
  constructor(index = 0) {
    this.index = index;
    this.config = TRACKS[index];
    this.width = this.config.width;
    this.curve = new T.CatmullRomCurve3(
      this.config.points.map((p) => new T.Vector3(...p)),
      true,
      "catmullrom",
      0.48,
    );
    this.curve.arcLengthDivisions = 2400;
    this.length = this.curve.getLength();
    this.points = this.curve.getSpacedPoints(1200);
    // Curvature at every spaced point (the yaw change over 6 m, as before),
    // so curvature() — called many times per physics step — is a table
    // lookup with no garbage instead of two fresh samples.
    this.curv = new Float32Array(1200);
    for (let i = 0; i < 1200; i++) this.curv[i] = this.curvatureAt((i / 1200) * this.length);
    // The driving line and the AI still use the measured centre-line distance
    // and curvature. Smooth the crossfall over metres, including across lap 0.
    let slopes = this.curv;
    const radius = Math.round(12 * slopes.length / this.length);
    for (let pass = 0; pass < 3; pass++) {
      const n = slopes.length, next = new Float32Array(n);
      let sum = 0;
      for (let j=-radius;j<=radius;j++) sum += slopes[(j+n)%n];
      for (let i=0;i<n;i++) {
        next[i] = sum / (radius*2+1);
        sum += slopes[(i+radius+1)%n] - slopes[(i+n-radius)%n];
      }
      slopes = next;
    }
    for (let i=0;i<slopes.length;i++) {
      const d = Math.min(i, slopes.length-i)*this.length/slopes.length;
      const fade = Math.max(0,Math.min(1,(d-20)/25));
      slopes[i] = .092 * Math.tanh(35*slopes[i]) * fade*fade*(3-2*fade);
    }
    this.bank = slopes;
    // Adjacent samples share tangents so the outer edge and the chase view
    // never snap sideways on a tight hairpin.
    this.tangents = this.points.slice(0,-1).map((_,i) =>
      new T.Vector3().subVectors(this.points[i+1],this.points[(i+1199)%1200]).normalize());
  }
  sample(distance, lane = 0) {
    return this.sampleInto(distance, lane, { p: new T.Vector3(), t: new T.Vector3(), right: new T.Vector3(), yaw: 0 });
  }
  // The same as sample(), written into `out` ({p, t, right, yaw}): for the
  // per-frame render loop, which would otherwise allocate every call.
  sampleInto(distance, lane, out) {
    const u = ((((distance % this.length) + this.length) % this.length) / this.length) * 1200,
      i = Math.floor(u) % 1200,
      f = u - Math.floor(u),
      a = this.points[i],
      b = this.points[(i + 1) % 1200];
    out.p.copy(a).lerp(b, f);
    out.roll = 0;
    if (this.bank) {
      const j = (i+1)%1200, slope = this.bank[i] + (this.bank[j]-this.bank[i])*f;
      out.t.copy(this.tangents[i]).lerp(this.tangents[j],f).normalize();
      const shoulder = this.width*.5+3;
      const edge = Math.max(0,Math.min(1,(Math.abs(lane)-shoulder)/9));
      const lateral = Math.sign(lane)*Math.min(Math.abs(lane),shoulder)*(1-edge);
      out.p.y += slope*lateral;
      out.roll = -Math.atan(slope);
      if (lateral) {
        out.t.y += lateral * (this.bank[j]-this.bank[i]) * 1200/this.length;
        out.t.normalize();
      }
    } else out.t.copy(b).sub(a).normalize();
    out.right.set(-out.t.z, 0, out.t.x).normalize();
    out.p.addScaledVector(out.right, lane);
    out.yaw = Math.atan2(out.t.x, out.t.z);
    return out;
  }
  curvatureAt(d) {
    const a = this.sample(d - 3).yaw,
      b = this.sample(d + 3).yaw;
    return Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 6;
  }
  curvature(d) {
    const u = ((((d % this.length) + this.length) % this.length) / this.length) * 1200,
      i = Math.floor(u) % 1200,
      f = u - Math.floor(u);
    return this.curv[i] + (this.curv[(i + 1) % 1200] - this.curv[i]) * f;
  }
}
// Continuous relative contact prevents fast pickups and projectiles tunnelling.
export function sweptContact(ax, ay, bx, by, rx, ry) {
  ax /= rx;
  bx /= rx;
  ay /= ry;
  by /= ry;
  const dx = bx - ax,
    dy = by - ay,
    a = dx * dx + dy * dy,
    t = a ? clamp(-(ax * dx + ay * dy) / a, 0, 1) : 0;
  return (ax + t * dx) ** 2 + (ay + t * dy) ** 2 <= 1;
}
// The same tune drives the garage readout and every slot on the grid.
export function fittedDriver(driver, kart) {
  return { ...driver, speed: driver.speed * kart.speed, accel: driver.accel * kart.accel, grip: driver.grip * kart.grip };
}
const CRUISE = 35, RESPONSE = 1.6;
export function straightSpec(driver, kart) {
  const c = fittedDriver(driver, kart);
  const top = CRUISE * c.speed * 3.6;
  // The solver approaches base speed exponentially. This excludes a
  // launch boost, coins, steering and slope, like a standing-start test.
  return { top, sprint: -Math.log(1 - 100 / top) / (RESPONSE * c.accel), grip: c.grip };
}

// Three staggered rows. Shuffle *places*, never identity: cup points,
// inventory and kart ownership stay bound to the same driver ID. Use a
// separate stream so choosing a starting place never re-rolls an item.
export const START_GRID = [
  [-14,-4], [-14,0], [-14,4], [-9.5,-2], [-9.5,2], [-5,-4], [-5,0], [-5,4],
];
function startingOrder(seed) {
  const draws = seeded(seed ^ 0xd1b54a35);
  const slots = START_GRID.map((_, i) => i);
  for (let i = slots.length - 1; i > 0; --i) {
    const j = Math.floor(draws() * (i+1));
    [slots[i], slots[j]] = [slots[j], slots[i]];
  }
  return slots;
}

export class Race {
  constructor({
    track = 0,
    character = "gold",
    difficulty = "normal",
    seed = Date.now(),
    laps = 3,
    format = "single",
    rules = "item", // "item" (道具赛) or "speed" (竞速赛)
    kart = "classic", // the player's kart body (KARTS)
    sameKart = false, // one-make race: all eight use this exact edition
    opponentKarts = null, // carry the seven entries across a cup and its saved rounds
  } = {}) {
    this.trial = format === "trial";
    this.rush = format === "rush";
    this.rules = this.trial || this.rush || rules === "speed" ? "speed" : "item";
    this.track = new Track(track);
    this.rng = seeded(seed);
    this.difficulty = difficulty;
    this.laps = this.rush ? 2 : this.trial ? 3 : laps;
    this.time = 0;
    this.countdown = 3.2;
    this.phase = "countdown";
    this.events = [];
    this.projectiles = [];
    this.hazards = [];
    this.finishes = [];
    this.finishWait = 0;
    this.lateStart = 0; // seconds left to press for a start boost after GO
    this.earlyPress = false;
    this.nextId = 1;
    this.racers = [];
    const order = [character, ...CHARACTERS.map((c) => c.id).filter((id) => id !== character)].slice(0, 8);
    const slots = startingOrder(seed),
      kartId = Object.hasOwn(KARTS, kart) ? kart : "classic",
      unlocked = GARAGE_TIERS.slice(0, skill(difficulty).garage).map(t => t.series),
      eligible = Object.keys(KARTS).filter(id => unlocked.includes(KARTS[id].series)),
      // Weight the actual equipment draw only. A resumed cup retains even a
      // pre-2.18 grid. No position, player level or difficulty enters physics.
      grid = eligible.flatMap(id => Array(skill(difficulty).editions[KARTS[id].edition - 1]).fill(id));
    this.kart = kartId;
    this.sameKart = !this.trial && sameKart === true;
    for (let i = 0; i < (this.trial ? 1 : 8); i++) {
      const base = CHARACTERS.find(c => c.id === order[i]),
        // Advance the draw even for a fixed grid. A replay or same-kart
        // comparison then has the same launch and decision random stream.
        entry = i === 0 ? kartId : grid[Math.floor(this.rng() * grid.length)],
        bodyId = i === 0 || this.sameKart ? kartId : eligible.includes(opponentKarts?.[i - 1]) ? opponentKarts[i - 1] : entry,
        k = KARTS[bodyId],
        c = fittedDriver(base, k),
        [distance, lane] = this.trial ? [0,0] : START_GRID[slots[i]];
      this.racers.push({
        id: i,
        gridSlot: this.trial ? 0 : slots[i],
        character: c,
        kart: bodyId,
        boostScale: k.boost,
        chargeScale: k.charge,
        name: c.name,
        distance,
        previous: distance,
        lane,
        previousLane: lane,
        lateral: 0,
        speed: 0,
        braking: false,
        steer: 0,
        boost: 0,
        boostKind: "", // drift1..3 / item / pad: picks the exhaust flame colour
        star: 0,
        shield: 0,
        stun: 0,
        invincible: 0,
        small: 0,
        drift: 0,
        driftDirection: 0,
        drifting: false,
        item: null,
        roulette: 0,
        aiItem: 3 + this.rng() * 5,
        reactTo: null, reactAt: 0,
        aiLane: (this.rng() - 0.5) * 7,
        aiTimer: 0,
        coins: 0,
        finish: null,
        padUntil: 0,
        hits: 0,
        drifts: 0,
        itemsUsed: 0,
        wallCooldown: 0,
        rescue: 0,
        // AI racecraft: committed passing side, and corner mini-turbo state.
        passSide: 0,
        passTimer: 0,
        dodgeId: 0, // hazard currently being dodged (0 = none / decided not to)
        dodgeSide: 0,
        aiDrive: { steer: 0, drift: false, throttle: true, assist: true },
        cornerCooldown: 0,
        // Last contact, for visual bump feedback (side and seconds remaining).
        bump: 0,
        bumpSide: 0,
        rocket: 0, // catch-up rocket: seconds remaining
        // Player drift: how long one steering direction has been held (for
        // auto-drift), whether the drift was started automatically, and how
        // long its hold condition has been broken.
        holdSteer: 0,
        holdDir: 0,
        driftAuto: false,
        driftRelease: 0,
        aiLaunchAt: i ? (this.rng() < skill(difficulty).start ? this.rng() * START.window : START.window + 0.05 + this.rng()) : null,
        startPress: null, // countdown time left at the latest start press
        startHeld: false,
        startBoosted: "",
        item2: null, // second item slot (KartRider style)
        roulette2: 0,
        special: 0, // gauge 0..100
        specialsUsed: 0,
        aiSpecial: 1 + this.rng() * 3,
        dashLeft: 0, // gold: remaining dashes
        dashTimer: 0,
        giftedDrift: false,
        perfectReady: 0,
        perfectDrift: 0, // white: seconds of instant purple drifts
        jump: 0, // bunny: seconds airborne
        flight: null, // spring flight, separate from a driver's special
        lift: 0,
        touchdown: 0,
        springs: 0,
        rings: 0,
        springBoosts: 0,
        charge: 0, // bear: seconds of the homing ram
        chargeTarget: null,
        shieldHits: 0, // hits the current shield still absorbs
        nitro: 0, // speed race: gauge 0..100
        nitroCharges: this.rush ? 1 : 0,
        lapTimes: [],
        peakSpeed: 0, // m/s. Personal high water mark up to the finish line.
        cuts: 0,
        turnTime: 0,
        cutUntil: 0,
        nitroUsed: 0,
        nitroBurn: 0, // own duration: crossing a pad must not cut the flame or reset the camera
        nitroNext: false, // reserved in the inventory, spent only on the next ignition
        followBoost: "",
        aiNitro: 1 + this.rng() * 2,
        draft: 0, // seconds spent in a slipstream
        draftCooldown: 0,
        drafts: 0,
        guard: 0, // seconds of special invincibility (必杀无敌)
        rebound: 0, // sideways bounce speed (lane m/s) from a rail or a kart
        walls: 0, // rail hits
        driftBend: 0, // how much bend the current drift is taking (0..1)
      });
    }
    this.player = this.racers[0];
    // One shared start-of-tick view. Reuse the slots for the entire race.
    this.tickState = this.racers.map(() => ({
      curve: 0, controls: null, active: false, wake: false, distance: 0, lane: 0,
    }));
    this.meteors = [];
    this.boxes = [];
    this.coins = [];
    this.pads = boostCourse(this.track);
    this.springs = springCourse(this.track);
    // A box taken by a racer disappears for them alone. Every starting
    // row gets a fair draw. A global cooldown still affects everyone.
    // A speed race has no item boxes or coins.
    if (this.rules === "item")
      for (const f of BOX_ROWS)
      for (const lane of BOX_LANES)
        this.boxes.push({
          id: this.nextId++,
          distance: this.track.length * f,
          lane,
          cooldown: 0,
          taken: new Float32Array(8),
        });
    if (this.rules === "item")
      for (let row = 0; row < 12; row++)
        for (let j = 0; j < 3; j++)
        this.coins.push({
          id: this.nextId++,
          distance: this.track.length * (0.04 + row * 0.078) + j * 4,
          lane: Math.sin(row * 1.7) * 4,
          cooldown: 0,
          taken: new Float32Array(8),
        });
  }
  event(type, data = {}) {
    this.events.push({ type, ...data });
  }
  standings() {
    return [...this.racers].sort((a, b) =>
      a.finish !== null && b.finish !== null
        ? a.finish - b.finish || a.id - b.id
        : a.finish !== null
          ? -1
          : b.finish !== null
            ? 1
            : b.distance - a.distance || a.id - b.id,
    );
  }
  rank(r = this.player) {
    return this.standings().findIndex((x) => x.id === r.id) + 1;
  }
  gap(a, b) {
    let d = (a - b) % this.track.length;
    if (d > this.track.length / 2) d -= this.track.length;
    if (d < -this.track.length / 2) d += this.track.length;
    return d;
  }
  contact(r, o, rx, ry) {
    const end = this.gap(r.distance, o.distance);
    return sweptContact(
      end - (r.distance - r.previous),
      r.previousLane - o.lane,
      end,
      r.lane - o.lane,
      rx,
      ry,
    );
  }
  clearDrift(r) {
    r.drift = 0;
    r.turnTime = 0;
    r.drifting = false;
    r.driftDirection = 0;
    r.driftAuto = false;
    r.giftedDrift = false;
    r.driftRelease = 0;
  }
  canCut(r) {
    return r.drifting && !r.giftedDrift && r.turnTime >= CUT.bendTime &&
      r.drift >= CUT.minCharge && r.speed >= 20 && r.wallCooldown <= 0 &&
      r.stun <= 0 && !r.flight && Math.abs(r.lane) < this.track.width / 2 - .2;
  }
  releaseDrift(r, cut = false) {
    const level = driftLevel(r.drift);
    if (level) {
      this.startBoost(r, DRIFT.boost[level], "drift" + level, DRIFT.kick[level]);
      if (!r.giftedDrift) this.gain(r, GAUGE.drift[level]);
      this.gainNitro(r, NITRO_RULES.release[level]);
      r.drifts++;
    } else if (cut) {
      this.startBoost(r, CUT.mini, "drift1", CUT.kick);
      r.drifts++;
    }
    if (cut) {
      r.cuts++;
      r.cutUntil = this.time + .8;
      // Arrest the slide, without teleporting the kart or stacking boosts.
      r.lateral *= .52;
      this.gainNitro(r, CUT.reserve);
    }
    if (level || cut) {
      this.event("drift", { racer: r.id, level: level || 1, cut, mini: !level });
    }
    this.clearDrift(r);
  }
  // Shared drift rules. Manual: hold drift (button / Shift) while steering, or in a
  // bend without steering (it then drifts toward the inside). Automatic, for
  // touch: keep holding one direction through a bend. Release to boost; the
  // charge grows faster while steering into the drift.
  playerDrift(r, steer, held, curve, valid, input, dt) {
    if (!r.drifting) {
      if (!valid || r.speed < 16) return;
      // The inside of a bend is the -sign(curve) side (its push is outward,
      // toward +sign(curve)); "into the bend" means steering that way.
      const dir = Math.sign(steer) || (Math.abs(curve) > 0.003 ? -Math.sign(curve) : 0),
        manual = held && dir !== 0 && (steer === 0 || Math.abs(r.steer) > 0.18),
        auto =
          !held &&
          !!input.autoDrift &&
          r.speed > 20 &&
          r.holdSteer >= 0.28 &&
          -Math.sign(steer) * curve > 0.008;
      if (!manual && !auto) return;
      r.drifting = true;
      r.driftDirection = manual ? dir : Math.sign(steer);
      r.driftAuto = !manual;
      r.drift = 0;
      r.driftRelease = 0;
      this.event("driftStart", { racer: r.id, direction: r.driftDirection });
      if (r.perfectDrift > 0 && this.time >= r.perfectReady) {
        r.perfectReady = this.time + PERFECT_COOLDOWN;
        // A free purple spark cannot refill the special that granted it.
        r.giftedDrift = true;
        r.drift = DRIFT.levels[3];
        this.event("driftLevel", { racer: r.id, level: 3 });
      }
      return;
    }
    // One-thumb drifting on touch: once a drift has started (on its own in a
    // bend, or from a tap on the drift button), keeping the steering
    // direction held keeps it going; letting go releases the boost. With a
    // keyboard (auto-drift off) the drift key itself must stay held.
    const steerHolds = (r.driftAuto || input.autoDrift) && Math.sign(steer) === r.driftDirection,
      holding = held || steerHolds;
    r.driftRelease = holding ? 0 : r.driftRelease + dt;
    if (!valid) return this.clearDrift(r);
    if (!held && steer * r.driftDirection < -.55 && this.canCut(r)) return this.releaseDrift(r, true);
    // A touch drift tolerates a finger flicker of a few frames.
    if (r.driftRelease > (r.driftAuto || input.autoDrift ? 0.1 : 0)) {
      return this.releaseDrift(r);
    }
    const was = driftLevel(r.drift),
      bend = (r.driftBend = driftBend(curve, r.driftDirection));
    // Straight-line weaving and reversing a stale slide cannot farm cuts.
    r.turnTime = bend < .28 ? Math.max(0, r.turnTime - dt * 2) : Math.min(.52, r.turnTime + dt * bend);
    // Sparks and nitro charge with the bend the drift is taking: full rate
    // through a bend, a trickle on a straight (DRIFT_ECON).
    r.drift = Math.min(
      2.6,
      r.drift +
        dt *
          (0.75 + 0.5 * clamp(steer * r.driftDirection, -0.5, 1)) *
          (r.chargeScale || 1) *
          (DRIFT_ECON.straightCharge + (1 - DRIFT_ECON.straightCharge) * bend),
    );
    this.gainNitro(r, NITRO_RULES.perDriftSecond * dt * (DRIFT_ECON.straightNitro + (1 - DRIFT_ECON.straightNitro) * bend));
    const now = driftLevel(r.drift);
    if (now > was) this.event("driftLevel", { racer: r.id, level: now });
  }
  // Item odds by how far behind the racer is, Mario Kart style: the leader
  // mostly gets defensive items, the back of the pack gets catch-up items
  // (stars, lightning, and the rocket only when far behind).
  itemOdds(r) {
    const field = this.racers.filter((x) => x.finish === null),
      leader = Math.max(r.distance, ...field.map((x) => x.distance)),
      behind = clamp((leader - r.distance) / 140, 0, 1),
      rank = this.rank(r),
      t = Math.max(behind, ((rank - 1) / 7) * 0.85);
    return {
      banana: 3 - 2.6 * t,
      shell: 2.2 - 0.4 * t,
      shield: 2 - 1.3 * t,
      boost: 1.2 + 1.8 * t,
      star: t < 0.45 ? 0 : 1.7 * t,
      bolt: t < 0.6 ? 0 : 1.0 * t,
      rocket: rank >= 6 && behind > 0.5 ? 3.5 * (behind - 0.4) : 0,
    };
  }
  rollItem(odds) {
    const total = Object.values(odds).reduce((s, w) => s + w, 0);
    let pick = this.rng() * total;
    for (const [item, w] of Object.entries(odds)) if ((pick -= w) < 0) return item;
    return "boost";
  }
  // Two item slots, KartRider style: a box fills the first free slot.
  giveItem(r, box = null) {
    const item = this.rollItem(this.itemOdds(r));
    let slot = 1;
    if (!r.item) {
      r.item = item;
      r.roulette = 0.7;
    } else {
      r.item2 = item;
      r.roulette2 = 0.7;
      slot = 2;
    }
    // AI racers hold an item for a few seconds and can miss box rows.
    // Manual item input never reads the decision timer.
    if (slot === 1) r.aiItem = 3 + this.rng() * 6;
    this.event("pickup", { racer: r.id, box: box?.id ?? null, slot });
  }
  // Special gauge.
  gain(r, amount) {
    if (r.finish !== null || this.rules !== "item") return;
    const before = r.special;
    r.special = Math.min(100, r.special + amount * (r.chargeScale || 1));
    if (before < 100 && r.special >= 100) this.event("specialReady", { racer: r.id });
  }
  // Every boost goes through here: the timer, the flame colour, and an
  // instant speed kick so the push is felt the moment it starts.
  startBoost(r, seconds, kind, kick = 0) {
    const duration = seconds * r.boostScale;
    if (kind === "nitro") {
      r.nitroBurn = duration;
      r.followBoost = r.boost > duration ? r.boostKind : "";
    }
    if (r.nitroBurn > 0 && kind !== "nitro") {
      // A fresh pad/slide can outlast the bottle. Reveal the remaining
      // boost when the bottle runs out, without replaying the ignition.
      if (duration > r.boost) r.followBoost = kind;
    } else {
      r.boostCount = (r.boostCount || 0) + 1;
      // A shorter pulse still has its own kick and ignition. Keep the
      // timer and exhaust attached to the boost that actually runs longer.
      if (kind === "rocket" || kind === "nitro" || (!(r.rocket > 0) && duration >= r.boost))
        r.boostKind = kind;
    }
    r.boost = Math.max(r.boost, duration);
    // A touch between ticks counts towards the next tick, just like a
    // computer driver's input inside it. Never stack impulses within a tick.
    const tick = (this.stepNo || 0) + (this.inStep ? 0 : 1);
    if (kick > 0 && r.lastKick !== tick) {
      r.lastKick = tick;
      // An impulse has a cap. A kart already above it under special
      // power must not lose speed by driving over a pad.
      r.speed = Math.max(r.speed, Math.min(Math.max(0, r.speed) + kick, 58));
      if (r.finish === null) r.peakSpeed = Math.max(r.peakSpeed, r.speed);
    }
  }
  // A rolling slot already owns its draw. Only revealed pairs may switch,
  // without consuming a box, drawing again or changing any use timers.
  // Both the HUD and drivers can read only an actual incoming attack.
  // Estimate closing time using the same longitudinal speed as the projectile.
  threat(r = this.player) {
    if (this.rules !== "item" || this.phase !== "racing" || r.finish !== null || r.rescue > 0) return null;
    let first = null;
    const protectedFor = Math.max(r.guard, r.invincible, r.rocket, r.star, r.charge, r.jump, r.shield);
    for (const x of this.projectiles) {
      const fire = x.kind === "fire";
      if (x.owner === r.id || (fire ? Math.abs(x.lane-r.lane)>1.5 : x.target!==r.id)) continue;
      const gap = this.gap(r.distance, x.distance);
      if (gap < 0) continue;
      const closing = fire ? FIRE_SPEED-r.speed : Math.max(22,62-r.speed);
      if (closing <= 0) continue;
      const eta = Math.max(0, gap - 2.1) / closing;
      if (eta > Math.min(1.6, x.life) || (protectedFor > 0 && protectedFor > eta)) continue;
      if (!first || eta < first.eta) first = { id: x.id, kind: fire ? "fire" : "shell", eta };
    }
    for (const x of this.meteors) {
      if (x.target === r.id && x.t > protectedFor && x.t <= 1.6 && (!first || x.t < first.eta))
        first = { id: x.id, kind: "meteor", eta: x.t };
    }
    if (!first) return null;
    const safe = item => item === "shield" || item === "star" || item === "rocket";
    first.action = r.roulette <= 0 && safe(r.item) ? "use" :
      this.canSwapItems(r) && safe(r.item2) ? "swap" :
      r.special >= 100 && !this.specialWasted(r) ? "special" : "";
    return first;
  }
  // On the two higher levels a driver can notice a warning and respond
  // after a human-sized delay. Changing slots takes a separate input.
  defend(r) {
    const warning = this.threat(r);
    if (!warning?.action || (warning.action === "special" && this.difficulty !== "master")) {
      r.reactTo = null;
      return false;
    }
    if (r.reactTo !== warning.id) {
      r.reactTo = warning.id;
      r.reactAt = this.time + (this.difficulty === "master" ? .43 : .66);
    }
    if (this.time < r.reactAt) return true;
    if (warning.action === "swap") {
      this.swapItems(r);
      r.reactAt = this.time + .23;
    } else {
      if (warning.action === "special") this.useSpecial(r);
      else this.useItem(r);
      r.reactTo = null;
    }
    return true;
  }
  canSwapItems(r = this.player) {
    return this.rules === "item" && this.phase === "racing" && r.finish === null && r.rescue <= 0
      && !!r.item && !!r.item2 && r.roulette <= 0 && r.roulette2 <= 0;
  }
  swapItems(r = this.player) {
    if (!this.canSwapItems(r)) return false;
    [r.item, r.item2] = [r.item2, r.item];
    return true;
  }
  useItem(r = this.player) {
    if (this.phase !== "racing" || !r.item || r.roulette > 0 || r.finish !== null || r.rescue > 0)
      return false;
    const type = r.item;
    // The second slot moves up (with whatever is left of its roulette).
    r.item = r.item2;
    r.roulette = r.roulette2;
    r.item2 = null;
    r.roulette2 = 0;
    if (r.item) r.aiItem = 2 + this.rng() * 4;
    r.itemsUsed++;
    if (type === "boost") this.startBoost(r, 2.5, "item", 6);
    if (type === "star") {
      r.star = 5;
      r.stun = 0;
      r.small = 0;
    }
    if (type === "rocket") {
      r.rocket = 3.2;
      r.stun = 0;
      r.small = 0;
      this.clearDrift(r);
      this.startBoost(r, 3.2, "rocket", 8);
    }
    if (type === "shield") {
      r.shield = Math.max(r.shield, 6);
      r.shieldHits = Math.max(r.shieldHits, 1);
    }
    if (type === "banana")
      this.hazards.push({
        id: this.nextId++,
        owner: r.id,
        distance: r.distance - 4.2,
        lane: r.lane,
        life: 22,
      });
    if (type === "shell") {
      const ahead = this.shellTarget(r);
      this.projectiles.push({
        id: this.nextId++,
        owner: r.id,
        target: ahead?.id ?? null,
        distance: r.distance + 3,
        lane: r.lane,
        life: 6,
      });
    }
    if (type === "bolt")
      for (const other of this.racers)
        if (other.distance > r.distance && other !== r && other.finish === null) {
          if (this.hit(other, r.id, 0.5)) other.small = 3;
        }
    this.event("item", { racer: r.id, item: type });
    return true;
  }
  hit(r, owner, stun = 1.1) {
    if (r.finish !== null || r.rescue > 0 || r.invincible > 0 || r.star > 0 || r.rocket > 0) return false;
    if (r.guard > 0 || r.jump > 0 || r.charge > 0) {
      // 必杀无敌: the attack bounces off.
      this.event("guardBlock", { racer: r.id, owner });
      return false;
    }
    if (r.shield > 0) {
      if (--r.shieldHits <= 0) {
        r.shield = 0;
        r.shieldHits = 0;
      }
      r.invincible = 0.7;
      this.event("block", { racer: r.id });
      return false;
    }
    r.stun = stun;
    r.invincible = 2.6;
    r.speed *= 0.5;
    r.lateral *= 0.25;
    r.coins = Math.max(0, r.coins - 2);
    this.clearDrift(r);
    r.hits++;
    this.event("hit", { racer: r.id, owner });
    this.gain(r, GAUGE.hurt);
    const by = this.racers[owner];
    if (by && by !== r) this.gain(by, GAUGE.landed);
    return true;
  }
  // --- Character specials ----------------------------------------------------
  // The nearest karts ahead. Specials pick ones they can hurt: a kart under
  // a star, a rocket or 必杀无敌 is passed over (it would only bounce off).
  nearestAhead(r, range = 200, count = 1, vulnerable = true) {
    return this.racers
      .filter((o) => o !== r && o.finish === null && o.rescue <= 0 && !(vulnerable && (o.guard > 0 || o.star > 0 || o.rocket > 0)))
      .map((o) => ({ o, g: this.gap(o.distance, r.distance) }))
      .filter((x) => x.g > MIN_LOCK_GAP && x.g < range)
      .sort((a, b) => a.g - b.g)
      .slice(0, count)
      .map((x) => x.o);
  }
  rocketStart(p, perfect) {
    this.startBoost(p, perfect ? 1.6 : 0.9, perfect ? "start" : "drift1", perfect ? 16 : 11);
    p.startBoosted = perfect ? "perfect" : "good";
    this.event("rocketStart", { racer: p.id, perfect });
  }
  // --- Speed race: nitro --------------------------------------------------------
  gainNitro(r, amount, scale = true) {
    if (this.rules !== "speed" || r.finish !== null || r.nitroCharges >= NITRO_RULES.max) return;
    r.nitro += amount * (scale ? r.chargeScale || 1 : 1);
    while (r.nitro >= 100 - 1e-9 && r.nitroCharges < NITRO_RULES.max) {
      r.nitro = Math.max(0, r.nitro - 100);
      r.nitroCharges++;
      this.event("nitroReady", { racer: r.id, charges: r.nitroCharges });
    }
    if (r.nitroCharges >= NITRO_RULES.max) r.nitro = 0;
  }
  // A second press arms (or cancels) the next bottle. Both human and AI
  // controls use this path. No extra kick or charge loss on a double tap.
  pressNitro(r = this.player) {
    if (this.phase !== "racing" || this.rules !== "speed" || r.nitroCharges < 1 || r.finish !== null || r.rescue > 0)
      return false;
    if (r.nitroBurn <= 0) return this.useNitro(r);
    r.nitroNext = !r.nitroNext;
    this.event("nitroQueue", { racer:r.id, armed:r.nitroNext });
    return true;
  }
  useNitro(r = this.player) {
    if (this.rules !== "speed" || this.phase !== "racing" || r.nitroCharges <= 0 || r.finish !== null || r.rescue > 0)
      return false;
    r.nitroNext = false;
    r.nitroCharges--;
    r.nitroUsed++;
    r.stun = 0;
    this.startBoost(r, NITRO_RULES.boost, "nitro", NITRO_RULES.kick);
    this.event("nitro", { racer: r.id });
    return true;
  }
  useSpecial(r = this.player) {
    if (this.rules !== "item" || this.phase !== "racing" || r.special < 100 || r.finish !== null || r.rescue > 0)
      return false;
    const kind = r.character.id;
    if (kind === "dora" && r.item && r.item2) return false;
    r.special = 0;
    r.stun = 0;
    r.small = 0;
    r.specialsUsed++;
    r.guard = Math.max(r.guard, SPECIAL_GUARD[kind] ?? SPECIAL_GUARD.base);
    if (kind === "gold") {
      this.startBoost(r, GOLD_DASH.duration, "item", GOLD_DASH.kick);
      r.dashLeft = 2;
      r.dashTimer = GOLD_DASH.gap;
    } else if (kind === "white") {
      r.perfectDrift = PERFECT_WINDOW;
      r.perfectReady = this.time;
      this.startBoost(r, 0.8, "drift3", 4);
    } else if (kind === "dora") {
      this.startBoost(r, 3.45, "item", 6);
      const odds = { ...this.itemOdds(r), banana: 0, rocket: 0 },
        a = this.rollItem(odds),
        b = this.rollItem(odds);
      if (!r.item) {
        r.item = a;
        r.roulette = 0.5;
        r.item2 = b;
        r.roulette2 = 0.5;
      } else {
        r.item2 = a;
        r.roulette2 = 0.5;
      }
    } else if (kind === "mario") {
      this.startBoost(r, 3.65, "item", 7);
      const half = this.track.width / 2;
      for (const off of [-3.2, 0, 3.2])
        this.projectiles.push({
          id: this.nextId++,
          owner: r.id,
          target: null,
          kind: "fire",
          distance: r.distance + 3,
          lane: clamp(r.lane + off, -half + 1, half - 1),
          life: 2.2,
        });
    } else if (kind === "bunny") {
      r.jump = 1.6;
      this.clearDrift(r);
      this.startBoost(r, 3.2, "pad", 6);
    } else if (kind === "bear") {
      const target = this.nearestAhead(r, BEAR_RAM.range)[0];
      r.charge = target ? BEAR_RAM.chase : 3;
      r.chargeTarget = target?.id ?? null;
      this.clearDrift(r);
      this.startBoost(r, 1.9, "item", 6);
    } else if (kind === "nova") {
      this.startBoost(r, 2.95, "item", 6);
      this.nearestAhead(r, SPECIALS.nova.range, 3).forEach((o, i) =>
        this.meteors.push({ id: this.nextId++, owner: r.id, target: o.id, t: 0.75 + i * 0.25 }),
      );
    } else if (kind === "milo") {
      r.shield = Math.max(r.shield, 5);
      r.shieldHits = 2;
      this.startBoost(r, .8, "pad", 3);
    }
    this.event("special", { racer: r.id, kind });
    return true;
  }
  // The actual projectile and the decision to fire use the same lock.
  // A protected kart can still take the shot but a rescued one cannot.
  shellTarget(r) {
    let target, closest = 180;
    for (const other of this.racers) {
      if (other === r || other.finish !== null || other.rescue > 0) continue;
      const gap = this.gap(other.distance, r.distance);
      if (gap > 2 && gap < closest) {
        target = other;
        closest = gap;
      }
    }
    return target;
  }
  aiPlayItem(r, driver) {
    if (r.roulette > 0) return;
    if (r.item === "shell" || r.item === "bolt") {
      // Don't single out the player's slot. Honour visible immunity on
      // any target, then reconsider at the next decision opportunity.
      const protectedNow = o => o.guard > 0 || o.star > 0 || o.rocket > 0 ||
        o.jump > 0 || o.invincible > 0 || o.charge > 0;
      const target = r.item === "shell" ? this.shellTarget(r) : null;
      const hold = r.item === "shell" ? target && protectedNow(target) :
        !this.racers.some(o => o.distance > r.distance && o.finish === null && o.rescue <= 0 && !protectedNow(o));
      if (hold) {
        r.aiItem = .5 + this.rng() * .5;
        return;
      }
      if (this.rng() > driver.aggression) {
        r.aiItem = 1.5 + this.rng() * 2;
        return;
      }
    }
    this.useItem(r);
  }
  // When an AI fires its special: only when it would do something.
  aiSpecialUseful(r) {
    const kind = r.character.id;
    if (kind === "mario" || kind === "nova") return !this.specialWasted(r);
    if (kind === "bear") {
      const sprint = this.track.length*this.laps-r.distance;
      return this.nearestAhead(r, BEAR_RAM.range).length > 0 ||
        (sprint < 132 && r.boost < .2 && Math.abs(this.track.curvature(r.distance+20)) < .016);
    }
    if (kind === "dora") return !r.item2;
    if (kind === "white") return Math.abs(this.track.curvature(r.distance + 25)) > 0.012;
    return true;
  }
  // Who an attack special would hit if fired now (racer ids), so the HUD can
  // mark them before the player commits: the bear's charge target, Nova's
  // three meteor targets, and karts in the fireballs' three lines.
  specialTargets(r = this.player) {
    const kind = r.character.id;
    if (kind === "bear") return this.nearestAhead(r, BEAR_RAM.range).map((o) => o.id);
    if (kind === "nova") return this.nearestAhead(r, SPECIALS.nova.range, 3).map((o) => o.id);
    if (kind === "mario")
      return this.nearestAhead(r, SPECIALS.mario.range, 7)
        .filter((o) => Math.abs(o.lane - r.lane) < 4.7)
        .map((o) => o.id);
    return [];
  }
  // The driver and CPU share the same eligibility check. A lock is
  // required to spend either ranged attack. Bear can dash without one.
  specialWasted(r = this.player) {
    const kind = r.character.id, range = SPECIALS[kind].range;
    if (range && !this.nearestAhead(r, range).length) return "noTarget";
    if (kind === "dora" && r.item && r.item2) return "slotsFull";
    return null;
  }
  // Explain an already declined action without changing the lock, spending
  // charge or queuing a shot. Use the same wrapped road gap at the lap seam.
  specialHold(r = this.player) {
    if (r.rescue > 0) return "recovering";
    const reason = this.specialWasted(r);
    if (reason !== "noTarget") return reason;
    const range = SPECIALS[r.character.id].range;
    let why = reason;
    for (const o of this.racers) {
      if (o === r || o.finish !== null) continue;
      const gap = this.gap(o.distance, r.distance);
      if (gap <= 0) continue;
      if (gap > MIN_LOCK_GAP && gap < range) return "protected";
      if (gap <= MIN_LOCK_GAP) why = "tooClose";
      else if (why === "noTarget") why = "tooFar";
    }
    return why;
  }
  // A star or rocket knocks the kart it touches aside (spin-out plus a
  // sideways shove), so it clears the way instead of pushing it along.
  knock(victim, attacker) {
    if (!this.hit(victim, attacker.id)) return false;
    const side = Math.sign(victim.lane - attacker.lane) || (victim.id % 2 ? 1 : -1);
    victim.rebound = side * 7;
    victim.bump = 0.35;
    victim.bumpSide = side;
    return true;
  }
  constrain(r) {
    const half = this.track.width / 2,
      limit = half + 1.05;
    if (!Number.isFinite(r.lane) || Math.abs(r.lane) > half + 4) {
      r.lane = Number.isFinite(r.lane) ? clamp(r.lane, -half + 2, half - 2) : 0;
      r.previousLane = r.lane;
      r.lateral = 0;
      r.rebound = 0;
      r.speed = 0;
      r.rescue = 1.1;
      r.lift = 0;
      r.flight = null;
      r.invincible = 2.5;
      this.clearDrift(r);
      this.event("rescue", { racer: r.id });
      return;
    }
    if (Math.abs(r.lane) > limit) {
      // Solid rail: bounce back off it (WALL).
      const side = Math.sign(r.lane),
        into = Math.max(0, ((r.lateral || 0) + (r.rebound || 0)) * side);
      r.lane = side * limit;
      if (r.lateral * side > 0) r.lateral = 0;
      if (into > 0 || r.rebound * side > 0)
        r.rebound = -side * Math.min(WALL.max, into * WALL.restitution + WALL.kick * clamp(r.speed / 30, 0, 1));
      if (r.wallCooldown <= 0) {
        const impact = clamp(into / 10, 0, 1);
        r.speed -= Math.min(WALL.maxLoss, Math.max(0, r.speed) * (WALL.graze + (WALL.hard - WALL.graze) * impact));
        r.wallCooldown = WALL.cooldown;
        if (r.finish === null) r.walls++;
        r.bump = 0.35;
        r.bumpSide = -side * (0.6 + impact);
        this.event("wall", { racer: r.id, side, impact, drift: r.drifting ? driftLevel(r.drift) : 0 });
      }
      this.clearDrift(r);
    }
  }
  // Normal motion takes the whole tick. The contact solver at the end can
  // also push a kart across a line. That correction is instantaneous (dt=0).
  // Use the next unrecorded lap so a push back through the line cannot
  // award a second split on the next tick.
  crossLine(r, before, dt) {
    if (r.finish !== null) return false;
    const next = (r.lapTimes.length + 1) * this.track.length;
    if (r.distance < next) return false;
    const end = this.track.length * this.laps;
    if (before < next) {
      const when = dt ? this.time - dt + dt * (next - before) / (r.distance - before) : this.time;
      r.lapTimes.push(when);
      if (next < end) this.event("lap", { racer: r.id, lap: r.lapTimes.length + 1 });
    }
    if (r.distance < end) return false;
    r.finish = dt && r.distance > before
      ? this.time - dt + dt * clamp((end - before) / (r.distance - before), 0, 1)
      : this.time;
    r.nitroNext = false;
    return true;
  }
  step(dt, input = {}) {
    this.stepNo = (this.stepNo || 0) + 1;
    this.inStep = true;
    try {
      this.advance(dt, input);
    } finally {
      this.inStep = false;
    }
  }
  // Sample the exact crossing of the take-off line and the ring. A slow
  // frame, a high-speed approach and a lane change all use the same test.
  stepSprings(r, dt) {
    const travel = r.distance - r.previous;
    if (!r.flight) {
      if (travel <= 0 || r.speed < SPRING.minSpeed || r.rescue > 0 || r.stun > 0 ||
          r.charge > 0 || r.rocket > 0 || r.jump > 0) return;
      for (const plate of this.springs) {
        const past = this.gap(r.distance, plate.distance);
        if (past < 0 || past >= travel) continue;
        const lane = r.lane - (r.lane - r.previousLane) * past / travel;
        if (Math.abs(lane - plate.lane) > plate.half) continue;
        if (r.drifting) this.releaseDrift(r);
        r.springs++;
        // `launch` and `gate` only note where this jump was judged, for the
        // replay. Nothing in the race reads them back.
        r.flight = { plate, elapsed: 0, scored: false, walls: r.walls, gate: null,
          launch: { time: this.time - dt * past / travel, distance: r.distance - past, lane, speed: r.speed } };
        this.event("spring", { racer:r.id, plate, flight:r.flight });
        dt *= past / travel;
        break;
      }
      if (!r.flight) return;
    }
    const f = r.flight, plate = f.plate;
    f.elapsed += dt;
    r.lift = springHeight(f.elapsed);
    const past = this.gap(r.distance, plate.distance + SPRING.gate);
    if (!f.scored && past >= 0 && past < travel) {
      const fraction = past / travel;
      const lane = r.lane - (r.lane - r.previousLane) * fraction;
      const height = springHeight(f.elapsed - dt * fraction);
      f.gate = { time: this.time - dt * fraction, lane, height };
      if (height > SPRING.clear && Math.hypot(lane - plate.target, height - SPRING.aim) <= plate.radius) {
        f.scored = true;
        r.rings++;
        this.event("ring", { racer:r.id, plate });
      }
    }
    if (f.elapsed < SPRING.travel) return;
    r.flight = null;
    r.lift = 0;
    r.touchdown = .27;
    // What spoils a landing after the hoop, if anything does.
    const fault = f.walls !== r.walls ? "wall" : r.stun > 0 ? "stun" :
      Math.abs(r.lane) > this.track.width / 2 ? "edge" : "";
    const clean = f.scored && !fault;
    if (clean) {
      r.springBoosts++;
      this.startBoost(r, SPRING.boost, "spring", SPRING.kick);
    }
    this.event("landing", { racer:r.id, plate, clean, fault, flight:f, lane:r.lane });
  }
  aiControls(r, curve, dt) {
    const driver = skill(this.difficulty), half = this.track.width / 2;
    const specialist = this.difficulty === "master" || (this.difficulty === "hard" && this.rules === "speed" && r.id % 2 === 0);
    let blocker = null, blockGap = Infinity;
    r.aiTimer -= dt;
    if (specialist && r.aiTimer <= 0) {
      r.aiTimer = driver.retry;
      const pad = this.pads.find(p => {
        const ahead = this.gap(p.distance, r.distance);
        return ahead >= 0 && ahead < 55;
      });
      r.aiLane = pad ? pad.lane : clamp(-this.track.curvature(r.distance + 17) * 100, -3.8, 3.8);
    } else if (r.aiTimer <= 0) {
      r.aiTimer = 1.3 + this.rng() * 2.2;
      // Nearest row ahead, and the box in it closest to our line.
      const next = this.boxes
        .filter(
          (b) =>
            b.cooldown <= 0 &&
            !(b.taken[r.id] > 0) &&
            this.gap(b.distance, r.distance) > 3 &&
            this.gap(b.distance, r.distance) < 65,
        )
        .sort(
          (a, b) =>
            this.gap(a.distance, r.distance) - this.gap(b.distance, r.distance) ||
            Math.abs(a.lane - r.lane) - Math.abs(b.lane - r.lane),
        )[0];
      r.aiLane = !r.item && next ? next.lane : (this.rng() - 0.5) * 8;
    }
    // Racecraft: a kart ahead in our line is passed on a committed side
    // instead of being rammed (V2 AIs drove straight into the player).
    for (const o of this.racers) {
      if (o === r || o.rescue > 0 || o.finish !== null) continue;
      const g = this.gap(o.distance, r.distance);
      if (g > 0.5 && g < 16 && g < blockGap && Math.abs(o.lane - r.lane) < 2.7) {
        blocker = o;
        blockGap = g;
      }
    }
    let targetLane = r.aiLane;
    // Pick the approach earlier with practice. No automatic take-off, lane
    // correction, extra thrust or guaranteed ring for computer drivers.
    const aimSpring = specialist || (this.difficulty !== "easy" && r.id % 2 === 0);
    if (aimSpring && !r.flight) {
      for (const plate of this.springs) {
        const distance = this.gap(plate.distance, r.distance);
        if (distance > 0 && distance < (specialist ? 56 : 32)) {
          targetLane = plate.lane;
          break;
        }
      }
    }
    if (blocker && r.speed > blocker.speed - 1.5) {
      const room = half - 1.7,
        canLeft = blocker.lane - 3 > -room,
        canRight = blocker.lane + 3 < room;
      let side = r.passSide;
      if (!side || (side < 0 && !canLeft) || (side > 0 && !canRight))
        side = canLeft && canRight ? (r.lane <= blocker.lane ? -1 : 1) : canLeft ? -1 : 1;
      r.passSide = side;
      r.passTimer = 0.9;
    }
    if (r.passTimer > 0 && r.passSide) {
      const ref = blocker ? blocker.lane : r.lane - r.passSide * 3;
      targetLane = clamp(ref + r.passSide * 3, -half + 1.7, half - 1.7);
    } else r.passSide = 0;
    // Side by side: hold a lane gap instead of drifting into the other kart.
    for (const o of this.racers) {
      if (o === r || o.rescue > 0 || o.finish !== null) continue;
      const g = this.gap(o.distance, r.distance),
        gapLane = r.lane - o.lane;
      if (Math.abs(g) > 3.4 || Math.abs(gapLane) > 3.4) continue;
      const side = Math.sign(gapLane) || (r.id % 2 ? 1 : -1),
        keep = o.lane + side * 3;
      if (Math.abs(keep) < half - 1.2)
        targetLane = side > 0 ? Math.max(targetLane, keep) : Math.min(targetLane, keep);
    }
    // Bananas in our line: most of the time (more often on harder
    // difficulties) steer round them, decided once per banana.
    let hazard = null,
      hazardGap = 22;
    for (const h of this.hazards) {
      const g = this.gap(h.distance, r.distance);
      if (g > 0 && g < hazardGap && Math.abs(h.lane - r.lane) < 2.4) {
        hazard = h;
        hazardGap = g;
      }
    }
    if (hazard && r.dodgeId !== hazard.id) {
      r.dodgeId = hazard.id;
      const dodge = this.rng() < skill(this.difficulty).dodge;
      const roomLeft = hazard.lane - 2.8 > -half + 1.4,
        roomRight = hazard.lane + 2.8 < half - 1.4;
      let side = r.lane <= hazard.lane ? -1 : 1; // keep to the side we are already on
      if (side < 0 && !roomLeft) side = 1;
      else if (side > 0 && !roomRight) side = -1;
      r.dodgeSide = dodge ? side : 0;
    }
    if (hazard && r.dodgeId === hazard.id && r.dodgeSide)
      targetLane = clamp(hazard.lane + r.dodgeSide * 2.8, -half + 1.4, half - 1.4);
    if (r.flight && aimSpring) targetLane = r.flight.plate.target;
    // Counter-steer the bend's outward push (see CORNER), as a driver would.
    const requiredTurn = (targetLane - r.lane) * 3.4 - cornerPush(curve, r.speed, r.drifting);
    let steer = r.drifting
      ? clamp((requiredTurn / r.character.grip - r.driftDirection * 3.5) / 4, -1, 1)
      : clamp(requiredTurn / (7.8 * r.character.grip), -1, 1);
    r.aiItem -= dt;
    const defending = this.rules === "item" && (this.difficulty === "hard" || this.difficulty === "master") && this.defend(r);
    if (!defending && r.aiItem <= 0 && r.item) this.aiPlayItem(r, driver);
    // Experienced drivers anticipate the end of a burn. Other opponents
    // look for a straight once it has ended, using the same button.
    if (!r.nitroNext && (specialist || r.nitroBurn <= 0) && r.nitroCharges > 0 && (r.aiNitro -= dt) <= 0) {
      const [wait, spread] = skill(this.difficulty).nitro;
      r.aiNitro = wait + this.rng() * spread;
      if ((!specialist || r.boost < 0.22) && Math.abs(this.track.curvature(r.distance + 25)) < 0.012 && r.stun <= 0) this.pressNitro(r);
    }
    if (!defending && r.special >= 100 && (r.aiSpecial -= dt) <= 0) {
      r.aiSpecial = 1 + this.rng() * 3;
      if (this.aiSpecialUseful(r) && (!this.specialTargets(r).length || this.rng() < driver.aggression))
        this.useSpecial(r);
    }
    let drift = false;
    if (r.drifting) {
      const bendAhead = this.track.curvature(r.distance + 12);
      drift = -r.driftDirection * curve > 0.004 && -r.driftDirection * bendAhead > 0.001;
      // A skilled driver releases an earned spark before the next change of direction.
      if (specialist && r.drift >= DRIFT.levels[2] && r.boost < 0.18) drift = false;
      if (!drift) {
        r.cornerCooldown = driver.retry;
        if (specialist && this.canCut(r) && -r.driftDirection * bendAhead < .001 &&
          -r.driftDirection * r.lane < half - 2) steer = -.72 * r.driftDirection;
      }
    } else if (r.cornerCooldown <= 0 && r.speed > 20 && Math.abs(curve) > 0.009 && r.wallCooldown <= 0) {
      const inside = -Math.sign(curve);
      if (Math.abs(curve) > 0.033 || this.rng() < driver.cornerDrift) {
        drift = true;
        steer = inside * Math.max(0.48, steer * inside);
      } else r.cornerCooldown = driver.retry;
    }
    // Lift in a difficult corner or when boxed in. This is an ordinary pedal input.
    const following = blocker && Math.abs(blocker.lane-r.lane) < 2.2 && r.speed > blocker.speed + 1.2 + Math.max(0,blockGap-3.4)*1.3;
    const lift = Math.abs(this.track.curvature(r.distance+10)) > driver.liftCurve && r.speed > driver.entry && !r.drifting;
    const controls = r.aiDrive;
    controls.steer = steer;
    controls.drift = drift && !r.flight;
    controls.throttle = !(following || lift);
    return controls;
  }
  advance(dt, input) {
    dt = clamp(dt, 0, 0.05);
    this.events = [];
    if (this.phase === "finished") return;
    if (this.phase === "countdown") {
      // Start boost (KartRider / MK): the moment of the latest press counts,
      // so a tap right at GO works, and a hold from long before does not.
      const p = this.player,
        pressed = !!input.start && !p.startHeld;
      p.startHeld = !!input.start;
      if (pressed) p.startPress = this.countdown;
      for (const r of this.racers.slice(1)) {
        if (r.startPress === null && this.countdown - dt <= r.aiLaunchAt) r.startPress = this.countdown;
      }
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.phase = "racing";
        this.event("go");
        for (const r of this.racers) {
          if (r.startPress !== null && r.startPress <= START.window) this.rocketStart(r, r.startPress <= START.perfect);
        }
        if (!p.startBoosted && p.startHeld) this.event("startEarly", { racer: 0 });
        else if (!p.startBoosted) {
          // Not pressed yet (or an early tap was let go): a press in the
          // next moment still counts.
          this.lateStart = START.late;
          this.earlyPress = p.startPress !== null;
        }
      }
      return;
    }
    if (this.lateStart > 0) {
      const p = this.player,
        pressed = !!input.start && !p.startHeld;
      this.lateStart -= dt;
      if (pressed) {
        this.rocketStart(p, START.late - this.lateStart <= START.latePerfect);
        this.lateStart = 0;
      } else if (this.lateStart <= 0 && this.earlyPress) this.event("startEarly", { racer: 0 });
    }
    this.player.startHeld = !!input.start;
    // A touch from the player has already activated the item or bottle.
    // Let every other driver press the same buttons *before* advancing any
    // timers. Collect steering before anyone moves, too, so later grid slots
    // cannot see a fraction of a tick into the future.
    for (const r of this.racers) {
      const state = this.tickState[r.id];
      state.curve = this.track.curvature(r.distance);
      state.controls = r.id === 0 && r.finish === null ? input :
        r.rescue > dt ? null : this.aiControls(r, state.curve, dt);
    }
    this.time += dt;
    for (const a of this.boxes) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      for (let i = 0; i < 8; i++) if (a.taken[i] > 0) a.taken[i] = Math.max(0, a.taken[i] - dt);
    }
    for (const a of this.coins) {
      a.cooldown = Math.max(0, a.cooldown - dt);
      for (let i = 0; i < 8; i++) if (a.taken[i] > 0) a.taken[i] = Math.max(0, a.taken[i] - dt);
    }
    for (const r of this.racers) {
      r.previous = r.distance;
      r.previousLane = r.lane;
      for (const k of [
        "boost",
        "star",
        "shield",
        "stun",
        "invincible",
        "small",
        "roulette",
        "wallCooldown",
        "rescue",
        "passTimer",
        "cornerCooldown",
        "bump",
        "rocket",
        "roulette2",
        "perfectDrift",
        "jump",
        "touchdown",
        "charge",
        "guard",
      ])
        r[k] = Math.max(0, r[k] - dt);
      r.rebound *= Math.exp(-dt * BUMP.decay);
      if (Math.abs(r.rebound) < 0.05) r.rebound = 0;
      this.constrain(r);
      if (r.rescue > 0 || r.finish !== null) r.nitroNext = false;
      if (r.nitroBurn > 0) {
        r.nitroBurn = Math.max(0, r.nitroBurn - dt);
        if (r.nitroBurn <= 1e-9) {
          r.nitroBurn = 0;
          if (r.followBoost && r.boost > 0) r.boostKind = r.followBoost;
          r.followBoost = "";
          if (r.nitroNext) this.useNitro(r);
        }
      }
      // Slipstream and locked steering use positions from the same instant,
      // even when the target is earlier in the racers array.
      const state = this.tickState[r.id];
      state.distance = r.distance;
      state.lane = r.lane;
      state.active = r.finish === null && r.rescue <= 0;
      state.wake = state.active && r.jump <= 0 && r.lift <= SPRING.clear;
      if (r.rescue > 0) continue;
      if (r.finish === null) this.gain(r, GAUGE.perSecond * dt);
      if (this.rush) this.gainNitro(r, dt * 100 / RUSH_SECONDS, false);
      // Gold's triple dash: the next two dashes fire on their own.
      if (r.dashLeft > 0 && (r.dashTimer -= dt) <= 0) {
        r.dashLeft--;
        r.dashTimer = GOLD_DASH.gap;
        this.startBoost(r, GOLD_DASH.duration, "item", GOLD_DASH.kick);
        this.event("dash", { racer: r.id });
      }
    }
    let arrivals;
    for (const r of this.racers) {
      if (r.rescue > 0) continue;
      const {curve, controls} = this.tickState[r.id], half = this.track.width / 2;
      let steer = clamp(controls.steer || 0, -1, 1), drift = !!controls.drift, throttle = controls.throttle !== false;
      const dir = Math.sign(steer);
      r.holdSteer = dir && dir === r.holdDir ? r.holdSteer + dt : dir ? dt : 0;
      r.holdDir = dir;
      // Rocket: autopilot along the middle of the road, input ignored.
      if (r.rocket > 0) {
        steer = clamp(-r.lane * 0.3, -0.6, 0.6);
        drift = false;
        throttle = true;
      }
      // Bear's ram: homes in on its target's line.
      if (r.charge > 0) {
        const t = this.tickState[r.chargeTarget];
        // The chase ends once its target is gone or has been passed.
        if (r.chargeTarget !== null && (!t?.active || this.gap(t.distance, r.distance) < -2)) {
          r.chargeTarget = null;
          r.charge = Math.min(r.charge, 0.18);
        }
        steer = t?.active ? clamp((t.lane - r.lane) * 0.9, -1, 1) : 0;
        drift = false;
        throttle = true;
      }
      // Slipstream (尾流): close behind a kart in its line, charge up; then a
      // short boost pulls you past.
      r.draftCooldown = Math.max(0, r.draftCooldown - dt);
      let drafting = false;
      if (!r.flight && r.draftCooldown <= 0 && r.speed > 20 && r.stun <= 0 && r.boost <= 0 && r.finish === null)
        for (const o of this.tickState) {
          if (o === this.tickState[r.id] || !o.wake) continue;
          const g = this.gap(o.distance, r.distance);
          if (g > DRAFT.min && g < DRAFT.max && Math.abs(o.lane - r.lane) < DRAFT.lane) {
            drafting = true;
            break;
          }
        }
      r.draft = drafting ? r.draft + dt : Math.max(0, r.draft - dt * 2);
      if (r.draft >= DRAFT.charge) {
        r.draft = 0;
        r.draftCooldown = 2.5;
        r.drafts++;
        this.startBoost(r, DRAFT.boost, "draft", DRAFT.kick);
        this.gainNitro(r, NITRO_RULES.draft);
        this.event("draft", { racer: r.id });
      }
      let base = CRUISE * r.character.speed + Math.min(10, r.coins) * 0.22;
      const offroad = Math.abs(r.lane) > half - 0.2 && r.jump <= 0 && !r.flight,
        boosted = r.boost > 0 || r.star > 0 || r.rocket > 0,
        sliding = r.drifting;
      if (offroad && !boosted) base *= 0.6;
      if (r.small > 0) base *= 0.74;
      if (r.rocket > 0) base *= 1.62;
      else if (r.charge > 0) base *= BEAR_RAM.straightScale; // no lock, no pursuit speed
      else if (r.boost > 0) base *= 1.4;
      else if (r.star > 0) base *= 1.25;
      // Bends cost speed unless you drift through them; hard steering scrubs
      // a little more.
      base *= 1 - Math.min(0.12, Math.abs(curve) * 2.5) * (sliding ? 0.25 : 1);
      if (!sliding) base *= 1 - CORNER.scrub * Math.abs(r.steer) * clamp(r.speed / 35, 0, 1);
      // A drift scrubs speed too: little through a bend it follows, a lot on a
      // straight (DRIFT_ECON), so its boost has to be earned.
      if (sliding) {
        const bend = driftBend(curve, r.driftDirection);
        base *= 1 - (DRIFT_ECON.drag[1] + (DRIFT_ECON.drag[0] - DRIFT_ECON.drag[1]) * bend);
      }
      if (r.stun > 0) base *= 0.25;
      // A visible locked ram has its own fixed thrust. A faster target
      // never increases our speed. Losing the lock ends the powered chase.
      if (r.charge > 0 && r.stun <= 0) {
        const t = this.tickState[r.chargeTarget];
        if (t?.active && this.gap(t.distance, r.distance) > 0)
          base = BEAR_RAM.top;
      }
      const braking = !throttle || controls.brake;
      // The tail lamps and pedal animation report actual wheel braking.
      // A released manual throttle and an AI lift use this same branch.
      r.braking = !!braking && !r.flight;
      if (braking) base = 0;
      // Boosts pull hard toward their top speed; afterwards the kart glides
      // back to cruising speed over about a second instead of shedding the
      // gain at once. Real slowdowns (grass, hits, brakes) still bite fast.
      const rate =
        base > r.speed
          ? (boosted ? 3.4 : RESPONSE) * r.character.accel
          : braking || offroad || r.stun > 0 || r.small > 0
            ? 3.8
            : 1.25;
      // Freewheel during a hop. Steering still trims the landing line, but
      // traction and wheel brakes return only after touching down.
      if (r.flight && (!boosted || braking) && r.stun <= 0) r.speed *= Math.exp(-dt * .042);
      else r.speed += (base - r.speed) * (1 - Math.exp(-dt * rate));
      if (r.finish === null) r.peakSpeed = Math.max(r.peakSpeed, r.speed);
      // Steering response (v2.7, STEER): the player's wheel turns in a little
      // faster than v2.6's, and centres faster still when the thumb lifts or
      // crosses over.
      const wheel = r.stun > 0 ? steer * 0.25 : steer,
        easing = wheel * r.steer < 0 || Math.abs(wheel) < Math.abs(r.steer);
      r.steer += (wheel - r.steer) * (1 - Math.exp(-dt * (easing ? STEER.release : STEER.turn)));
      // Cornering, KartRider style: a bend pushes the kart toward its outside
      // (curvature x speed^2). Ordinary steering holds an ordinary bend; a
      // tight bend flat out slides you wide unless you drift (a drift grips
      // better and keeps turning in on its own) or lift off. A player drift is
      // committed to its side: steering in tightens it, steering out widens.
      let push = cornerPush(curve, r.speed, sliding),
        turn = (sliding ? r.driftDirection * 3.5 + r.steer * 4 : r.steer * 7.8) * r.character.grip;
      if (controls.assist !== false) {
        // Assist: never steer into the rail, and soften (not cancel) a slide
        // toward it. A drift through a bend keeps it (hugging the inside of a
        // bend is the racing line, and on touch a drift always turns in
        // fully), but a drift that is not following a bend gets only a little
        // of it: aimed at the rail down a straight, it reaches the rail and
        // bounces off. V2.5's full assist let such a drift ride the rail
        // forever.
        const near = clamp((Math.abs(r.lane) - (half - 2)) / 1.5, 0, 1),
          side = Math.sign(r.lane),
          help = sliding ? 0.35 + 0.65 * driftBend(curve, r.driftDirection) : 1;
        if (turn * side > 0) turn *= 1 - near * help;
        if (push * side > 0) push *= 1 - 0.35 * near * help;
        turn -= side * near * 3 * help;
      }
      if (r.flight) {
        turn *= .76;
        push *= .55;
      }
      // Sideways speed stays within what reads as a slide, never a dart.
      const desired = clamp((turn + push) * clamp(r.speed / 12, 0, 1), -12, 12);
      r.lateral += (desired - r.lateral) * (1 - Math.exp(-dt * (sliding ? 5 : STEER.grip)));
      r.lane += clamp(r.lateral + r.rebound, -12.5, 12.5) * dt;
      this.constrain(r);
      // A drift survives running wide over the kerb and grass (slowly: the
      // grass bites) and ends at the rail, with a bounce (v2.5 cancelled it
      // silently at the kerb, so a drift could ride along the edge).
      const valid = r.speed > 14 && r.stun <= 0 && r.wallCooldown <= 0;
      if (!r.flight && r.rocket <= 0 && r.charge <= 0 && r.finish === null) this.playerDrift(r, steer, drift, curve, valid, controls, dt);
      else if (r.drifting) this.clearDrift(r);
      const before = r.distance;
      r.distance += (r.speed * dt) / clamp(1 + r.lane * curve, 0.65, 1.35);
      if (this.crossLine(r, before, dt)) (arrivals ??= []).push(r);
      if (r.finish !== null) continue;
      this.stepSprings(r, dt);
    }
    // Item odds depend on position and rank. Finish all movement before
    // sampling either of them, including for the player in slot zero.
    for (const r of this.racers) {
      if (r.finish !== null || r.lift > SPRING.clear || r.rescue > 0) continue;
      // Boxes and coins are per racer: taking one hides it for you only. A
      // box you drive into always breaks, even with both slots full (V2.2
      // let you pass straight through it, which read as a glitch).
      for (const b of this.boxes)
        if (b.cooldown <= 0 && !(b.taken[r.id] > 0) && this.contact(r, b, 2.3, 1.7)) {
          b.taken[r.id] = 4;
          if (!r.item || !r.item2) this.giveItem(r, b);
          else this.event("boxBreak", { racer: r.id, box: b.id });
        }
      for (const c of this.coins)
        if (c.cooldown <= 0 && !(c.taken[r.id] > 0) && this.contact(r, c, 1.8, 1.4)) {
          c.taken[r.id] = 8;
          r.coins = Math.min(10, r.coins + 1);
          this.gain(r, GAUGE.coin);
          this.event("coin", { racer: r.id, coin: c.id });
        }
      for (const p of this.pads)
        if (this.time > r.padUntil && this.contact(r, p, 4, 2.5)) {
          this.startBoost(r, 1.4, "pad", 5);
          r.padUntil = this.time + 2;
          this.event("pad", { racer: r.id });
        }
    }
    // Bear hug: a charging bear that reaches its target alongside (within a
    // wider reach than an ordinary bump, as a hug would) knocks it.
    for (const r of this.racers) {
      if (r.finish !== null || !(r.charge > 0) || r.chargeTarget === null || r.stun > 0) continue;
      const t = this.racers[r.chargeTarget];
      if (!t || t.finish !== null || t.rescue > 0 || t.jump > 0 || t.lift > SPRING.clear) continue;
      if (this.contact(t, r, 2.65, BEAR_RAM.reach)) {
        this.knock(t, r);
        r.chargeTarget = null;
        r.charge = Math.min(r.charge, 0.18);
      }
    }
    // Kart contact. V2 removed the whole overlap in one step (up to ~0.45 m of
    // instant sideways/forward jump) and clamped the rear kart's speed to the
    // front one's (up to 32 m/s lost in one step), which read as karts
    // snapping and the screen shaking. Now each pass corrects at most a few
    // centimetres and the rest is resolved with velocity impulses, so karts
    // bump apart over a few frames, firmly but continuously.
    const handled = new Set(),
      bumpKart = (r, time, side) => {
        if (r.bump > 0.15) return;
        r.bump = time;
        r.bumpSide = side;
        if (r.id === 0) playerBumped = true;
      };
    let longitudinalContact = false;
    let playerBumped = false,
      bumpStrength = 0;
    for (let pass = 0; pass < 3; pass++)
      for (let i = 0; i < this.racers.length; i++)
        for (let j = i + 1; j < this.racers.length; j++) {
          const a = this.racers[i],
            b = this.racers[j];
          if (a.finish !== null || b.finish !== null || a.rescue > 0 || b.rescue > 0) continue;
          const dx = this.gap(a.distance, b.distance),
            dy = a.lane - b.lane,
            rx = 2.65,
            ry = 1.95;
          if ((dx / rx) ** 2 + (dy / ry) ** 2 >= 1) continue;
          if (a.jump > 0 || b.jump > 0 || Math.abs(a.lift - b.lift) > SPRING.clear) continue; // airborne: sails over
          // A star, rocket or bear ram ploughs on at full speed: the other
          // kart is knocked aside (spin plus a sideways shove) and pushed out
          // of the way, so the two never sit inside each other.
          const ram = (k) => k.star > 0 || k.rocket > 0 || k.charge > 0;
          if (ram(a) !== ram(b)) {
            const att = ram(a) ? a : b,
              vic = att === a ? b : a,
              side = Math.sign(vic.lane - att.lane) || (vic.id % 2 ? 1 : -1),
              pen = Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2)) * ry - Math.abs(dy);
            this.knock(vic, att);
            // The bear's ram has done its job once it lands on its target.
            if (att.charge > 0 && att.chargeTarget === vic.id) {
              att.chargeTarget = null;
              att.charge = Math.min(att.charge, 0.18);
            }
            if (!handled.has(i * 8 + j)) {
              handled.add(i * 8 + j); // once per step: a firm shove, never a jump
              vic.lane += side * Math.min(Math.max(0, pen), 0.09);
              if (vic.rebound * side < 5) vic.rebound = side * 5;
              this.constrain(vic);
            }
            continue;
          }
          const first = !handled.has(i * 8 + j);
          handled.add(i * 8 + j);
          // A kart under 必杀无敌 is heavy: it shrugs the bump off and the
          // other kart takes the bounce.
          const wa = a.guard > 0 && !(b.guard > 0) ? 0.25 : 1,
            wb = b.guard > 0 && !(a.guard > 0) ? 0.25 : 1,
            ka = (2 * wa) / (wa + wb), // each kart's share of the bounce
            kb = (2 * wb) / (wa + wb);
          if (Math.abs(dy) > 0.25 || Math.abs(dx) < 0.25) {
            const dir = dy ? Math.sign(dy) : i % 2 ? 1 : -1,
              pen = Math.sqrt(Math.max(0, 1 - (dx / rx) ** 2)) * ry - Math.abs(dy),
              // The bounce below does most of the separating, so the overlap
              // itself is corrected gently (a few centimetres per pass).
              push = Math.min(pen * 0.5, 0.03);
            a.lane += dir * push;
            b.lane -= dir * push;
            if (first) {
              // Bounce (v2.6): both karts spring apart, harder the harder they
              // came together, as a sideways speed that decays over a few
              // tenths of a second (continuous, never a jump).
              const closing = Math.max(0, ((b.lateral + b.rebound) - (a.lateral + a.rebound)) * dir),
                kick = Math.min(BUMP.max, BUMP.side + closing * BUMP.closing);
              // Cancel the closing slide, then bounce.
              if (a.lateral * dir < 0) a.lateral *= 0.3;
              if (b.lateral * dir > 0) b.lateral *= 0.3;
              a.rebound = dir * Math.max(a.rebound * dir, Math.min(WALL.max, kick * ka));
              b.rebound = -dir * Math.max(-b.rebound * dir, Math.min(WALL.max, kick * kb));
              const strength = clamp(kick / BUMP.max, 0.3, 1);
              bumpKart(a, 0.35, -dir * strength * Math.min(1, ka));
              bumpKart(b, 0.35, dir * strength * Math.min(1, kb));
              if (a.id === 0 || b.id === 0) bumpStrength = Math.max(bumpStrength, strength);
            }
          } else {
            const dir = Math.sign(dx),
              pen = Math.sqrt(Math.max(0, 1 - (dy / ry) ** 2)) * rx - Math.abs(dx),
              push = Math.min(pen * 0.5, 0.06);
            longitudinalContact = true;
            a.distance += dir * push;
            b.distance -= dir * push;
            if (first) {
              const rear = dx > 0 ? b : a,
                front = dx > 0 ? a : b,
                kr = rear === a ? ka : kb,
                kf = front === a ? ka : kb,
                closing = rear.speed - front.speed;
              // Rear-end (v2.6): the kart behind bounces back off the one in
              // front (losing most of its closing speed, and a bit more) and
              // the one in front is shoved forward, KartRider style. Never a
              // dead stop in one step. A little sideways bounce sends them
              // clear instead of letting them stay nose to tail.
              if (closing > 0) {
                rear.speed -= Math.min(BUMP.rearMax, (closing * BUMP.rear + BUMP.rearMin) * kr);
                front.speed += Math.min(BUMP.frontMax, closing * BUMP.front * kf);
              }
              const off = Math.sign(dy) || (i % 2 ? 1 : -1),
                glance = clamp(1.2 + Math.max(0, closing) * 0.12, 1.2, 2.6);
              a.rebound = clamp(a.rebound + off * glance * ka * 0.5, -BUMP.max, BUMP.max);
              b.rebound = clamp(b.rebound - off * glance * kb * 0.5, -BUMP.max, BUMP.max);
              const strength = clamp(Math.max(0, closing) / 10, 0.3, 1);
              bumpKart(rear, 0.3, 0);
              bumpKart(front, 0.3, 0);
              if (a.id === 0 || b.id === 0) bumpStrength = Math.max(bumpStrength, strength);
            }
          }
          this.constrain(a);
          this.constrain(b);
        }
    // Three separation passes may partly undo one another. Measure the
    // final displacement, then rank ordinary and contact arrivals together.
    if (longitudinalContact) for (const r of this.racers) {
      if (this.crossLine(r, r.previous, 0)) (arrivals ??= []).push(r);
    }
    // Two racers can cross the line in one tick. Announce the interpolated
    // order only once every crossing is known, matching the results screen.
    if (arrivals) {
      const order = this.standings();
      for (const [index, r] of order.entries()) if (arrivals.includes(r)) {
        this.finishes.push(r.id);
        this.event("finish", { racer: r.id, rank: index + 1 });
      }
    }
    if (playerBumped) this.event("bump", { racer: 0, strength: bumpStrength || 0.3 });
    for (const h of this.hazards) {
      h.life -= dt;
      for (const r of this.racers)
        if (r.id !== h.owner && r.finish === null && r.rescue <= 0 && r.jump <= 0 && r.lift <= SPRING.clear && this.contact(r, h, 1.9, 1.4)) {
          this.hit(r, h.owner);
          h.life = 0;
          this.event("pop", { distance: r.distance, lane: r.lane });
          break;
        }
    }
    for (const p of this.projectiles) {
      p.life -= dt;
      const before = p.distance,
        lane = p.lane,
        target = this.racers[p.target];
      if (target && target.finish === null) {
        const close = clamp(1 - this.gap(target.distance, p.distance) / 30, 0, 1);
        p.lane += (target.lane - p.lane) * (1 - Math.exp(-dt * (5 + 11 * close)));
        p.distance += dt * Math.max(62, target.speed + 22);
      } else p.distance += dt * (p.kind === "fire" ? FIRE_SPEED : 62);
      const eligible = this.racers
        .filter((r) => r.id !== p.owner && r.finish === null && r.rescue <= 0 && r.jump <= 0 && r.lift <= SPRING.clear)
        .sort((a, b) => Math.abs(this.gap(a.previous, before)) - Math.abs(this.gap(b.previous, before)));
      for (const r of eligible) {
        const end = this.gap(p.distance, r.distance),
          start = end - (p.distance - before) + (r.distance - r.previous);
        if (sweptContact(start, lane - r.previousLane, end, p.lane - r.lane, 2.1, 1.5)) {
          this.hit(r, p.owner);
          p.life = 0;
          this.event("pop", { distance: r.distance, lane: r.lane });
          break;
        }
      }
    }
    // Nova's meteors land on their targets after a short fall.
    for (const m of this.meteors) {
      m.t -= dt;
      const t = this.racers[m.target];
      if (m.t <= 0 && t && t.finish === null) {
        this.hit(t, m.owner, 1.2);
        this.event("meteor", { racer: t.id, owner: m.owner, distance: t.distance, lane: t.lane });
      }
    }
    this.meteors = this.meteors.filter((m) => m.t > 0);
    this.hazards = this.hazards.filter((x) => x.life > 0);
    this.projectiles = this.projectiles.filter((x) => x.life > 0);
    if (this.player.finish !== null) {
      this.finishWait += dt;
      if (this.finishes.length === this.racers.length || this.finishWait > 10) {
        this.phase = "finished";
        this.event("end");
      }
    }
  }
}
