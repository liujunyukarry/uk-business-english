// This helper can only press existing buttons. Steering, race timing and
// power-up inventory all belong to the normal race simulation.
export class EasyDrive {
  constructor() {
    this.checkAt = 0;
    this.turn = "";
    this.waitUntil = 0;
    this.tried = false;
    this.item = null;
    this.useAt = 0;
  }

  step(race) {
    const p = race.player, now = race.time;
    if (race.phase !== "racing" || p.finish !== null || now < this.checkAt) return;
    this.checkAt = now + .2;
    if (p.rescue || p.rocket || p.charge || p.jump || p.stun || p.flight) return;
    if (race.rules === "speed") {
      if (p.nitroCharges && !p.nitroBurn && !p.nitroNext && p.boost < .2 && !p.drifting &&
          p.speed > 18 && Math.abs(race.track.curvature(p.distance + 20)) < .012)
        race.pressNitro();
      return;
    }
    // Give each reveal its own beat, including two identical items in a row.
    const item = p.roulette > 0 ? null : p.item;
    if (this.item !== item) {
      this.item = item;
      this.useAt = now + .85;
    }
    if (p.special >= 100 && !p.guard && !race.specialHold() && race.useSpecial()) {
      this.checkAt = now + 1.4;
      return;
    }
    if (!item || now < this.useAt) return;
    if (item === "shield" && (p.guard || p.shield || p.star)) return;
    if (item === "boost" && (p.boost > .2 || p.drifting)) return;
    if (race.useItem()) {
      this.item = null;
      this.checkAt = now + .85;
    }
  }

  // Keep the same cue while the thumb follows a bend. A short dead band
  // after release avoids asking for the same input over and over.
  cue(race, steer) {
    const p = race.player;
    if (p.finish !== null || p.rescue || p.rocket || p.charge || p.jump || p.stun || p.flight)
      return this.turn = "";
    if (race.phase === "countdown") return "start";
    if (steer) this.tried = true;
    // Negative grid positions wrap to the previous lap's last bend.
    // Leave the launch straight clear until the kart crosses the line.
    if (p.distance < 0 || (race.time < 1.5 && p.speed < 20))
      return this.tried ? "" : "intro";
    const edge = Math.abs(p.lane) > race.track.width / 2 - 1.7;
    const bend = race.track.curvature(p.distance + Math.min(17, p.speed * .42));
    const into = bend > 0 ? "left" : "right";
    const direction = Math.abs(bend) > (this.turn === into ? .006 : .011) ? -Math.sign(bend) : 0;
    if (steer && ((edge && steer * p.lane > 0) || (p.drifting && steer !== direction))) {
      this.waitUntil = race.time + .65;
      return this.turn = "release";
    }
    if (direction && !(edge && direction * p.lane > 0) &&
        (race.time >= this.waitUntil || direction * p.lane < 0))
      return this.turn = into;
    this.turn = "";
    return !this.tried && race.time < 4 ? "intro" : "";
  }
}
