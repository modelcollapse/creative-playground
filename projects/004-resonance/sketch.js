(() => {
  "use strict";
  const host = document.getElementById("sketch");
  const canvas = document.getElementById("field");
  const context = canvas?.getContext("2d", { alpha: false });
  if (!host || !context || !window.ResonanceField) {
    const error = document.getElementById("visual-error");
    if (error) error.hidden = false;
    return;
  }
  const state = () => window.Resonance;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const coarse = matchMedia("(pointer: coarse)");
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const field = new window.ResonanceField(coarse.matches ? 60 : 80);
  const sample = {};
  let width = 1, height = 1, plate = { x: 0, y: 0, side: 1 };
  let grains = [];
  let phase = 0.65, lastTime = 0, frame = 0, previousPaint = 0;
  let dirty = true, initialized = false, hidden = document.hidden;
  let seed = 104729;
  let dragging = false, pointerStart = null;
  let paintCount = 0;
  let parameterKey = "";
  const displacement = new Float32Array(field.real.length);
  const grainColors = ["#f1c8a0", "#d99766", "#ffd9b1", "#bc794f"];
  const random = () => { seed = (Math.imul(seed, 1664525) + 1013904223) | 0; return (seed >>> 0) / 4294967296; };

  function requestedGrainCount() {
    const value = Number(state().grainCount);
    const fallback = coarse.matches || width < 520 ? 5000 : 12000;
    return clamp(Math.round((Number.isFinite(value) ? value : fallback) / 500) * 500, 0, 20000);
  }
  function newGrain(index) {
    return { x: 0.012 + random() * 0.976, y: 0.012 + random() * 0.976, vx: 0, vy: 0,
      phase: random() * Math.PI * 2, speed: 7 + random() * 8, color: index % 4, size: 0.55 + random() * 0.6 };
  }
  function createGrains() {
    grains = Array.from({ length: requestedGrainCount() }, (_, index) => newGrain(index));
  }
  function syncGrainCount() {
    const count = requestedGrainCount();
    if (count < grains.length) grains.length = count;
    while (grains.length < count) grains.push(newGrain(grains.length));
  }

  function resize() {
    const bounds = host.getBoundingClientRect();
    width = Math.max(1, Math.round(bounds.width));
    height = Math.max(1, Math.round(bounds.height));
    const ratio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    const margin = width < 520 ? 17 : 29;
    plate.side = Math.max(1, Math.min(width, height) - margin * 2);
    plate.x = (width - plate.side) / 2;
    plate.y = (height - plate.side) / 2;
    if (!grains.length) createGrains();
    dirty = true;
  }

  function moveGrains(dt, activity) {
    const damping = clamp(Number(state().damping) || 0, 0, 1);
    const drag = Math.exp(-dt * (4 + damping * 8));
    // An illustrative grain transport rule: energy-gradient drift plus local
    // agitation. It reveals low-motion regions, rather than solving collisions
    // or claiming a calibrated granular-material simulation.
    for (const grain of grains) {
      field.sample(grain.x, grain.y, sample);
      const gradient = Math.hypot(sample.gradientX, sample.gradientY);
      const forceScale = activity * 2.6 / (0.45 + gradient);
      const agitation = (0.045 + Math.sqrt(sample.energy) * 0.12) * activity;
      const clock = phase * grain.speed + grain.phase;
      grain.vx = (grain.vx - sample.gradientX * forceScale * dt + Math.cos(clock) * agitation * dt) * drag;
      grain.vy = (grain.vy - sample.gradientY * forceScale * dt + Math.sin(clock * 1.17) * agitation * dt) * drag;
      const speed = Math.hypot(grain.vx, grain.vy);
      if (speed > 0.3) { grain.vx *= 0.3 / speed; grain.vy *= 0.3 / speed; }
      grain.x += grain.vx * dt;
      grain.y += grain.vy * dt;
      // Reflect overshoot rather than clamping grains onto an identical rim.
      if (grain.x < 0.009) { grain.x = 0.018 - grain.x; grain.vx = Math.abs(grain.vx) * 0.25; }
      else if (grain.x > 0.991) { grain.x = 1.982 - grain.x; grain.vx = -Math.abs(grain.vx) * 0.25; }
      if (grain.y < 0.009) { grain.y = 0.018 - grain.y; grain.vy = Math.abs(grain.vy) * 0.25; }
      else if (grain.y > 0.991) { grain.y = 1.982 - grain.y; grain.vy = -Math.abs(grain.vy) * 0.25; }
    }
  }

  function preview() {
    // Silent parameter edits update the field only. Grains retain their positions;
    // pattern formation happens under excitation rather than a hidden warm-up.
    field.update(state(), 0.033, true);
    dirty = true;
  }

  function contours(values, level, color, lineWidth) {
    const size = field.size;
    const cells = field.cells;
    const scale = plate.side / cells;
    context.beginPath();
    const crossing = (v1, v2, x1, y1, x2, y2) => {
      const t = clamp((level - v1) / (v2 - v1 || 1e-12), 0, 1);
      return [plate.x + (x1 + (x2 - x1) * t) * scale, plate.y + (y1 + (y2 - y1) * t) * scale];
    };
    const segment = (a, b) => { context.moveTo(a[0], a[1]); context.lineTo(b[0], b[1]); };
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        const index = y * size + x;
        const a = values[index], b = values[index + 1], c = values[index + size + 1], d = values[index + size];
        const aboveA = a >= level, aboveB = b >= level, aboveC = c >= level, aboveD = d >= level;
        if (aboveA === aboveB && aboveA === aboveC && aboveA === aboveD) continue;
        const edges = [];
        if (aboveA !== aboveB) edges.push(crossing(a, b, x, y, x + 1, y));
        if (aboveB !== aboveC) edges.push(crossing(b, c, x + 1, y, x + 1, y + 1));
        if (aboveC !== aboveD) edges.push(crossing(c, d, x + 1, y + 1, x, y + 1));
        if (aboveD !== aboveA) edges.push(crossing(d, a, x, y + 1, x, y));
        if (edges.length === 2) segment(edges[0], edges[1]);
        else if (edges.length === 4) {
          if (((a + b + c + d) * 0.25 >= level) === aboveA) { segment(edges[0], edges[1]); segment(edges[2], edges[3]); }
          else { segment(edges[0], edges[3]); segment(edges[1], edges[2]); }
        }
      }
    }
    context.strokeStyle = color;
    context.lineWidth = lineWidth;
    context.stroke();
  }

  function paint() {
    context.fillStyle = "#111315";
    context.fillRect(0, 0, width, height);
    const centerX = plate.x + plate.side * 0.5;
    const centerY = plate.y + plate.side * 0.5;
    const glow = context.createRadialGradient(centerX, centerY, 0, centerX, centerY, plate.side * 0.8);
    glow.addColorStop(0, "#201b18");
    glow.addColorStop(1, "#111315");
    context.fillStyle = glow;
    context.fillRect(plate.x, plate.y, plate.side, plate.side);
    context.strokeStyle = "#534339";
    context.lineWidth = 1;
    context.strokeRect(plate.x, plate.y, plate.side, plate.side);
    context.save();
    context.beginPath();
    context.rect(plate.x, plate.y, plate.side, plate.side);
    context.clip();
    const current = state();
    const active = field.activity;
    if (current.view !== "grains") {
      // These stable energy contours are shared with the grain transport field.
      for (const [level, alpha] of [[0.003, 0.65], [0.009, 0.5], [0.022, 0.35], [0.045, 0.26], [0.085, 0.2], [0.15, 0.16]]) {
        contours(field.energy, level, `rgba(255,177,112,${alpha})`, level < 0.01 ? 1 : 0.8);
      }
      const cos = Math.cos(phase), sin = Math.sin(phase);
      for (let index = 0; index < displacement.length; index++) displacement[index] = (field.real[index] * cos - field.imaginary[index] * sin);
      const levels = [-0.72, -0.62, -0.52, -0.43, -0.35, -0.27, -0.2, -0.13, -0.065, 0, 0.065, 0.13, 0.2, 0.27, 0.35, 0.43, 0.52, 0.62, 0.72];
      for (const level of levels) {
        const alpha = level === 0 ? 0.8 : 0.27 + active * 0.45;
        contours(displacement, level, `rgba(246,148,91,${alpha})`, level === 0 ? 1.3 : 0.85);
      }
    }
    if (current.view !== "lines") {
      for (let color = 0; color < grainColors.length; color++) {
        context.fillStyle = grainColors[color];
        context.globalAlpha = color === 3 ? 0.7 : 0.95;
        context.beginPath();
        for (const grain of grains) {
          if (grain.color !== color) continue;
          const x = plate.x + grain.x * plate.side;
          const y = plate.y + grain.y * plate.side;
          const radius = grain.size * (coarse.matches ? 0.85 : 1);
          context.moveTo(x + radius, y);
          context.arc(x, y, radius, 0, Math.PI * 2);
        }
        context.fill();
      }
      context.globalAlpha = 1;
    }
    context.restore();
    const ex = plate.x + current.exciter.x * plate.side;
    const ey = plate.y + current.exciter.y * plate.side;
    context.strokeStyle = "rgba(160,195,209,0.7)";
    context.lineWidth = 1;
    context.beginPath();
    context.arc(ex, ey, dragging ? 11 : 8, 0, Math.PI * 2);
    context.moveTo(ex - 14, ey); context.lineTo(ex - 10, ey);
    context.moveTo(ex + 10, ey); context.lineTo(ex + 14, ey);
    context.moveTo(ex, ey - 14); context.lineTo(ex, ey - 10);
    context.moveTo(ex, ey + 10); context.lineTo(ex, ey + 14);
    context.stroke();
    context.fillStyle = "#b2d2dc";
    context.beginPath(); context.arc(ex, ey, 2, 0, Math.PI * 2); context.fill();
    paintCount++;
    dirty = false;
  }

  function tick(now) {
    frame = 0;
    if (hidden) return;
    lastTime = now;
    if (now - previousPaint >= 1000 / 30 - 1) {
      const dt = previousPaint ? Math.min((now - previousPaint) / 1000, 0.05) : 1 / 30;
      previousPaint = now;
      const current = state();
      if (!current.frozen && !reducedMotion.matches) {
        const rebuilt = field.update(current, dt);
        const moving = field.activity > 0.0001 || current.playing && current.drive > 0;
        if (moving) {
          // The physical forcing remains at audio frequency; the common visible
          // carrier is deliberately slowed so the displacement can be read.
          phase = (phase + dt * 2.4 * (0.7 + current.frequency / 1400)) % (Math.PI * 2);
          moveGrains(dt, field.activity);
          dirty = true;
        }
        if (rebuilt) dirty = true;
      }
      if (dirty) paint();
    }
    frame = requestAnimationFrame(tick);
  }

  function onChange() {
    syncGrainCount();
    const current = state();
    const key = [current.frequency, current.damping, current.exciter.x, current.exciter.y].join("/");
    if (!initialized || reducedMotion.matches || !current.playing && field.activity === 0 && key !== parameterKey) {
      preview();
      initialized = true;
    }
    parameterKey = key;
    dirty = true;
  }
  function scatter() {
    createGrains();
    dirty = true;
  }
  function point(event) {
    const bounds = canvas.getBoundingClientRect();
    return { x: clamp((event.clientX - bounds.left - plate.x) / plate.side, 0.03, 0.97), y: clamp((event.clientY - bounds.top - plate.y) / plate.side, 0.03, 0.97) };
  }
  function moveExciter(event) {
    const position = point(event);
    state().setExciter?.(position.x, position.y);
    dirty = true;
  }
  canvas.style.touchAction = "pan-y";
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button !== 0) return;
    pointerStart = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
    const position = point(event);
    const distance = Math.hypot(position.x - state().exciter.x, position.y - state().exciter.y) * plate.side;
    dragging = event.pointerType !== "touch" || distance < 30;
    if (dragging) {
      canvas.setPointerCapture(event.pointerId);
      if (event.pointerType !== "touch") moveExciter(event);
    }
    dirty = true;
  });
  canvas.addEventListener("pointermove", (event) => {
    if (!pointerStart || pointerStart.id !== event.pointerId) return;
    pointerStart.moved ||= Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) > 7;
    if (dragging) moveExciter(event);
  });
  canvas.addEventListener("pointerup", (event) => {
    if (pointerStart?.id !== event.pointerId) return;
    if (!pointerStart.moved) moveExciter(event);
    pointerStart = null;
    dragging = false;
    if (canvas.hasPointerCapture(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
    dirty = true;
  });
  canvas.addEventListener("pointercancel", () => { pointerStart = null; dragging = false; dirty = true; });
  canvas.addEventListener("keydown", (event) => {
    const step = event.shiftKey ? 0.05 : 0.01;
    const directions = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const direction = directions[event.key];
    if (!direction) return;
    event.preventDefault();
    state().setExciter?.(state().exciter.x + direction[0], state().exciter.y + direction[1]);
    dirty = true;
  });
  window.addEventListener("resonance-change", onChange);
  window.addEventListener("resonance-scatter", scatter);
  reducedMotion.addEventListener("change", onChange);
  document.addEventListener("visibilitychange", () => {
    hidden = document.hidden;
    if (hidden && frame) { cancelAnimationFrame(frame); frame = 0; }
    if (!hidden && !frame) { lastTime = 0; previousPaint = 0; dirty = true; frame = requestAnimationFrame(tick); }
  });
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  window.addEventListener("pagehide", () => { hidden = true; if (frame) cancelAnimationFrame(frame); frame = 0; });
  window.addEventListener("pageshow", () => {
    hidden = document.hidden;
    if (!hidden && !frame) { lastTime = 0; previousPaint = 0; dirty = true; frame = requestAnimationFrame(tick); }
  });
  function grainDiagnostics() {
    let energy = 0, speed = 0, edgeCount = 0;
    for (const grain of grains) {
      field.sample(grain.x, grain.y, sample);
      energy += sample.energy;
      speed += Math.hypot(grain.vx, grain.vy);
      if (grain.x < 0.03 || grain.x > 0.97 || grain.y < 0.03 || grain.y > 0.97) edgeCount++;
    }
    return { meanGrainEnergy: grains.length ? energy / grains.length : 0,
      meanGrainSpeed: grains.length ? speed / grains.length : 0,
      edgeFraction: grains.length ? edgeCount / grains.length : 0 };
  }
  window.ResonanceVisual = {
    field,
    diagnostics: () => ({ ...field.diagnostics(), ...grainDiagnostics(), grainCount: grains.length, paintCount, phase, width, height, plate: { ...plate }, reducedMotion: reducedMotion.matches, grains: grains.slice(0, 8).map(({ x, y }) => ({ x, y })) })
  };
  resize();
  onChange();
  frame = requestAnimationFrame(tick);
})();
