// On-demand comparison of the lines driven in the current race. Results
// stay open in the underlying modal. No race input, save or extra WebGL view.
import { bestRecordedLap, duelWindow } from "./race-tape.js?v=cece38c6";
import { airPose, explainJump, explainSkips } from "./jumps.js?v=cece38c6";

const el = id => document.getElementById("reel-" + id);
const write = (node, value) => {
  if (node.textContent !== String(value)) node.textContent = value;
};
const power = {
  drift1: "小喷", drift2: "强喷", drift3: "超级喷", nitro: "氮气", rocket: "火箭",
  item: "冲刺", pad: "加速带", spring: "穿环", draft: "尾流", start: "起步",
};
function state(p) {
  if (p.rescue > 0) return "复位";
  if (p.stun > 0) return "失控";
  if (p.jump || p.flight) return "腾空";
  if (p.braking) return "刹车";
  if (p.star) return "无敌";
  if (p.charge) return "冲撞";
  if (p.boost) return power[p.boostKind] || "加速";
  if (p.shield || p.guard) return "防护";
  return p.drifting ? "漂移" : p.speed < .1 ? "静止" : "行驶";
}

export function raceReel({ prepare, paint, restore, cue, clock, failed }) {
  const dialog = el("view"), slider = el("seek"), select = el("driver"),
    toggle = el("play"), toggleText = toggle.querySelector("b"),
    top = dialog.querySelector(".reel-top"), deck = dialog.querySelector(".reel-deck");
  const mine = {}, other = {};
  let race, tape, span, rival, focus, at, rate = 1, running = false, dirty, lastAt, sizing;
  let prepared = false, button, bestLap;
  // Jump by jump: the same tape, camera and clock, cut to one flight.
  let clips = [], calm = false, jump = null, story = null, parked = null;

  function play(on) {
    running = on;
    toggle.setAttribute("aria-pressed", String(on));
    write(toggleText, on ? "暂停" : at >= span.end ? "重播" : "播放");
    dialog.classList.toggle("held", !on);
  }
  function seek(t, on = false) {
    // Some range controls round the right endpoint to the nearest ms.
    at = t >= span.end - .001 ? span.end : Math.max(span.start, t);
    lastAt = null;
    dirty = true;
    play(on && at < span.end);
  }
  function view(id) {
    focus = id;
    el("me").setAttribute("aria-pressed", String(id === 0));
    el("them").setAttribute("aria-pressed", String(id !== 0));
    lastAt = null;
    dirty = true;
  }
  function resize() {
    if (!dialog.open) return;
    sizing = {
      width: innerWidth, height: innerHeight,
      top: top.getBoundingClientRect().bottom,
      bottom: deck.getBoundingClientRect().top,
    };
    dirty = true;
  }
  function mark(t, kind) {
    if (t <= span.start || t >= span.end) return;
    const tick = document.createElement("i");
    tick.style.left = (100 * (t - span.start) / (span.end - span.start)) + "%";
    tick.className = kind;
    el("ticks").append(tick);
  }
  function choose(id) {
    rival = id;
    span = duelWindow(tape, race, rival);
    dialog.classList.toggle("solo", !span.pair);
    el("me").disabled = !span.pair;
    el("menu").hidden = race.trial;
    el("solo").hidden = !race.trial;
    if (span.pair) {
      select.value = String(id);
      write(el("name"), race.racers[id].name);
    }
    slider.min = String(span.start);
    slider.max = String(span.end);
    write(el("duration"), clock(span.end));
    const solo = !span.pair && !race.trial;
    write(el("note"), solo ? "对手已冲线 · 仅看你" : span.start > 0 ? "仅保留最后 3 分钟" :
      span.pair ? "两车走线 · 先到终点为止" : "本场走线");
    bestLap = span.pair ? null : bestRecordedLap(race.player.lapTimes, span.start, span.end);
    const pass = span.mark?.passed;
    write(el("key"), span.pair ? pass > 0 ? "我的反超" : pass < 0 ? "对手反超" : "最接近" :
      bestLap === null ? "片段起点" : span.start > 0 ? "片内最快" : "最快圈");
    el("ticks").replaceChildren();
    for (const t of race.player.lapTimes) mark(t, "lap");
    if (span.mark) mark(span.mark.at, "key");
    view(span.pair && focus ? rival : 0);
    seek(at, running);
    resize();
  }
  // Cut to flight i. The rival, view, time and speed of the full replay are
  // parked and come back untouched.
  function openJump(i, reduced = calm) {
    if (!clips[i]) return;
    parked ??= { focus, at, rate, running };
    const first = !jump;
    jump = clips[i];
    story = explainJump(jump);
    span = { start: jump.start, end: jump.stop, pair: false, mark: null };
    rate = .5;
    dialog.classList.add("jumping");
    dialog.dataset.tone = story.tone;
    slider.min = String(span.start);
    slider.max = String(span.end);
    slider.setAttribute("aria-label", "逐帧拖动这一跳");
    write(el("count"), "第 " + (i + 1) + " / " + clips.length + " 跳");
    write(el("where"), "第 " + jump.lap + " 圈");
    write(el("verdict"), story.title);
    write(el("advice"), story.detail);
    write(el("entry"), story.kmh);
    write(el("duration"), "半速");
    write(el("note"), tally());
    gauge();
    el("prev").disabled = i === 0;
    el("next").disabled = i === clips.length - 1;
    el("ticks").replaceChildren();
    mark(jump.time, "jump");
    mark(jump.key, "key");
    if (jump.landing) mark(jump.landing.time, "lap");
    focus = 0;
    seek(reduced ? jump.key : span.start, !reduced);
    resize();
    if (first) el("hold").focus({ preventScroll: true });
  }
  function tally() {
    const { log } = tape, p = race.player;
    const lost = log.jumps.length - clips.length;
    return "弹板 " + log.chances + " · 起跳 " + p.springs + " · 穿环 " + p.rings + " · 短喷 " + p.springBoosts +
      (log.skips.length ? "\n" + explainSkips(log.skips) : "") + (lost ? "\n前 " + lost + " 跳已超出 3 分钟记录" : "");
  }
  // The error to scale, seen from the driving seat. A miss beyond the dial
  // sits on its edge and keeps its direction.
  function gauge() {
    const dial = el("dial"), dot = el("dot"), { radius } = jump.plate;
    dial.querySelector(".zone").setAttribute("r", radius);
    dial.querySelector(".hoop").setAttribute("r", radius + .57);
    dial.classList.toggle("unseen", !jump.gate);
    if (!jump.gate) return;
    const size = Math.hypot(story.dx, story.dy), fit = Math.min(1, 3.5 / (size || 1));
    dot.setAttribute("cx", (story.dx * fit).toFixed(2));
    dot.setAttribute("cy", (-story.dy * fit).toFixed(2));
    el("lean").setAttribute("d", "M0 0L" + (story.dx * fit).toFixed(2) + " " + (-story.dy * fit).toFixed(2));
  }
  function leaveJumps(back = true) {
    if (!jump) return;
    const was = parked;
    jump = story = parked = null;
    dialog.classList.remove("jumping");
    delete dialog.dataset.tone;
    el("aim").classList.remove("on");
    slider.setAttribute("aria-label", "拖动查看本场走线");
    if (!back) return;
    rate = was.rate;
    write(el("rate"), rate + "×");
    focus = was.focus;
    at = was.at;
    running = was.running;
    choose(rival);
    el("jumps").focus({ preventScroll: true });
  }
  function start(session, record, reduced, trigger) {
    if (dialog.open || !record || record.count < 2) return;
    button = trigger;
    race = session;
    tape = record;
    calm = reduced;
    dialog.classList.toggle("calm", !!reduced);
    clips = tape.jumpClips();
    el("jumps").hidden = !clips.length;
    focus = 0;
    at = tape.start;
    rate = 1;
    write(el("rate"), "1×");
    write(el("title"), race.track.config.name);
    const picked = document.getElementById("recap-rival");
    select.replaceChildren();
    if (picked) for (const opt of picked.options) select.add(new Option(opt.text, opt.value));
    choose(picked ? Number(picked.value) : null);
    try {
      prepared = true;
      prepare();
      document.body.classList.add("viewing-reel");
      dialog.showModal();
      el("title").focus({ preventScroll: true });
      resize();
      play(!reduced && at < span.end);
      cue();
    } catch (e) { abort(e); }
  }
  function close() {
    if (!prepared) return;
    prepared = false;
    leaveJumps(false);
    running = false;
    if (dialog.open) dialog.close();
    document.body.classList.remove("viewing-reel");
    const picked = document.getElementById("recap-rival");
    if (picked && picked.value !== select.value) {
      picked.value = select.value;
      picked.dispatchEvent(new Event("change"));
    }
    tape = race = span = null;
    clips = [];
    restore();
    button?.focus({ preventScroll: true });
    button = null;
  }
  function abort(e) {
    close();
    failed(e);
  }
  function card(p, suffix) {
    write(el("speed-" + suffix), Math.round(p.speed * 3.6));
    write(el("state-" + suffix), state(p));
  }
  function point(id, p) {
    el(id).setAttribute("transform", "translate(" + p.x.toFixed(1) + " " + p.y.toFixed(1) + ")");
  }
  // The judged zone over the picture. The crossing appears once it has
  // happened, so dragging back towards the board takes it away again.
  function overlay(marks) {
    const layer = el("aim"), seen = !!marks && at > jump.time - .5;
    layer.classList.toggle("on", seen);
    if (!seen) return;
    layer.setAttribute("viewBox", "0 0 " + sizing.width + " " + sizing.height);
    el("rim").setAttribute("d", "M" + marks.rim.map(p => p.x.toFixed(1) + " " + p.y.toFixed(1)).join("L") + "Z");
    point("cross", marks.centre);
    const hit = marks.hit && at >= jump.gate.time - .004;
    layer.classList.toggle("hit", !!hit);
    if (!hit) return;
    point("spot", marks.hit);
    el("offset").setAttribute("d", "M" + marks.centre.x.toFixed(1) + " " + marks.centre.y.toFixed(1) +
      "L" + marks.hit.x.toFixed(1) + " " + marks.hit.y.toFixed(1));
  }
  function frame(dt) {
    if (!dialog.open || (!dirty && !running)) return;
    try {
      if (running && !dirty) at = Math.min(span.end, at + dt * rate);
      if (at >= span.end && running) play(false);
      const delta = lastAt === null ? null : at - lastAt;
      lastAt = at;
      dirty = false;
      tape.pose(at, 0, mine);
      const air = clips.find(c => at >= c.time - 1 / 15 && at < c.end + 1 / 15);
      if (air) airPose(air, at, mine);
      if (!jump) card(mine, "me");
      // Use the same crossing times as the results. A bump back across
      // the stripe never takes a completed lap away.
      let lap = 1;
      while (lap < race.laps && at >= race.player.lapTimes[lap - 1]) lap++;
      write(el("lap"), "回看 · 第 " + lap + " / " + race.laps + " 圈");
      if (jump) {
        write(el("speed"), Math.round(mine.speed * 3.6));
      } else if (span.pair) {
        tape.pose(at, rival, other);
        card(other, "them");
        const gap = mine.distance - other.distance, even = Math.abs(gap) < .05;
        write(el("lead"), even ? "并排" : gap > 0 ? "你领先" : "你落后");
        write(el("gap"), (even ? 0 : Math.abs(gap)).toFixed(1) + " m");
        write(el("hint"), "点车手换视角");
      } else {
        write(el("lead"), "本圈用时");
        write(el("gap"), clock(Math.max(0, at - (race.player.lapTimes[lap-2] || 0))).slice(0, 8));
        write(el("hint"), state(mine));
      }
      const stamp = clock(at);
      write(el("clock"), stamp);
      slider.value = String(at);
      slider.setAttribute("aria-valuetext", jump ? stamp + "，" + story.title : stamp + " / " + el("duration").textContent);
      el("progress").style.transform = "scaleX(" + ((at - span.start) / (span.end - span.start || 1)) + ")";
      const tag = el("tag");
      tag.hidden = true;
      const spot = paint(focus ? other : mine, !span.pair ? null : focus ? mine : other, at, delta, sizing, { jump, clips });
      if (jump) return overlay(spot);
      if (spot && spot.y > sizing.top + 15 && spot.y < sizing.bottom - 22 &&
          spot.x > 30 && spot.x < sizing.width - 30) {
        tag.hidden = false;
        tag.classList.toggle("mine", !!focus);
        write(tag, focus ? "你" : race.racers[rival].name);
        tag.style.transform = "translate(" + spot.x + "px," + spot.y + "px) translate(-50%,-100%)";
      }
    } catch (e) { abort(e); }
  }

  dialog.addEventListener("cancel", e => { e.preventDefault(); close(); });
  dialog.addEventListener("close", () => { if (!dialog.open) close(); });
  el("close").onclick = () => { cue(); close(); };
  select.onchange = () => { choose(Number(select.value)); cue(); };
  el("me").onclick = () => { if (span.pair) { view(0); cue(); } };
  el("them").onclick = () => { view(rival); cue(); };
  slider.oninput = () => seek(slider.valueAsNumber);
  slider.onpointerdown = () => play(false);
  slider.onkeydown = e => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      seek(at + (e.key === "ArrowRight" ? 1 : -1) * (jump ? 1 / 30 : 1));
    }
  };
  toggle.onclick = () => {
    if (at >= span.end) seek(span.start, true);
    else play(!running);
    cue();
  };
  el("key").onclick = () => {
    const t = span.pair ? (span.mark?.at ?? span.end) - 2 : bestLap ?? span.start;
    seek(t, true);
    cue();
  };
  el("line").onclick = () => { seek(span.end - 4.5, true); cue(); };
  // Start with the first jump that went wrong, or the first of a clean set.
  el("jumps").onclick = () => {
    openJump(Math.max(0, clips.findIndex(c => !c.clean)));
    cue();
  };
  el("prev").onclick = () => { openJump(clips.indexOf(jump) - 1); cue(); };
  el("next").onclick = () => { openJump(clips.indexOf(jump) + 1); cue(); };
  el("hold").onclick = () => { seek(jump.key); cue(); };
  el("all").onclick = () => { leaveJumps(); cue(); };
  el("rate").onclick = () => {
    rate = rate === 1 ? .5 : rate === .5 ? .25 : 1;
    write(el("rate"), rate + "×");
    cue();
  };
  addEventListener("resize", resize);
  return {
    get active() { return prepared; },
    get playing() { return prepared && running; },
    start, close, frame,
    pause() { if (prepared) play(false); },
  };
}
