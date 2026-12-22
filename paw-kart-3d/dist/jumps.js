// What happened at every spring board the player drove at. Read from the
// physics step that judged it, never worked out later from replay frames.
// A chance, a launch, a hoop, a paid landing and a reset are five different
// facts, and the results screen counts the same ones.
import { SPRING, springHeight } from "./race.js?v=cece38c6";

const LEAD = 1, TAIL = 1;

export class JumpLog {
  constructor(race) {
    this.plates = race.springs || [];
    this.length = race.track.length;
    this.jumps = [];
    this.skips = [];
    this.open = null;
    this.finish = null;
    this.seenStep = race.stepNo;
    this.passed = this.plates.map(p => this.round(race.player.distance, p));
  }
  round(distance, plate) {
    return Math.floor((distance - plate.distance) / this.length);
  }
  get chances() { return this.jumps.length + this.skips.length; }

  // Once after every physics step, before anyone clears its events.
  observe(race) {
    if (this.finish !== null || race.stepNo === this.seenStep) return;
    this.seenStep = race.stepNo;
    const p = race.player;
    for (const e of race.events) {
      if (e.racer !== 0) continue;
      if (e.type === "spring") this.launch(e, p);
      const jump = this.open;
      if (!jump) continue;
      if (e.type === "wall") jump.wall ??= { time: race.time, side: e.side };
      else if (e.type === "hit") jump.hit ??= { time: race.time };
      else if (e.type === "landing") {
        jump.landing = { time: race.time - (e.flight.elapsed - SPRING.travel), lane: e.lane };
        jump.clean = e.clean;
        jump.fault = e.fault;
        this.close(jump.landing.time);
      } else if (e.type === "rescue") {
        jump.rescue = { time: race.time };
        this.close(race.time);
      }
    }
    this.plates.forEach((plate, i) => {
      const round = this.round(p.distance, plate);
      if (round <= this.passed[i]) return;
      this.passed[i] = round;
      if (!this.jumps.some(j => j.plate === plate && j.round === round)) this.skip(p, plate, round);
    });
    if (p.finish !== null) {
      this.finish = p.finish;
      if (this.open) {
        this.open.crossed = true;
        this.close(p.finish);
      }
    }
  }
  launch({ plate, flight }, p) {
    // A bump can carry the kart back over the line it has just launched from.
    const round = Math.round((flight.launch.distance - plate.distance) / this.length);
    this.skips = this.skips.filter(s => s.plate !== plate || s.round !== round);
    this.open = {
      plate, round, flight, lap: p.lapTimes.length + 1, ...flight.launch,
      landing: null, clean: false, fault: "", wall: null, hit: null, rescue: null, crossed: false, end: null,
    };
    this.jumps.push(this.open);
  }
  close(time) {
    const jump = this.open, f = jump.flight;
    jump.gate = f.gate;
    jump.scored = f.scored;
    jump.end = time;
    this.open = null;
  }
  // Driving past the board is a choice, not a mistake. Keep the reason, but
  // there is no flight to replay.
  skip(p, plate, round) {
    const span = p.distance - p.previous;
    const back = span > 0 ? Math.min(1, (p.distance - plate.distance - round * this.length) / span) : 0;
    const offset = p.lane - (p.lane - p.previousLane) * back - plate.lane;
    this.skips.push({
      plate, round, lap: p.lapTimes.length + 1, offset, speed: p.speed,
      why: p.rescue > 0 || p.stun > 0 || p.charge > 0 || p.rocket > 0 || p.jump > 0 ? "busy" :
        Math.abs(offset) > plate.half ? "wide" : p.speed < SPRING.minSpeed ? "slow" : "bump",
    });
  }

  // Flights that are still wholly on the tape. A long race drops its first
  // minutes, and a jump without its run-up explains nothing.
  clips(from, to) {
    const last = Math.min(to, this.finish ?? to);
    return this.jumps.filter(j => j.end !== null && j.time - LEAD * .5 >= from && j.end <= last + 1e-6)
      .map(j => ({ ...j, start: Math.max(from, j.time - LEAD), stop: Math.min(last, j.end + TAIL), key: keyMoment(j) }));
  }
}

// The moment worth freezing: the plane of the hoop, or whatever ruined a
// landing that had already gone through it.
function keyMoment(j) {
  if (j.scored && !j.clean) {
    const spoiled = j.rescue || (j.fault === "wall" ? j.wall : j.fault === "stun" ? j.hit : null) || j.landing;
    if (spoiled) return spoiled.time;
  }
  return j.gate?.time ?? j.wall?.time ?? j.rescue?.time ?? j.end;
}

