// Compact telemetry from a real two-contact run. No camera, controls or
// race state is changed here. Each trace uses the same seed and starting
// slot, even on tracks where that gives a poor result.
import assert from "node:assert/strict";

const milliseconds = (t) => Math.floor(t * 1000);

function projection(track) {
  // Same horizontal view and inner margin as the handbook's route SVG.
  const xs = track.points.map((p) => p.x),
    zs = track.points.map((p) => p.z);
  const x0 = Math.min(...xs),
    x1 = Math.max(...xs);
  const z0 = Math.min(...zs),
    z1 = Math.max(...zs);
  const scale = Math.min(292 / (x1 - x0), 166 / (z1 - z0));
  return ({ distance, lane }) => {
    const { p } = track.sample(distance, lane);
    return [
      Math.round(1720 + 10 * scale * (p.x - (x0 + x1) / 2)),
      Math.round(1090 + 10 * scale * (p.z - (z0 + z1) / 2)),
    ];
  };
}

const actions = {
  rocketStart: (e) => (e.perfect ? "完美起步" : "起步加速"),
  driftStart: (e) => (e.direction > 0 ? "右漂入弯" : "左漂入弯"),
  drift: (e) => (e.cut ? "反打收漂" : "松开小喷"),
  nitroQueue: (e) => (e.armed ? "预约连喷" : "取消连喷"),
  nitro: () => "氮气点火",
  pad: () => "压加速带",
  spring: () => "弹板起跳",
  ring: () => "穿过金环",
  landing: (e) => (e.clean ? "落地短喷" : "落地"),
  wall: () => "碰到护栏",
};

export function recordDrive() {
  const keys = [],
    cues = [],
    samples = [];
  let previous;
  return {
    events(race) {
      for (const e of race.events) {
        if (e.racer === race.player.id && Object.hasOwn(actions, e.type))
          cues.push([Math.round(race.time * 1000), actions[e.type](e)]);
      }
    },
    step(race, steer, drift, nitro) {
      if (race.phase === "countdown") return;
      const tick = Math.round(race.time * 60),
        p = race.player;
      if (!previous || previous[1] !== steer || previous[2] !== +drift || nitro) {
        // The held buttons apply from the start of the physics tick.
        previous = [Math.round((Math.max(0, tick - 1) * 1000) / 60), steer, +drift, +nitro];
        keys.push(previous);
      }
      this.events(race);
      if (tick % 6 !== 0 && p.finish === null) return;
      // The fastest rival can only be identified after the finish. Freeze
      // competitors at the line once they cross, ignoring their coast.
      const last = samples.at(-1);
      const finish = race.track.length * race.laps;
      samples.push({
        kmh: Math.round(p.speed * 3.6),
        cars: race.racers.map((r) => {
          const prev = last?.cars[r.id];
          if (prev?.distance === finish) return prev;
          return { distance: Math.min(r.distance, finish), lane: r.lane };
        }),
      });
    },
    finish(race) {
      const p = race.player,
        rival = race.standings().find((r) => r !== p);
      assert.equal(race.laps, 3);
      assert.equal(p.gridSlot, 0);
      assert(Number.isFinite(rival.finish));
      const xy = projection(race.track);
      // Every 100 ms, plus the exact finish. XY in 1/10 viewBox unit,
      // speed in km/h and signed lead along the course in decimetres.
      const frames = samples.map(({ cars, kmh }) => {
        const a = cars[p.id],
          b = cars[rival.id];
        return [...xy(a), ...xy(b), kmh, Math.round((a.distance - b.distance) * 10)];
      });
      assert.equal(frames.length, Math.ceil(p.finish * 10) + 1);
      const count = (label) => cues.filter(([, text]) => text === label).length;
      assert.equal(count("反打收漂"), p.cuts);
      assert.equal(count("落地短喷"), p.springBoosts);
      assert.equal(count("氮气点火"), p.nitroUsed);
      assert.equal(count("碰到护栏"), p.walls);
      return {
        name: race.track.config.name,
        laps: p.lapTimes.map(milliseconds),
        rank: race.rank(p),
        rival: rival.character.name,
        other: milliseconds(rival.finish),
        keys,
        cues,
        frames,
      };
    },
  };
}
