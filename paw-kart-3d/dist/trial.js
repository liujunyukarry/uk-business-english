// Target seconds for a standing start and three laps. See tools/trial-targets.mjs.
export const TRIAL_TARGETS = [
  [53, 62, 71], // 花田晴空环线
  [56, 66, 77], // 蜜桃糖果海湾
  [56, 65, 75], // 星光云端公路
  [60, 70, 80], // 棉花糖码头
  [60, 69, 78], // 雪绒花滑道
  [64, 74, 85], // 金沙绿洲
  [71, 81, 92], // 冰晶峡谷
  [64, 73, 83], // 赤岩峡谷
  [77, 88, 99], // 银河天梯
  [51, 59, 68], // 风铃果园
  [59, 67, 75], // 灯塔回潮湾
  [68, 79, 90], // 天文台折返线
  [59, 66, 74], // 轮渡集散道
  [58, 67, 77], // 春茶谷口
  [64, 73, 82], // 南门早市
  [69, 76, 84], // 苜蓿牧场
  [58, 67, 77], // 浮冰渡口
  [65, 73, 81], // 沙丘驿路
  [66, 74, 83], // 西市运河
  [69, 78, 87], // 龙门吊环道
  [63, 72, 81], // 天顶中继站
  [65, 73, 81], // 溪桥茶园
  [67, 76, 86], // 汽水浪花堤
  [63, 71, 79], // 钟楼九曲街
  [62, 71, 80], // 蓝冰观测站
  [67, 76, 86], // 风蚀石林
  [68, 79, 91], // 货栈回旋线
  [64, 70, 77], // 梯田风车岭
  [66, 74, 82], // 听风竹脊
  [67, 76, 86], // 月蚀引力井
  [72, 82, 92], // 干船坞决胜线
  [64, 74, 85], // 云海十八盘
  [65, 75, 86], // 内城烽火道
  [57, 65, 74], // 星环出发港
  [57, 67, 77], // 琥珀矿口
  [63, 71, 79], // 珊瑚浅湾
  [62, 70, 79], // 月面补给站
  [63, 72, 81], // 风车竖井
  [65, 75, 85], // 鳐鱼洄游道
  [68, 75, 82], // 双星接驳桥
  [68, 77, 86], // 紫晶回廊
  [63, 71, 79], // 潮汐观测站
  [69, 78, 87], // 彗尾折返线
  [70, 80, 91], // 熔炉盘山道
  [66, 75, 84], // 海藻林暗流
  [75, 84, 93], // 引力弹弓
  [75, 86, 98], // 深井连环弯
  [73, 82, 92], // 鲸落大海沟
];
export const MEDALS = ["金牌", "银牌", "铜牌"];
export const medalFor = (index, seconds) => TRIAL_TARGETS[index].findIndex(goal => seconds > 0 && seconds <= goal);
export const ghostKey = track => "paw-trace-1-" + track.config.id;
export function deltaLabel(seconds) {
  const ms = Math.round(seconds * 1000);
  return (ms > 0 ? "+" : ms < 0 ? "−" : "±") + (Math.abs(ms) / 1000).toFixed(3);
}

// 10 Hz, 5 bytes per pose. Keep the large data outside the career save.
// No inputs, bots, wall clock, or collisions take part in playback.
const HZ = 10, SIZE = 5, LIMIT = 300;
const total = track => Math.round(track.length * 30);
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
export class TrialRecorder {
  constructor() {
    this.data = new Uint8Array((HZ * LIMIT + 1) * SIZE);
    this.data[2] = this.data[4] = 128;
    this.next = 1;
  }
  capture(race) {
    const p = race.player;
    if (!this.data || !race.trial || race.time <= 0) return;
    const t = p.finish ?? race.time;
    if (t > LIMIT || this.next > HZ * LIMIT) {
      this.data = null;
      return;
    }
    if (p.finish === null && t * HZ + 1e-7 < this.next) return;
    const i = this.next++ * SIZE;
    const distance = p.finish !== null ? total(race.track) : Math.round(p.distance * 10);
    this.data[i] = distance >> 8;
    this.data[i+1] = distance & 255;
    this.data[i+2] = 128 + clamp(Math.round(p.lane * 10), -127, 127);
    this.data[i+3] = clamp(Math.round(p.lift * 100), 0, 255);
    this.data[i+4] = 128 + clamp(Math.round(55 * p.steer + 70 * p.driftDirection), -127, 127);
  }
  pack(race) {
    const time = race.player.finish;
    if (!this.data || !time || this.next !== Math.ceil(time * HZ - 1e-7) + 1) return null;
    const bytes = this.data.subarray(0, this.next * SIZE);
    return JSON.stringify({ id: race.track.config.id, time, laps: race.player.lapTimes,
      path: btoa(String.fromCharCode(...bytes)) });
  }
}

export function readGhost(raw, track, record) {
  if (!raw || raw.length > 22000 || !(record > 0 && record <= LIMIT)) return null;
  try {
    const { id, time, laps, path } = JSON.parse(raw);
    if (id !== track.config.id || time !== record || !Array.isArray(laps) || laps.length !== 3 ||
        !laps.every((v,i) => Number.isFinite(v) && v > (laps[i-1] || 0)) ||
        Math.abs(laps[2] - time) > .0001 || typeof path !== "string") return null;
    const last = Math.ceil(time * HZ - 1e-7);
    const bytes = Uint8Array.from(atob(path), c => c.charCodeAt(0));
    if (bytes.length !== (last + 1) * SIZE) return null;
    const distance = i => (bytes[i*SIZE] * 256 + bytes[i*SIZE+1]) / 10;
    const at = i => i === last ? time : i / HZ;
    if (distance(0) !== 0 || distance(last) !== total(track) / 10) return null;
    for (let i=1; i<=last; i++) {
      const step = distance(i) - distance(i-1);
      if (step < 0 || step > 10 || Math.abs(bytes[i*SIZE+2]-128) > 115 || bytes[i*SIZE+3] > 216) return null;
    }
    return {
      time, laps,
      pose(t) {
        const a = clamp(Math.floor(t * HZ), 0, last - 1);
        const f = clamp((t-at(a)) / (at(a+1)-at(a)), 0, 1);
        const mix = k => bytes[a*SIZE+k]*(1-f) + bytes[(a+1)*SIZE+k]*f;
        return { d: distance(a)*(1-f) + distance(a+1)*f, lane: (mix(2)-128)/10,
          lift: mix(3)/100, turn: (mix(4)-128)/128 };
      },
      // Invert the unwrapped distance. A stopped car may occupy a run
      // of identical samples. Use its first crossing, never divide by zero.
      crossing(d) {
        if (d <= 0) return 0;
        if (d >= distance(last)) return time;
        let lo = 0, hi = last;
        while (hi-lo > 1) {
          const mid = (lo + hi) >> 1;
          if (distance(mid) < d) lo = mid;
          else hi = mid;
        }
        return at(lo) + (at(hi) - at(lo)) * (d - distance(lo)) / (distance(hi) - distance(lo));
      }
    };
  } catch { return null; }
}
