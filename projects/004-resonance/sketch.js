(() => {
  "use strict";
  const scriptURL = new URL(document.currentScript.src);
  const host = document.getElementById("sketch");
  const canvas = document.getElementById("field");
  const context = canvas.getContext("2d", { alpha: false });
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = matchMedia("(pointer: coarse)");
  const state = () => window.Resonance;
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const field = new ResonanceField(coarse.matches ? 60 : 80);
  const reference = document.createElement("canvas");
  const referenceContext = reference.getContext("2d", { alpha: false });
  const colors = ["#efd1a9", "#d8a16e", "#ffe2b8", "#b98254"];
  let worker = null, fallback = null, fallbackAccumulator = 0;
  let width = 1, height = 1, ratio = 1;
  const plate = { x: 0, y: 0, side: 1 };
  let current = null, previous = null, arrival = 0, frameInterval = 1000 / 30;
  let latestStats = {}, version = 0, lastPayload = "";
  let frame = 0, lastTime = 0, lastPaint = 0, paintCount = 0, referencePaintCount = 0;
  let dirty = true, referenceDirty = true, hidden = document.hidden, disposed = false;
  let dragging = false, pointerStart = null;

  function physicsState() {
    const s = state();
    return { frequency: s.frequency, damping: s.damping, drive: s.drive,
      playing: s.playing && !reducedMotion.matches, reducedMotion: reducedMotion.matches, grainCount: s.grainCount, grainSize: s.grainSize,
      exciter: { x: s.exciter.x, y: s.exciter.y } };
  }
  function recycle(packet) {
    if (worker && packet?.buffer?.byteLength) worker.postMessage({ type: "recycle", buffer: packet.buffer }, [packet.buffer]);
  }
  function accept(data) {
    if (disposed) return;
    const now = performance.now();
    if (arrival) frameInterval = clamp(now - arrival, 16, 100);
    recycle(previous);
    if (current && latestStats.grainSize !== data.stats.grainSize) { recycle(current); previous = null; }
    else previous = current;
    current = { buffer: data.buffer, points: new Float32Array(data.buffer), count: data.count };
    latestStats = data.stats;
    arrival = now;
    if (state().view !== "lines") dirty = true;
  }
  function snapshotFallback(physicsMs = 0) {
    const buffer = new ArrayBuffer(fallback.count * 4 * 4);
    fallback.writePositions(new Float32Array(buffer));
    accept({ buffer, count: fallback.count, stats: { ...field.diagnostics(), ...fallback.diagnostics(field), physicsMs } });
  }
  function startFallback() {
    if (disposed || fallback) return;
    worker?.terminate(); worker = null;
    previous = current = null;
    fallback = new ResonanceSand({ maxCount: 20000, seed: 104729 });
    fallback.setSize(state().grainSize);
    fallback.setCount(state().grainCount);
    snapshotFallback();
    lastTime = 0;
    dirty = true;
  }
  function startPhysics() {
    try {
      const url = new URL(`sand-worker.js${scriptURL.search}`, scriptURL);
      worker = new Worker(url);
      worker.onmessage = ({ data }) => { if (data.type === "frame") accept(data); };
      worker.onerror = (event) => { event.preventDefault(); startFallback(); };
      const settings = physicsState();
      lastPayload = JSON.stringify(settings);
      worker.postMessage({ type: "init", mobile: coarse.matches, state: settings, version: ++version });
    } catch { startFallback(); }
  }
  function syncPhysics() {
    const settings = physicsState();
    const serialized = JSON.stringify(settings);
    if (serialized === lastPayload) return;
    lastPayload = serialized;
    version++;
    if (worker) worker.postMessage({ type: "state", state: settings, version });
    if (fallback) {
      if (settings.grainCount < fallback.count) fallback.setCount(settings.grainCount);
      fallback.setSize(settings.grainSize);
      fallback.setCount(settings.grainCount);
      snapshotFallback();
    }
  }
  function resize() {
    const bounds = host.getBoundingClientRect();
    width = Math.max(1, Math.round(bounds.width));
    height = Math.max(1, Math.round(bounds.height));
    ratio = Math.min(devicePixelRatio || 1, coarse.matches ? 1.5 : 2);
    canvas.width = reference.width = Math.round(width * ratio);
    canvas.height = reference.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    referenceContext.setTransform(ratio, 0, 0, ratio, 0, 0);
    const margin = width < 520 ? 17 : 29;
    plate.side = Math.max(1, Math.min(width, height) - margin * 2);
    plate.x = (width - plate.side) / 2;
    plate.y = (height - plate.side) / 2;
    dirty = referenceDirty = true;
  }
  function contourPath(values, level) {
    const path = new Path2D();
    const size = field.size, cells = field.cells, scale = plate.side / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const index = y * size + x;
        const a = values[index], b = values[index + 1], c = values[index + size + 1], d = values[index + size];
        const aa = a >= level, bb = b >= level, cc = c >= level, dd = d >= level;
        if (aa === bb && aa === cc && aa === dd) continue;
        const points = [];
        const cross = (v1, v2, x1, y1, x2, y2) => {
          const t = clamp((level - v1) / (v2 - v1 || 1e-12), 0, 1);
          points.push([plate.x + (x1 + (x2 - x1) * t) * scale, plate.y + (y1 + (y2 - y1) * t) * scale]);
        };
        if (aa !== bb) cross(a, b, x, y, x + 1, y);
        if (bb !== cc) cross(b, c, x + 1, y, x + 1, y + 1);
        if (cc !== dd) cross(c, d, x + 1, y + 1, x, y + 1);
        if (dd !== aa) cross(d, a, x, y + 1, x, y);
        const segment = (i, j) => { path.moveTo(...points[i]); path.lineTo(...points[j]); };
        if (points.length === 2) segment(0, 1);
        else if (points.length === 4) {
          if (((a + b + c + d) * 0.25 >= level) === aa) { segment(0, 1); segment(2, 3); }
          else { segment(0, 3); segment(1, 2); }
        }
      }
    }
    return path;
  }
  function drawReference() {
    const c = referenceContext;
    c.fillStyle = "#111315"; c.fillRect(0, 0, width, height);
    const glow = c.createRadialGradient(plate.x + plate.side / 2, plate.y + plate.side / 2, 0, plate.x + plate.side / 2, plate.y + plate.side / 2, plate.side * 0.8);
    glow.addColorStop(0, "#201c18"); glow.addColorStop(1, "#111315");
    c.fillStyle = glow; c.fillRect(plate.x, plate.y, plate.side, plate.side);
    c.strokeStyle = "#534339"; c.lineWidth = 1; c.strokeRect(plate.x, plate.y, plate.side, plate.side);
    if (state().view !== "grains") {
      const levels = [0.001, 0.003, 0.007, 0.014, 0.025, 0.04, 0.06, 0.085, 0.115, 0.15, 0.19, 0.24, 0.3];
      for (const level of levels) {
        c.strokeStyle = `rgba(244,161,99,${level < 0.01 ? 0.56 : 0.27})`;
        c.lineWidth = level < 0.01 ? 0.9 : 0.7;
        c.stroke(contourPath(field.energy, level));
      }
    }
    referenceDirty = false;
    referencePaintCount++;
  }
  function paint(now) {
    if (referenceDirty) drawReference();
    context.drawImage(reference, 0, 0, width, height);
    const showGrains = state().view !== "lines" && current;
    if (showGrains) {
      const points = current.points;
      const old = previous?.count === current.count ? previous.points : points;
      const blend = latestStats.moving ? clamp((now - arrival) / frameInterval, 0, 1) : 1;
      context.save();
      context.beginPath(); context.rect(plate.x, plate.y - plate.side * 0.05, plate.side, plate.side * 1.05); context.clip();
      // A grain's bottom lift is visible as separation from its shadow on the plate.
      context.fillStyle = "rgba(0,0,0,0.32)";
      context.beginPath();
      for (let i = 0; i < current.count; i++) {
        const at = i * 4;
        const z = old[at + 2] + (points[at + 2] - old[at + 2]) * blend;
        if (z < 0.0005) continue;
        const x = plate.x + (old[at] + (points[at] - old[at]) * blend) * plate.side;
        const y = plate.y + (old[at + 1] + (points[at + 1] - old[at + 1]) * blend) * plate.side;
        const r = Math.max(0.35, points[at + 3] * plate.side * 1.2);
        context.moveTo(x + r, y); context.ellipse(x, y, r, r * 0.65, 0, 0, Math.PI * 2);
      }
      context.fill();
      for (let color = 0; color < colors.length; color++) {
        context.fillStyle = colors[color];
        context.beginPath();
        for (let i = color; i < current.count; i += 4) {
          const at = i * 4;
          const x = plate.x + (old[at] + (points[at] - old[at]) * blend) * plate.side;
          const z = old[at + 2] + (points[at + 2] - old[at + 2]) * blend;
          const y = plate.y + (old[at + 1] + (points[at + 1] - old[at + 1]) * blend) * plate.side - z * plate.side * 1.6;
          const r = Math.max(0.35, points[at + 3] * plate.side * (1 + Math.min(z * 4, 0.18)));
          context.moveTo(x + r, y); context.arc(x, y, r, 0, Math.PI * 2);
        }
        context.fill();
      }
      context.restore();
    }
    const ex = plate.x + state().exciter.x * plate.side;
    const ey = plate.y + state().exciter.y * plate.side;
    context.strokeStyle = "rgba(160,195,209,0.7)"; context.lineWidth = 1;
    context.beginPath(); context.arc(ex, ey, dragging ? 11 : 8, 0, Math.PI * 2);
    context.moveTo(ex - 14, ey); context.lineTo(ex - 10, ey);
    context.moveTo(ex + 10, ey); context.lineTo(ex + 14, ey);
    context.moveTo(ex, ey - 14); context.lineTo(ex, ey - 10);
    context.moveTo(ex, ey + 10); context.lineTo(ex, ey + 14); context.stroke();
    context.fillStyle = "#b2d2dc"; context.beginPath(); context.arc(ex, ey, 2, 0, Math.PI * 2); context.fill();
    paintCount++;
    dirty = false;
  }
  function tick(now) {
    frame = 0;
    if (hidden || disposed) return;
    const dt = lastTime ? Math.min((now - lastTime) / 1000, 0.05) : 1 / 30;
    lastTime = now;
    // Only parameter changes rebuild the reference field. Playback never gives lines a carrier animation.
    if (field.update(state(), dt)) referenceDirty = dirty = true;
    if (fallback && !reducedMotion.matches) {
      fallbackAccumulator = Math.min(fallbackAccumulator + dt, 0.05);
      const start = performance.now();
      while (fallbackAccumulator >= 1 / 120) { fallback.step(1 / 120, field, state()); fallbackAccumulator -= 1 / 120; }
      snapshotFallback(performance.now() - start);
    }
    const interval = coarse.matches || (current?.count || 0) > 10000 ? 1000 / 30 : 1000 / 60;
    const interpolating = latestStats.moving && state().view !== "lines" && now - arrival < frameInterval;
    if (now - lastPaint >= interval - 1 && (dirty || interpolating)) { paint(now); lastPaint = now; }
    frame = requestAnimationFrame(tick);
  }
  function onChange() {
    syncPhysics();
    if (reducedMotion.matches || field.activity === 0 && !state().playing) field.update(state(), 1 / 30, true);
    referenceDirty = dirty = true;
  }
  function scatter() {
    worker?.postMessage({ type: "scatter" });
    if (fallback) { fallback.scatter(); snapshotFallback(); }
    dirty = true;
  }
  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: clamp((event.clientX - bounds.left - plate.x) / plate.side, 0.03, 0.97), y: clamp((event.clientY - bounds.top - plate.y) / plate.side, 0.03, 0.97) };
  }
  function moveExciter(event) {
    const position = point(event);
    state().setExciter(position.x, position.y);
    dirty = true;
  }
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", event => {
    if (event.button !== 0) return;
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    const p = point(event);
    dragging = event.pointerType !== "touch" || Math.hypot(p.x - state().exciter.x, p.y - state().exciter.y) * plate.side < 30;
    if (dragging) { canvas.setPointerCapture(event.pointerId); if (event.pointerType !== "touch") moveExciter(event); }
    dirty = true;
  });
  canvas.addEventListener("pointermove", event => {
    if (pointerStart?.id !== event.pointerId) return;
    pointerStart.moved ||= Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7;
    if (dragging) moveExciter(event);
  });
  canvas.addEventListener("pointerup", event => {
    if (pointerStart?.id !== event.pointerId) return;
    if (!pointerStart.moved) moveExciter(event);
    pointerStart = null; dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    dirty = true;
  });
  canvas.addEventListener("pointercancel", () => { pointerStart = null; dragging = false; dirty = true; });
  canvas.addEventListener("keydown", event => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const directions = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const d = directions[event.key];
    if (d) { event.preventDefault(); state().setExciter(state().exciter.x + d[0], state().exciter.y + d[1]); }
  });
  function visibility() {
    hidden = document.hidden;
    worker?.postMessage({ type: "visibility", visible: !hidden });
    if (hidden) { cancelAnimationFrame(frame); frame = 0; }
    else if (!frame && !disposed) { lastTime = 0; fallbackAccumulator = 0; dirty = true; frame = requestAnimationFrame(tick); }
  }
  window.addEventListener("resonance-change", onChange);
  window.addEventListener("resonance-scatter", scatter);
  reducedMotion.addEventListener("change", onChange);
  document.addEventListener("visibilitychange", visibility);
  new ResizeObserver(resize).observe(host);
  window.addEventListener("pagehide", () => { disposed = true; cancelAnimationFrame(frame); worker?.terminate(); worker = null; fallback = null; previous = current = null; latestStats = {}; });
  window.addEventListener("pageshow", () => {
    if (!disposed) return;
    disposed = false; hidden = document.hidden; lastPayload = "";
    startPhysics(); dirty = true; lastTime = 0; frame = requestAnimationFrame(tick);
  });
  window.ResonanceVisual = {
    field,
    diagnostics: () => ({ ...field.diagnostics(), ...latestStats, worker: Boolean(worker), grainCount: current?.count || 0,
      paintCount, referencePaintCount, width, height, plate: { ...plate }, reducedMotion: reducedMotion.matches,
      grains: Array.from({ length: Math.min(8, current?.count || 0) }, (_, i) => ({ x: current.points[i * 4], y: current.points[i * 4 + 1], z: current.points[i * 4 + 2], radius: current.points[i * 4 + 3] })) })
  };
  resize(); field.update(state(), 1 / 30, true); startPhysics();
  frame = requestAnimationFrame(tick);
})();
