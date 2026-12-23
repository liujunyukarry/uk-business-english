// A self-contained pad. No race inputs, animation timers or save writes are
// needed to compare throws. Applying is the only path out that saves a setup.
import { ControlState, SLIDE_DRIFT, SLIDE_RANGES } from "./input.js?v=ad3bf9af";

const wheel = `
  <svg viewBox="0 0 180 166" aria-hidden="true" class="practice-wheel">
    <defs>
      <linearGradient id="rim-metal" x2="0" y2="1">
        <stop stop-color="#fffce6"/><stop offset=".54" stop-color="#9bbdb8"/><stop offset="1" stop-color="#648a85"/>
      </linearGradient>
      <linearGradient id="rim-grip" x2=".35" y2="1">
        <stop stop-color="#476766"/><stop offset=".48" stop-color="#284b4d"/><stop offset="1" stop-color="#143135"/>
      </linearGradient>
    </defs>
    <g transform="translate(90 87)">
      <path d="M-77 0a77 77 0 0 1 154 0" fill="none" stroke="#cff1dc" stroke-opacity=".62" stroke-width="6" stroke-dasharray="1.4 7.22"/>
      <path fill="#ffd892" d="M-4-83h8l-4 8z"/>
      <g id="practice-rim">
        <circle cy="4" r="60" fill="none" stroke="#001a20" stroke-width="22"/>
        <path d="M-59-13L-22-9Q0-6 22-9L59-13 55 3 25 12Q13 18 12 29L10 60H-10L-12 29Q-13 18-25 12L-55 3Z"
          fill="url(#rim-metal)" stroke="#082b2d" stroke-width="2"/>
        <path d="M-49-6L-19-3V3L-46-1ZM49-6L19-3V3L46-1ZM-4 22H4L3 47H-3Z" fill="#26494b"/>
        <circle r="60" fill="none" stroke="url(#rim-grip)" stroke-width="18"/>
        <path d="M-41-44a60 60 0 0 1 82 0M-35 49a60 60 0 0 0 70 0" fill="none" stroke="#95d6bd" stroke-width="17"/>
        <path d="M-45-40a60 60 0 0 1 90 0" fill="none" stroke="#ffbc58" stroke-width="20" stroke-dasharray="0 44.9 11 110"/>
        <path d="M-62-22a66 66 0 0 1 124 0" fill="none" stroke="#fff" stroke-width="2.4" stroke-opacity=".42"/>
        <path d="M-58-21a62 62 0 0 0 1 44M58-21a62 62 0 0 1-1 44" fill="none" stroke="#fef1be" stroke-width="2.5" stroke-opacity=".6" stroke-dasharray="2 5"/>
        <circle r="24" fill="#0d2e32" stroke="url(#rim-metal)" stroke-width="3"/>
        <circle r="18" fill="#ffcf80"/>
        <g fill="#113e39">
          <ellipse cx="-10" cy="-3" rx="2.7" ry="3.8" transform="rotate(-18 -10 -3)"/>
          <ellipse cx="-4" cy="-8" rx="2.7" ry="4"/>
          <ellipse cx="4" cy="-8" rx="2.7" ry="4"/>
          <ellipse cx="10" cy="-3" rx="2.7" ry="3.8" transform="rotate(18 10 -3)"/>
          <path d="M0-2C-4-2-12 6-8 10Q-6 12 0 10Q6 12 8 10C12 6 4-2 0-2Z"/>
        </g>
      </g>
    </g>
  </svg>`;

