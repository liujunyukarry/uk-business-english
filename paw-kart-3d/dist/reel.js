// On-demand comparison of the lines driven in the current race. Results
// stay open in the underlying modal. No race input, save or extra WebGL view.
import { bestRecordedLap, duelWindow } from "./race-tape.js?v=69f43b75";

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

  function play(on) {
    running = on;
    toggle.setAttribute("aria-pressed", String(on));
    write(toggleText, on ? "暂停" : at >= span.end ? "重播" : "播放");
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
    const ticks = el("ticks");
    ticks.replaceChildren();
    const mark = (t, kind) => {
      if (t <= span.start || t >= span.end) return;
      const tick = document.createElement("i");
      tick.style.left = (100 * (t - span.start) / (span.end - span.start)) + "%";
      tick.className = kind;
      ticks.append(tick);
    };
    for (const t of race.player.lapTimes) mark(t, "lap");
    if (span.mark) mark(span.mark.at, "key");
    view(span.pair && focus ? rival : 0);
    seek(at, running);
    resize();
  }
  function start(session, record, reduced, trigger) {
    if (dialog.open || !record || record.count < 2) return;
    button = trigger;
    race = session;
    tape = record;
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
    running = false;
    if (dialog.open) dialog.close();
    document.body.classList.remove("viewing-reel");
    const picked = document.getElementById("recap-rival");
    if (picked && picked.value !== select.value) {
      picked.value = select.value;
      picked.dispatchEvent(new Event("change"));
    }
    tape = race = span = null;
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
  function frame(dt) {
    if (!dialog.open || (!dirty && !running)) return;
    try {
      if (running && !dirty) at = Math.min(span.end, at + dt * rate);
      if (at >= span.end && running) play(false);
      const delta = lastAt === null ? null : at - lastAt;
      lastAt = at;
      dirty = false;
      tape.pose(at, 0, mine);
      card(mine, "me");
      // Use the same crossing times as the results. A bump back across
      // the stripe never takes a completed lap away.
      let lap = 1;
      while (lap < race.laps && at >= race.player.lapTimes[lap - 1]) lap++;
      write(el("lap"), "回看 · 第 " + lap + " / " + race.laps + " 圈");
      if (span.pair) {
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
      slider.setAttribute("aria-valuetext", stamp + " / " + el("duration").textContent);
      el("progress").style.transform = "scaleX(" + ((at - span.start) / (span.end - span.start || 1)) + ")";
      const tag = el("tag");
      tag.hidden = true;
      const point = paint(focus ? other : mine, !span.pair ? null : focus ? mine : other, at, delta, sizing);
      if (point && point.y > sizing.top + 15 && point.y < sizing.bottom - 22 &&
          point.x > 30 && point.x < sizing.width - 30) {
        tag.hidden = false;
        tag.classList.toggle("mine", !!focus);
        write(tag, focus ? "你" : race.racers[rival].name);
        tag.style.transform = "translate(" + point.x + "px," + point.y + "px) translate(-50%,-100%)";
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
      seek(at + (e.key === "ArrowRight" ? 1 : -1));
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
  el("rate").onclick = () => {
    rate = rate === 1 ? .5 : rate === .5 ? .25 : 1;
    write(el("rate"), rate + "×");
    cue();
  };
  addEventListener("resize", resize);
  return {
    get active() { return prepared; },
    start, close, frame,
    pause() { if (prepared) play(false); },
  };
}
