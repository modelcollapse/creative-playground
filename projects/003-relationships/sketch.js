(() => {
  "use strict";

  const host = document.getElementById("sketch");
  if (!host || typeof window.p5 !== "function") {
    const error = document.getElementById("visual-error");
    if (error) error.hidden = false;
    return;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const defaults = { view: "ratios", frequencyA: 220, frequencyB: 330, numerator: 3, denominator: 2, phase: 90, level: 0.05, playing: false, frozen: false };
  let model = null;
  let settingsKey = "";
  let lastPacket = null;
  let dirty = true;
  let travel = 0;
  let instance;

  const state = () => window.Relationships || defaults;
  const keyFor = (s) => [s.view, s.frequencyA, s.frequencyB, s.numerator, s.denominator, s.phase, s.detune].join("/");
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  // Cubic interpolation keeps a high-pitched sampled circle smooth at any display size.
  function sampleAt(values, position) {
    const i = Math.floor(position);
    const t = position - i;
    const at = (offset) => values[clamp(i + offset, 0, values.length - 1)];
    const a = at(-1), b = at(0), c = at(1), d = at(2);
    return 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t);
  }

  function wraps(reference) {
    const found = [];
    if (!reference) return found;
    for (let i = 1; i < reference.length; i++) {
      const before = reference[i - 1], after = reference[i];
      if (before > 0.75 && after < 0.25) found.push(i - 1 + (1 - before) / (1 - before + after));
    }
    return found;
  }

  function preview(s) {
    const count = s.view === "beats" ? 900 : 1200;
    const x = new Float32Array(count), y = new Float32Array(count);
    const phase = Number(s.phase || 0) * Math.PI / 180;
    const seconds = 6 / Math.max(1, s.frequencyA);
    for (let i = 0; i < count; i++) {
      const fraction = i / (count - 1);
      if (s.view === "beats") {
        x[i] = Math.cos(2 * Math.PI * s.frequencyA * seconds * fraction);
        y[i] = Math.cos(2 * Math.PI * s.frequencyB * seconds * fraction + phase);
      } else {
        x[i] = Math.cos(2 * Math.PI * s.denominator * fraction);
        y[i] = Math.cos(2 * Math.PI * s.numerator * fraction + phase);
      }
    }
    return { view: s.view, x, y, actual: false };
  }

  function fromAudio(packet, s) {
    if (!packet?.x?.length || !packet?.y?.length || !packet.sampleRate) return null;
    const length = Math.min(packet.x.length, packet.y.length);
    const crossings = wraps(packet.reference);
    let first, last;
    if (s.view === "ratios") {
      if (crossings.length < 2) return null;
      first = crossings[crossings.length - 2];
      last = crossings[crossings.length - 1];
    } else {
      const span = Math.min(length - 4, packet.sampleRate * 6 / Math.max(1, s.frequencyA));
      first = length - span - 2;
      // Pin A to a phase wrap while B's relative phase can drift visibly.
      for (let i = crossings.length - 1; i >= 0; i--) {
        if (crossings[i] + span < length - 1) { first = crossings[i]; break; }
      }
      last = first + span;
    }
    const count = s.view === "beats" ? 900 : 1200;
    const x = new Float32Array(count), y = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const position = first + (last - first) * i / (count - 1);
      x[i] = sampleAt(packet.x, position);
      y[i] = sampleAt(packet.y, position);
    }
    return { view: s.view, x, y, actual: true };
  }

  function curve(p, points, project, colour, weight) {
    p.noFill();
    p.stroke(...colour);
    p.strokeWeight(weight);
    p.beginShape();
    for (let i = 0; i < points.x.length; i++) {
      const point = project(i);
      p.vertex(point[0], point[1]);
    }
    p.endShape();
  }

  function drawRatios(p, shape, moving) {
    const radius = Math.min(p.width * 0.34, p.height * 0.37, 235);
    const cx = p.width / 2, cy = p.height / 2;
    p.stroke(130, 150, 170, 24);
    p.strokeWeight(1);
    p.line(cx - radius * 1.12, cy, cx + radius * 1.12, cy);
    p.line(cx, cy - radius * 1.12, cx, cy + radius * 1.12);
    const project = (i) => [cx + shape.x[i] * radius, cy - shape.y[i] * radius];
    curve(p, shape, project, [252, 99, 58, 16], 9);
    curve(p, shape, project, [252, 99, 58, 48], 4);
    curve(p, shape, project, [252, 126, 88, 235], 1.7);
    if (moving) {
      const i = Math.floor(travel * (shape.x.length - 1));
      const [x, y] = project(i);
      p.noStroke();
      p.fill(255, 208, 180);
      p.circle(x, y, 5);
    }
  }

  function drawBeats(p, shape) {
    const left = Math.max(22, p.width * 0.075);
    const width = p.width - left * 2;
    const amplitude = Math.min(65, p.height * 0.14);
    const upper = p.height * 0.30, lower = p.height * 0.73;
    p.stroke(130, 150, 170, 24);
    p.strokeWeight(1);
    p.line(left, upper, left + width, upper);
    p.line(left, lower, left + width, lower);
    p.noStroke();
    p.textSize(14);
    p.fill(252, 126, 88);
    p.text("A", left, 22);
    p.fill(130, 184, 244);
    p.text("B", left + 27, 22);
    p.fill(246, 224, 202);
    p.text("A + B", left, lower - amplitude - 14);
    const horizontal = (i) => left + width * i / (shape.x.length - 1);
    curve(p, shape, (i) => [horizontal(i), upper - shape.x[i] * amplitude], [252, 126, 88, 190], 1.5);
    curve(p, shape, (i) => [horizontal(i), upper - shape.y[i] * amplitude], [130, 184, 244, 190], 1.5);
    p.noStroke();
    p.fill(252, 126, 88, 24);
    p.beginShape();
    p.vertex(left, lower);
    for (let i = 0; i < shape.x.length; i++) p.vertex(horizontal(i), lower - (shape.x[i] + shape.y[i]) * 0.5 * amplitude);
    p.vertex(left + width, lower);
    p.endShape(p.CLOSE);
    curve(p, shape, (i) => [horizontal(i), lower - (shape.x[i] + shape.y[i]) * 0.5 * amplitude], [246, 224, 202, 230], 1.8);
  }

  instance = new window.p5((p) => {
    p.setup = () => {
      p.createCanvas(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight));
      p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
      p.frameRate(30);
      p.describe("In Ratios, two synchronized RNBO sine signals trace a geometric curve. In Beats, orange and blue waves combine into the pale lower wave. Freeze holds the drawing while the sound continues.");
    };
    p.draw = () => {
      const s = state();
      if (!s.frozen) {
        const key = keyFor(s);
        if (!model || key !== settingsKey) {
          model = preview(s);
          settingsKey = key;
          lastPacket = null;
          dirty = true;
        }
        if (s.playing && s.packet && s.packet !== lastPacket) {
          const followPacket = s.view === "beats" && !reducedMotion.matches;
          if (!model.actual || followPacket) {
            const captured = fromAudio(s.packet, s);
            if (captured) { model = captured; dirty = true; }
          }
          lastPacket = s.packet;
        }
      }
      if (!model) { model = preview(s); dirty = true; }
      const moving = s.playing && !s.frozen && !reducedMotion.matches && model.view === "ratios";
      if (moving) {
        travel = (travel + Math.min(p.deltaTime || 33, 100) / 1000 * 0.12) % 1;
        dirty = true;
      }
      if (!dirty) return;
      p.background(17, 19, 21);
      if (model.view === "beats") drawBeats(p, model);
      else drawRatios(p, model, moving);
      dirty = false;
    };
  }, host);

  function onChange() { if (!state().frozen) dirty = true; }
  function onPreference() { dirty = true; }
  function onVisibility() {
    if (document.hidden) instance.noLoop();
    else { dirty = true; instance.loop(); }
  }
  window.addEventListener("relationships-change", onChange);
  window.addEventListener("relationships-audio", onChange);
  document.addEventListener("visibilitychange", onVisibility);
  reducedMotion.addEventListener("change", onPreference);
  const observer = new ResizeObserver(() => {
    dirty = true;
    if (instance.canvas) instance.resizeCanvas(Math.max(1, host.clientWidth), Math.max(1, host.clientHeight), true);
  });
  observer.observe(host);
  window.addEventListener("pagehide", (event) => {
    instance.noLoop();
    if (!event.persisted) {
      observer.disconnect();
      window.removeEventListener("relationships-change", onChange);
      window.removeEventListener("relationships-audio", onChange);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onPreference);
      instance.remove();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) { dirty = true; instance.loop(); }
  });
})();
