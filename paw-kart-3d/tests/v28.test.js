// Tracks in eleven themes, three-race cups, the 大师 class, per-track AI
// driving skill, and the garage catalogue.
import test from "node:test";
import assert from "node:assert/strict";
import { Race, Track, TRACKS, THEMES, CUP_GROUPS, CUPS, DIFFICULTIES, AI_SKILL, KARTS, SERIES, CHARACTERS, themeOf, trackStars, clamp, cornerPush } from "../dist/race.js";

test("tracks: forty-eight, each in a theme, drivable — no bend tighter than the old hairpin, no two parts of the lap too close", () => {
  assert.equal(TRACKS.length, 48);
  assert.equal(THEMES.length, 11);
  assert.deepEqual(TRACKS.slice(0, 3).map((t) => [t.id, t.theme]), [["meadow", 0], ["candy", 1], ["starlight", 2]], "the first three are unchanged");
  assert.equal(new Set(TRACKS.map((t) => t.id)).size, TRACKS.length, "ids are unique");
  for (let i = 0; i < TRACKS.length; i++) {
    const c = TRACKS[i],
      t = new Track(i),
      n = 1200;
    assert(c.theme >= 0 && c.theme < THEMES.length, c.name + " has a theme");
    assert.equal(themeOf(i), c.theme);
    assert(c.name && c.tag && c.desc && c.level && /^#[0-9a-f]{6}$/i.test(c.accent), c.name + " has its garage copy");
    assert(t.length > 780 && t.length < 1150, c.name + " lap " + t.length.toFixed(0) + " m");
    let tightest = 0,
      clear = Infinity;
    for (let k = 0; k < n; k++) tightest = Math.max(tightest, Math.abs(t.curvature((k / n) * t.length)));
    // (The tightest bend up to v2.7 is 蜜桃糖果海湾's hairpin, radius 9.1 m.)
    assert(1 / tightest >= 9, c.name + " tightest radius " + (1 / tightest).toFixed(1) + " m");
    for (let a = 0; a < n; a += 4)
      for (let b = a + 4; b < n; b += 4) {
        if (Math.min(b - a, n - (b - a)) * (t.length / n) < 60) continue;
        clear = Math.min(clear, Math.hypot(t.points[a].x - t.points[b].x, t.points[a].z - t.points[b].z));
      }
    // Room for both roads, their verges and the scenery between them.
    assert(clear >= 44, c.name + ": parts of the lap come within " + clear.toFixed(1) + " m");
    // The new tracks start on a straight (the first three line up in a
    // gentle bend, as they always have).
    if (i >= 3) for (const d of [-20, -10, 0, 10]) assert(Math.abs(t.curvature(d)) < 0.016, c.name + " grid at " + d + " m is straight enough");
  }
  for (let th = 0; th < THEMES.length; th++) assert(TRACKS.some((t) => t.theme === th), THEMES[th].name + " has a track");
});

test("boost pads: the new tracks place theirs on straights; the old three keep their spots", () => {
  for (let i = 0; i < TRACKS.length; i++) {
    const r = new Race({ track: i, seed: 1 }),
      L = r.track.length;
    assert.equal(r.pads.length, 3);
    if (i < 3) assert.deepEqual(r.pads.map((p) => [+(p.distance / L).toFixed(2), p.lane]), [[0.2, 3], [0.48, -3], [0.77, 3]]);
    else {
      assert.deepEqual(r.pads.map((p) => [+(p.distance / L).toFixed(3), p.lane]), TRACKS[i].pads);
      for (const p of r.pads) for (let d = -4; d <= 14; d += 2) assert(Math.abs(r.track.curvature(p.distance + d)) < 0.013, TRACKS[i].name + " pad at " + (p.distance / L).toFixed(2) + " is not in a bend");
    }
  }
});

test("cups: three-race itineraries; every track is in exactly one", () => {
  assert.deepEqual(CUPS.slice(0, 11).map((c) => c.id), ["sunny","adventure","master","tour","sail","terra","relay","wards","trek","summit","apex"]);
  assert.deepEqual(CUPS[0].tracks, [0, 1, 2], "晴空杯 is the cup of v2.7");
  const tour = CUPS.find(c => c.id === "tour");
  assert.deepEqual(tour.tracks.map(i => trackStars(new Track(i))), [1, 3, 5]);
  assert.equal(tour.license, 5);
  const all = CUPS.flatMap((c) => c.tracks);
  assert.deepEqual([...all].sort((a, b) => a - b), TRACKS.map((_, i) => i));
  for (const c of CUPS) assert(c.tracks.length === 3 && c.name && c.icon && c.level);
});

test("four cup groups, including a star selector that covers all fifteen expedition courses", () => {
  assert.deepEqual(CUP_GROUPS.map(g => g.name), ["入门", "进阶", "高手", "探险"]);
  assert.deepEqual(CUP_GROUPS.flatMap(g => g.routes).sort((a, b) => a-b), CUPS.map((_, i) => i));
  assert.equal(new Set(CUPS.map(c => c.id)).size, 16);
  assert.equal(CUP_GROUPS[3].routes.length, 5);
  for (const [n, i] of CUP_GROUPS[3].routes.entries()) {
    assert.equal(CUPS[i].license, n + 1);
    assert.deepEqual(CUPS[i].tracks.map(themeOf), [8, 9, 10]);
    for (const id of CUPS[i].tracks) assert.equal(trackStars(new Track(id)), n+1);
  }
});

test("classes change driving decisions and garage eligibility", () => {
  assert.deepEqual(DIFFICULTIES, ["easy", "normal", "hard", "master"]);
  for (let i = 1; i < DIFFICULTIES.length; i++) {
    const a = AI_SKILL[DIFFICULTIES[i-1]], b = AI_SKILL[DIFFICULTIES[i]];
    assert(b.start > a.start && b.garage > a.garage && b.retry < a.retry && b.cornerDrift > a.cornerDrift);
  }
});

// The racer bot of the balance simulations: steers the line, drifts every
// bend (auto-drift), takes a perfect start, fires nitro on straights.
function botRace(track, difficulty, rules, seed) {
  const r = new Race({ track, seed, difficulty, rules });
  while (r.phase === "countdown") r.step(1 / 60, r.countdown <= 0.25 ? { start: true, steer: 0 } : {});
  for (let f = 0; f < 18000 && r.phase !== "finished"; f++) {
    r.finishWait = 0; // Time the opponents who finish after the normal results screen opens.
    const p = r.player,
      c = r.track.curvature(p.distance + 4),
      need = -cornerPush(c, p.speed, p.drifting) / (7.8 * p.character.grip);
    let steer = clamp(need - p.lane * 0.18, -1, 1);
    if (Math.abs(c) > 0.012) steer = -Math.sign(cornerPush(c, p.speed, false)) || steer;
    r.step(1 / 60, { assist: true, autoDrift: true, steer: Math.abs(steer) < 0.15 ? 0 : steer });
    if (rules === "item") {
      if (p.item && p.roulette === 0) r.useItem();
      if (p.special >= 100 && !r.specialWasted()) r.useSpecial();
    } else if (p.nitroCharges > 0 && Math.abs(r.track.curvature(p.distance + 25)) < 0.012) r.useNitro();
  }
  return r;
}

test("racecraft: three laps on every course, stronger Master field overall, podium reachable", () => {
  let masterTotal = 0, hardTotal = 0, podiums = 0;
  for (const [track, config] of TRACKS.entries()) {
    for (const seed of [1, 2]) {
      for (const difficulty of ["hard", "master"]) {
        const race = botRace(track, difficulty, "speed", seed);
        const leader = Math.min(...race.racers.slice(1).map(r => r.finish ?? Infinity));
        assert.equal(race.phase, "finished", config.name);
        assert(Number.isFinite(leader) && race.player.finish > 30, config.name);
        if (difficulty === "hard") hardTotal += leader;
        else { masterTotal += leader; if (race.rank() <= 3) podiums++; }
      }
    }
  }
  assert(masterTotal < hardTotal, "Masters improve field times over the same courses and seeds");
  assert(podiums > 0 && podiums < TRACKS.length * 2, "podiums are possible and contested");
});

test("karts: thirty-two in eight series; each tunes the player within small bounds; the first four are unchanged", () => {
  assert.equal(Object.keys(KARTS).length, 32);
  assert.deepEqual(SERIES.map((s) => s.id), ["classic", "thunder", "jet", "phantom", "puff", "rally", "enduro", "steam"]);
  assert.deepEqual(
    ["classic", "thunder", "jet", "phantom"].map((id) => [KARTS[id].speed, KARTS[id].accel, KARTS[id].grip, KARTS[id].boost, KARTS[id].charge]),
    [
      [1, 1, 1, 1, 1],
      [1.015, 0.88, 0.98, 1, 1],
      [0.99, 1, 0.94, 1.12, 1],
      [0.99, 1.03, 1.08, 1, 1.15],
    ],
  );
  const gold = CHARACTERS.find((c) => c.id === "gold");
  for (const [id, k] of Object.entries(KARTS)) {
    assert(SERIES.some((s) => s.id === k.series), id + " is in a series");
    assert(id === "classic" ? !k.body : ["club","thunder","jet","phantom","puff","rally","enduro","steam"].includes(k.body), id + " has a body");
    assert(k.name.length > 2);
    assert(k.speed >= 0.98 && k.speed <= 1.02 && k.accel >= 0.85 && k.accel <= 1.1 && k.grip >= 0.93 && k.grip <= 1.1 && k.boost >= 1 && k.boost <= 1.17 && k.charge >= 1 && k.charge <= 1.2, id + " stays within bounds");
    const p = new Race({ seed: 3, character: "gold", kart: id }).player;
    assert.equal(p.kart, id);
    assert(Math.abs(p.character.speed - gold.speed * k.speed) < 1e-9 && p.boostScale === k.boost && p.chargeScale === k.charge);
  }
  for (const s of SERIES) assert.equal(Object.values(KARTS).filter((k) => k.series === s.id).length, 4, s.name + " has its karts");
  // No kart is plainly better than another of its series.
  for (const s of SERIES) {
    const ks = Object.values(KARTS).filter((k) => k.series === s.id),
      stats = (k) => [k.speed, k.accel, k.grip, k.boost, k.charge];
    for (const a of ks)
      for (const b of ks) {
        if (a === b) continue;
        const A = stats(a),
          B = stats(b);
        assert(!(A.every((v, i) => v >= B[i]) && A.some((v, i) => v > B[i])), a.name + " is not simply better than " + b.name);
      }
  }
});
