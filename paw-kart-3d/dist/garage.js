// IDs and colours are permanent. The suffix is an edition within a family,
// never a new save slot. All tuning, ownership and visual stages come from
// the same edition, independent of the order of properties in this file.
const MODELS = {
  classic: { name: "经典卡丁", series: "classic" },
  classic2: { name: "经典·珊瑚", series: "classic", body: "club", trim: { shell: 0xdd7153, accent: 0xffdfab } },
  classic3: { name: "经典·海松", series: "classic", body: "club", trim: { shell: 0x437f74, accent: 0xe2d6a2 } },
  classic4: { name: "经典·夜航", series: "classic", body: "club", trim: { shell: 0x3e526f, accent: 0xf1b658 } },
  puff: { name: "棉花糖·蜜桃", series: "puff", body: "puff" },
  puff2: { name: "棉花糖·薄荷", series: "puff", body: "puff", trim: { shell: 0x8fe3c8, cream: 0xfffaf0, accent: 0x3fb98f, glow: 0xb6ffe6, under: 0x6fe0c0 } },
  puff3: { name: "棉花糖·葡萄", series: "puff", body: "puff", trim: { shell: 0xb79bf0, cream: 0xfff6fb, accent: 0x8a5ad8, glow: 0xe2c8ff, under: 0xa57cff } },
  puff4: { name: "棉花糖·青柠", series: "puff", body: "puff", trim: { shell: 0xa6bf58, cream: 0xe2ebaf, accent: 0x749850 } },
  rally: { name: "山猫拉力·沙狐", series: "rally", body: "rally", trim: { shell: 0xdc964f, accent: 0xeee2b9 } },
  rally2: { name: "山猫拉力·松石", series: "rally", body: "rally", trim: { shell: 0x3a8474, accent: 0xe6bf65 } },
  rally3: { name: "山猫拉力·雪豹", series: "rally", body: "rally", trim: { shell: 0xe3e7df, accent: 0x4b7682 } },
  rally4: { name: "山猫拉力·赤岩", series: "rally", body: "rally", trim: { shell: 0xa64d36, accent: 0xc4b18b } },
  thunder: { name: "闪电 GT", series: "thunder", body: "thunder" },
  thunder2: { name: "闪电 GT·黑金", series: "thunder", body: "thunder", trim: { paint: 0x1c1e24, stripe: 0xe2b34a, tail: 0xffae3a, under: 0xffae3a, rim: 0xe2b34a, metal: 0.65 } },
  thunder3: { name: "闪电 GT·冰蓝", series: "thunder", body: "thunder", trim: { paint: 0xeef3f9, stripe: 0x3d9ef0, tail: 0x48d4ff, under: 0x48d4ff, metal: 0.3 } },
  thunder4: { name: "闪电 GT·铜雀", series: "thunder", body: "thunder", trim: { paint: 0x276865, stripe: 0xf4ca78, rim: 0xf4ca78, tail: 0xf4ca78 } },
  jet: { name: "喷射火箭", series: "jet", body: "jet" },
  jet2: { name: "喷射火箭·烈焰", series: "jet", body: "jet", trim: { body: 0x2a2a30, accent: 0xff4a1f, fire: 0xff5a2a, under: 0xff4a1f, rim: 0xd8dde4 } },
  jet3: { name: "喷射火箭·星尘", series: "jet", body: "jet", trim: { body: 0xbfaef2, accent: 0xf4f1ff, fire: 0x8ad8ff, under: 0x9a7bff, rim: 0xe9e4ff } },
  jet4: { name: "喷射火箭·黄蜂", series: "jet", body: "jet", trim: { body: 0xe5ac3c, accent: 0x252e3a, rim: 0x252e3a } },
  enduro: { name: "耐力原型·勒芒蓝", series: "enduro", body: "enduro", trim: { shell: 0x306786, accent: 0xf28d54 } },
  enduro2: { name: "耐力原型·银箭", series: "enduro", body: "enduro", trim: { shell: 0xbdc9ce, accent: 0x377775 } },
  enduro3: { name: "耐力原型·珊瑚礁", series: "enduro", body: "enduro", trim: { shell: 0xdb806e, accent: 0xffe4cc } },
  enduro4: { name: "耐力原型·碳黑", series: "enduro", body: "enduro", trim: { shell: 0x3c454c, accent: 0xebae57 } },
  phantom: { name: "幻影星舰", series: "phantom", body: "phantom" },
  phantom2: { name: "幻影星舰·暗夜", series: "phantom", body: "phantom", trim: { paint: 0x2a1a42, graphite: 0x3b2b57, glass: 0x3a1f5a, neon: 0xff4fd8, neon2: 0x7f6bff } },
  phantom3: { name: "幻影星舰·极光", series: "phantom", body: "phantom", trim: { paint: 0xe8eef6, graphite: 0xaab6c6, glass: 0x2a5a7a, neon: 0x4dffb0, neon2: 0x4de3ff } },
  phantom4: { name: "幻影星舰·银梭", series: "phantom", body: "phantom", trim: { paint: 0x90aeac, graphite: 0x455965, neon: 0xf5a35b, neon2: 0x6cd4d1 } },
  steam: { name: "蒸汽车坊·黄铜号", series: "steam", body: "steam", trim: { shell: 0x385d58, accent: 0xcfa25c } },
  steam2: { name: "蒸汽车坊·石榴红", series: "steam", body: "steam", trim: { shell: 0x8e4046, accent: 0xe4b174 } },
  steam3: { name: "蒸汽车坊·海雾", series: "steam", body: "steam", trim: { shell: 0x8a9fa7, accent: 0xe5d4a0 } },
  steam4: { name: "蒸汽车坊·孔雀蓝", series: "steam", body: "steam", trim: { shell: 0x386779, accent: 0xdf9c56 } },
};

