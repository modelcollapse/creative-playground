"use strict";
const versionQuery = new URL(self.location.href).search;
importScripts(`field.js${versionQuery}`, `sand.js${versionQuery}`);
let field = null, sand = null, state = null;
let visible = true, timer = null, lastTime = 0, accumulator = 0;
let stateVersion = 0, sequence = 0;
let pendingSnapshot = false, latestPhysicsMs = 0, latestSteps = 0;
const STEP = 1 / 120;
const FRAME = 1000 / 30;
const buffers = [];

function wake() {
  if (visible && state && timer === null) { lastTime = 0; timer = setTimeout(tick, 0); }
}
function sendFrame(physicsMs, steps) {
  latestPhysicsMs = physicsMs; latestSteps = steps;
  if (!buffers.length) { pendingSnapshot = true; return; }
  pendingSnapshot = false;
  const packetStart = performance.now();
  const buffer = buffers.pop();
  sand.writePositions(new Float32Array(buffer));
  const stats = { ...field.diagnostics(), ...sand.diagnostics(field), physicsMs, steps, sequence: ++sequence };
  stats.frameWorkMs = physicsMs + performance.now() - packetStart;
  self.postMessage({ type: "frame", buffer, count: sand.count, stats, version: stateVersion }, [buffer]);
}
function tick() {
  timer = null;
  if (!visible || !state || state.reducedMotion) return;
  const start = performance.now();
  const dt = lastTime ? Math.min(0.05, (start - lastTime) / 1000) : 1 / 30;
  lastTime = start;
  field.update(state, dt);
  accumulator = Math.min(accumulator + dt, STEP * 6);
  let steps = 0;
  while (accumulator >= STEP && steps < 6) {
    sand.step(STEP, field, state);
    accumulator -= STEP;
    steps++;
  }
  const physicsMs = performance.now() - start;
  sendFrame(physicsMs, steps);
  if (state.playing && state.drive > 0 || field.activity > 0.0001 || sand.moving) {
    timer = setTimeout(tick, Math.max(1, FRAME - (performance.now() - start)));
  } else {
    accumulator = 0;
    lastTime = 0;
  }
}
self.onmessage = ({ data }) => {
  if (data.type === "init") {
    state = data.state;
    stateVersion = data.version;
    field = new ResonanceField(data.mobile ? 60 : 80);
    field.update(state, 1 / 30, true);
    sand = new ResonanceSand({ maxCount: 20000, seed: 104729 });
    sand.setSize(state.grainSize || 1);
    sand.setCount(state.grainCount);
    for (let index = 0; index < 3; index++) buffers.push(new ArrayBuffer(20000 * 4 * 4));
    sendFrame(0, 0);
    if (!state.reducedMotion) wake();
  } else if (data.type === "state" && sand) {
    state = data.state;
    stateVersion = data.version;
    if (state.grainCount < sand.count) sand.setCount(state.grainCount);
    sand.setSize(state.grainSize || 1);
    if (state.grainCount !== sand.count) sand.setCount(state.grainCount);
    if (!sand.moving && field.activity === 0 && !state.playing) field.update(state, 1 / 30, true);
    if (state.reducedMotion) {
      clearTimeout(timer); timer = null; lastTime = 0; accumulator = 0;
      field.activity = 0; field.update(state, 1 / 30, true); sendFrame(0, 0);
    } else wake();
  } else if (data.type === "scatter" && sand) {
    sand.scatter();
    if (state.reducedMotion) sendFrame(0, 0); else wake();
  } else if (data.type === "recycle") {
    buffers.push(data.buffer);
    if (pendingSnapshot && visible) sendFrame(latestPhysicsMs, latestSteps);
  } else if (data.type === "visibility") {
    visible = data.visible;
    if (!visible) { clearTimeout(timer); timer = null; lastTime = 0; accumulator = 0; }
    else wake();
  }
};