export function trySteering(save, apply) {
  if (document.getElementById("steering-sheet")) return;
  const panel = document.createElement("dialog");
  panel.id = "steering-sheet";
  panel.setAttribute("aria-labelledby", "practice-heading");
  panel.innerHTML = `
    <header>
      <h2 id="practice-heading">试转向</h2>
      <span>确认后生效</span>
      <button id="practice-close" aria-label="放弃试用，返回设置" autofocus>×</button>
    </header>
    <div class="practice-body">
      <div class="practice-console">
        <div class="practice-dash">
          ${wheel}
          <div class="practice-reading">
            <small>转向幅度</small>
            <strong><b id="practice-number">0</b>%</strong>
            <span id="practice-direction">方向居中</span>
          </div>
        </div>
        <div id="practice-pad" role="group" aria-label="试转触摸区，也可以按住左右方向键" aria-describedby="practice-note" tabindex="0">
          <i aria-hidden="true"></i><span id="practice-prompt">在这里左右滑动</span><i aria-hidden="true"></i>
          <b aria-hidden="true"></b>
        </div>
      </div>
      <section>
        <div class="practice-choices" role="group" aria-label="转向方式">
          <button data-style="tap">点按转向</button><button data-style="slide">滑动转向</button>
        </div>
        <div id="practice-range" role="group" aria-label="滑动行程">
          ${SLIDE_RANGES.map((range,i)=>'<button data-range="'+range+'">'+["短行程","标准","长行程"][i]+'</button>').join("")}
        </div>
        <p id="practice-note"></p>
        <button id="practice-use" class="primary"></button>
      </section>
    </div>`;
  document.body.append(panel);
  const byId = id => panel.querySelector("#practice-" + id);
  const pad = byId("pad"), state = new ControlState();
  const styles = panel.querySelectorAll("[data-style]"), ranges = panel.querySelectorAll("[data-range]");
  let slide = true, reach = save.slideRange;
  const side = (x,width) => x < width/2 ? "left" : "right";
  function draw() {
    const contact = state.steering();
    const axis = contact?.slide?.axis ?? (contact ? (contact.control === "left" ? -1 : 1) : 0);
    const amount = Math.abs(axis), dir = axis < 0 ? "左" : "右";
    panel.style.setProperty("--axis", String(axis));
    byId("number").textContent = !amount ? 0 : amount === 1 ? 100 : Math.min(99, Math.max(1, Math.round(amount * 100)));
    byId("direction").textContent = !amount ? "方向居中"
      : amount < SLIDE_DRIFT ? "向" + dir + "微调" : amount === 1 ? dir + "转打满" : "向" + dir + "转弯";
    pad.classList.toggle("holding", !!contact);
    pad.dataset.side = !axis ? "centre" : contact.control;
    if (contact?.slide) {
      pad.style.setProperty("--origin", contact.slide.origin + "px");
      pad.style.setProperty("--tip", contact.slide.x + "px");
    }
  }
  function reset() { state.clear(); draw(); }
  function choose() {
    reset();
    panel.classList.toggle("sliding", slide);
    for (const b of styles) b.setAttribute("aria-pressed", String((b.dataset.style === "slide") === slide));
    for (const b of ranges) {
      b.disabled = !slide;
      b.setAttribute("aria-pressed", String(+b.dataset.range === reach));
    }
    byId("prompt").textContent = slide ? "在这里左右滑动" : "按左边或右边";
    byId("note").textContent = slide ? "按下的位置是中心，滑得越远转得越多。" +
      (reach === 32 ? "短行程更快打满。" : reach === 60 ? "长行程方便微调。" : "松手回正。")
      : "按住左半边左转，按住右半边右转。轻点一下可以小幅修正，松手回正。";
    byId("use").textContent = slide ? "使用滑动转向" : "使用点按转向";
  }
  for (const b of styles) b.onclick = () => { slide = b.dataset.style === "slide"; choose(); };
  for (const b of ranges) b.onclick = () => { reach = +b.dataset.range; choose(); };
  pad.onpointerdown = e => {
    if (e.button !== 0) return;
    e.preventDefault();
    const rect = pad.getBoundingClientRect(), x = e.clientX - rect.left;
    pad.setPointerCapture(e.pointerId);
    state.press(e.pointerId, side(x, rect.width), "pointer",
      slide ? { origin:x, x, width:rect.width, reach, axis:0 } : null);
    draw();
  };
  pad.onpointermove = e => {
    const contact = state.contacts.get(e.pointerId);
    if (!contact) return;
    const rect = pad.getBoundingClientRect(), x = e.clientX - rect.left;
    if (contact.slide) contact.slide.x = x;
    if (state.move(e.pointerId, side(x, rect.width), x) || contact.slide) draw();
  };
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    pad.addEventListener(type, e => { if (state.release(e.pointerId)) draw(); });
  pad.onkeydown = e => {
    if (!["ArrowLeft","ArrowRight"].includes(e.key)) return;
    e.preventDefault();
    if (!e.repeat) { state.press(e.key, e.key === "ArrowLeft" ? "left" : "right", "key"); draw(); }
  };
  pad.onkeyup = e => { if (state.release(e.key)) draw(); };
  pad.onblur = reset;
  pad.oncontextmenu = e => e.preventDefault();
  byId("close").onclick = () => panel.close();
  byId("use").onclick = () => {
    apply(slide, slide ? reach : save.slideRange);
    panel.close();
  };
  window.addEventListener("resize", reset);
  window.addEventListener("blur", reset);
  document.addEventListener("visibilitychange", reset);
  panel.onclose = () => {
    window.removeEventListener("resize", reset);
    window.removeEventListener("blur", reset);
    document.removeEventListener("visibilitychange", reset);
    panel.remove();
  };
  choose();
  panel.showModal();
}