// Between two 15 Hz samples the parabola is known exactly. Without this the
// kart would leave the ground a car length before the board.
export function airPose(jump, time, pose) {
  if (time < jump.time || time >= jump.end) {
    pose.lift = 0;
    pose.flight = null;
    return pose;
  }
  pose.flight ??= {};
  pose.flight.elapsed = time - jump.time;
  pose.lift = springHeight(pose.flight.elapsed);
  return pose;
}

// Whether the line being driven right now goes through the hoop: 1 yes, -1 no,
// 0 when the kart is not on its way there. A cue only; the flight is judged
// where it crosses the plane.
export function hoopLine(plate, kart, ahead) {
  if (ahead <= 0 || ahead > 74) return 0;
  if (!kart.flight && Math.abs(kart.lane - plate.lane) > plate.half + .3) return 0;
  const lane = kart.lane + kart.lateral * Math.min(.5, ahead / Math.max(12, kart.speed));
  return Math.abs(lane - plate.target) < plate.radius * .92 ? 1 : -1;
}

const metres = n => Math.max(.1, Math.abs(n)).toFixed(1) + " m";
const SIDE = { "-1": "左", 1: "右" };
// Lanes grow to the player's right, so a positive error reads as 偏右.
export function explainJump(j) {
  const { radius, target } = j.plate, kmh = Math.round(j.speed * 3.6);
  const gate = j.gate, dx = gate ? gate.lane - target : 0, dy = gate ? gate.height - SPRING.aim : 0;
  const side = Math.sign(dx) || 1, own = SIDE[side], other = SIDE[-side];
  const out = (tone, title, detail) => ({ tone, title, detail, dx, dy, side: Math.abs(dx) < .25 ? 0 : side, kmh });
  if (j.rescue) return out("bad", "冲出赛道 · 复位", j.scored ? "已经穿环，落地前冲出了护栏。" : "起跳后没有收住方向，先回到路中间。");
  if (j.crossed) return out("warn", "冲线时还在空中", j.scored ? "已经穿环，没等到落地判定。" : "这一跳没等到落地判定。");
  if (!gate) return out("bad", "没飞到金环就落地", "空中掉速太多。带着速度压板再试。");
  if (!j.scored) {
    if (gate.height <= SPRING.clear) return out("bad", "太低 · 没进环", "起跳只有 " + kmh + " km/h。先提速再压板。");
    const need = metres(Math.abs(dx) - Math.sqrt(Math.max(0, radius * radius - dy * dy)));
    const before = j.lane - target;
    return out("bad", "偏" + own + " " + metres(dx) + (Math.abs(dx) - radius < .6 ? " · 擦过环外" : " · 飞到环外"),
      before * side < -radius * .5 ? "修正过头，少带 " + need + " 就进环。" :
      Math.abs(dx) > Math.abs(before) + .2 ? "还在往" + own + "飘，起跳就向" + other + "带 " + need + "。" :
      "方向对了，再向" + other + " " + need + " 就进环。");
  }
  if (j.fault === "wall") return out("warn", "穿环后碰栏", "落地前回正，别再压向" + SIDE[Math.sign(j.wall?.side) || side] + "侧护栏。");
  if (j.fault === "stun") return out("warn", "穿环后失控", "落地前被击中，短喷作废。");
  if (j.fault === "edge") return out("warn", "落在路面外", "穿环后提前回正，落回路面才有短喷。");
  return out("good", "穿环 · 落地短喷", Math.abs(dx) < .25 ? "几乎正中环心，照这样来。" :
    "偏" + own + " " + metres(dx) + (Math.abs(dx) > radius * .36 ? "，再向" + other + "收一点更稳。" : "，离环心不远。"));
}

export function explainSkips(skips) {
  if (!skips.length) return "";
  const s = skips[0];
  const why = { wide: "偏" + SIDE[Math.sign(s.offset) || 1] + " " + metres(s.offset) + "，没压上板",
    slow: "只有 " + Math.round(s.speed * 3.6) + " km/h，不够起跳", busy: "当时不能起跳", bump: "在板线上被撞开" }[s.why];
  return "第 " + s.lap + " 圈" + why + (skips.length > 1 ? "，另有 " + (skips.length - 1) + " 次没起跳" : "");
}
