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

// Elapsed milliseconds at each crossing for the back-left grid example.
// These are targets, never driving inputs. The other seven karts run the
// normal Master controller and react to traffic throughout the race.
export const CHALLENGE_RACE = Object.freeze({
  seed: 7, character: "gold", kart: "classic", rules: "speed",
  format: "single", sameKart: true, difficulty: "master",
});
export const CHALLENGE_TIMES = [
  [16905, 33761, 50478], // 花田晴空环线
  [17993, 35560, 52531], // 蜜桃糖果海湾
  [17780, 34958, 51649], // 星光云端公路
  [19463, 38219, 56467], // 棉花糖码头
  [19484, 38263, 56356], // 雪绒花滑道
  [20572, 40421, 61739], // 金沙绿洲
  [22496, 44078, 65671], // 冰晶峡谷
  [20782, 41651, 62933], // 赤岩峡谷
  [24240, 47540, 70892], // 银河天梯
  [17487, 33495, 49371], // 风铃果园
  [19686, 38578, 57418], // 灯塔回潮湾
  [22600, 44243, 65845], // 天文台折返线
  [18287, 35569, 52703], // 轮渡集散道
  [18355, 36410, 54610], // 春茶谷口
  [20144, 40671, 60020], // 南门早市
  [22172, 43666, 66181], // 苜蓿牧场
  [19279, 37239, 55817], // 浮冰渡口
  [19797, 40945, 60561], // 沙丘驿路
  [21168, 41850, 62764], // 西市运河
  [21527, 42694, 64528], // 龙门吊环道
  [19759, 39706, 59568], // 天顶中继站
  [20223, 40102, 59297], // 溪桥茶园
  [20859, 41353, 62394], // 汽水浪花堤
  [20730, 40054, 59923], // 钟楼九曲街
  [19646, 38961, 58061], // 蓝冰观测站
  [22267, 42922, 62955], // 风蚀石林
  [22674, 43881, 64893], // 货栈回旋线
  [19542, 38788, 58811], // 梯田风车岭
  [21217, 42332, 63425], // 听风竹脊
  [22215, 44544, 67083], // 月蚀引力井
  [22140, 44674, 67669], // 干船坞决胜线
  [21184, 41268, 61261], // 云海十八盘
  [21667, 42563, 63228], // 内城烽火道
  [18226, 35782, 53389], // 星环出发港
  [18647, 36809, 55568], // 琥珀矿口
  [20341, 39868, 59760], // 珊瑚浅湾
  [19515, 38629, 58093], // 月面补给站
  [19815, 38906, 58110], // 风车竖井
  [21020, 41428, 62196], // 鳐鱼洄游道
  [21811, 43545, 64948], // 双星接驳桥
  [21434, 42423, 64138], // 紫晶回廊
  [20258, 39885, 59530], // 潮汐观测站
  [22008, 43496, 64723], // 彗尾折返线
  [23107, 45130, 67219], // 熔炉盘山道
  [22219, 42429, 63703], // 海藻林暗流
  [24382, 48082, 72495], // 引力弹弓
  [24195, 47003, 70342], // 深井连环弯
  [23114, 45653, 68092], // 鲸落大海沟
];
export function challengeFromSearch(search) {
  const values = new URLSearchParams(search).getAll("challenge");
  if (values.length !== 1 || !/^(0|[1-9][0-9]?)$/.test(values[0])) return null;
  const index = Number(values[0]);
  return index < CHALLENGE_TIMES.length ? index : null;
}