// Base tuning by family, in thousandths of the unmodified driver's spec.
// Order is top speed, acceleration, grip, boost duration, charge rate.
// Every finish counts, including time trials and individual rounds of a cup.
export const GARAGE_TIERS = [
  { series:"classic", steps:[0,1,3,6],   base:[1000,1000,1000,1000,1000] },
  { series:"puff",    steps:[1,2,4,7],   base:[1000,1060,1010,1000,1000] },
  { series:"rally",   steps:[2,4,7,10],  base:[1000,1030,1060,1000,1010] },
  { series:"thunder", steps:[3,5,9,12],  base:[1013, 995,1000,1020,1000] },
  { series:"jet",     steps:[6,8,11,15], base:[1001,1000, 985,1100,1000] },
  { series:"enduro",  steps:[8,11,13,17],base:[1009,1010,1000,1055,1010] },
  { series:"phantom", steps:[10,12,16,19],base:[1004,1015,1065,1010,1100] },
  { series:"steam",   steps:[14,15,18,20],base:[1001,1008,1015,1050,1120] },
].map(t => ({...t, races:t.steps[0]}));

export const SERIES = [
  { id:"classic", name:"经典", tag:"均衡" },
  { id:"puff", name:"棉花糖", tag:"起步" },
  { id:"rally", name:"山猫拉力", tag:"过弯" },
  { id:"thunder", name:"闪电 GT", tag:"极速" },
  { id:"jet", name:"喷射火箭", tag:"长喷" },
  { id:"enduro", name:"耐力原型", tag:"高速巡航" },
  { id:"phantom", name:"幻影星舰", tag:"操控" },
  { id:"steam", name:"蒸汽车坊", tag:"集气" },
];
export const EDITIONS = ["基础型","运动型","竞赛型","旗舰型"];
export const TUNING = ["speed","accel","grip","boost","charge"];
const GAINS = [[0,0,0,0,0],[6,19,12,21,25],[13,38,25,45,50],[21,60,40,75,80]];
// Display only. Speed weighs most because it sets the ceiling on every
// straight. This index is never applied to a racer or used for matchmaking.
const WEIGHTS = [58,10,8,14,10];

export const KARTS = {};
for (const {series,steps,base} of GARAGE_TIERS) {
  steps.forEach((races,i) => {
    const edition = i + 1, id = series + (i ? edition : ""), model = MODELS[id];
    const values = base.map((v,j) => v + GAINS[i][j]);
    KARTS[id] = {
      ...model, id, edition, grade: EDITIONS[i], races,
      trim: {...model.trim, edition},
      rating: Math.round(values.reduce((v,n,j) => v + n * WEIGHTS[j],0)/100),
      ...Object.fromEntries(TUNING.map((key,j) => [key,values[j]/1000])),
    };
  });
}

// 2.17 granted all editions of an unlocked series together. Snapshot the
// pre-migration count once; new finishes must never extend that exemption.
export function garageLegacy(stored) {
  if (!stored) return 0;
  if (Number.isInteger(stored.legacySeries)) return Math.max(0,Math.min(GARAGE_TIERS.length,stored.legacySeries));
  const finishes = Number.isSafeInteger(stored.races) ? stored.races : 0;
  return GARAGE_TIERS.filter(t => t.races <= finishes).length;
}
export function racesLeft(kart,save) {
  if (save.openGarage || GARAGE_TIERS.findIndex(t => t.series === kart.series) < save.legacySeries) return 0;
  return Math.max(0,kart.races-save.races);
}
export function newlyEarned(save) {
  if (save.races < 1) return [];
  const before = {...save,races:save.races-1};
  return Object.values(KARTS).filter(k => !racesLeft(k,save) && racesLeft(k,before));
}
