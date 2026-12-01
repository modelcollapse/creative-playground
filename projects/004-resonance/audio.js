(() => {
  "use strict";
  const MIN_FREQUENCY = 22, MAX_FREQUENCY = 1408;
  const LOG_MIN = Math.log(MIN_FREQUENCY), LOG_SPAN = Math.log(MAX_FREQUENCY / MIN_FREQUENCY);
  const ui = Object.fromEntries([
    "start", "stop", "sweep", "reset", "status", "error", "view", "frequency", "drive", "damping", "gain", "grains", "grain-size", "grain-size-value", "grain-limit",
    "frequency-value", "frequency-hz", "snap", "drive-value", "damping-value", "gain-value", "grains-value", "exciter-position"
  ].map(id => [id, document.getElementById(id)]));
  const state = window.Resonance = {
    frequency: 220, snapToResonance: false, minFrequency: MIN_FREQUENCY, maxFrequency: MAX_FREQUENCY,
    get resonances() { return window.ResonanceField?.resonances || []; },
    drive: 0.5, damping: 0.35, level: 0.035, grainSize: 1,
    grainCount: matchMedia("(pointer: coarse)").matches || innerWidth < 520 ? 5000 : 12000,
    exciter: { x: 0.37, y: 0.43 }, view: "grains", playing: false,
    frozen: false, sweeping: false, audio: null
  };
  let prepared = null;
  let session = null;
  let active = true;
  let controller = null;
  let loadGeneration = 0;
  let sweepFrame = 0;
  let sweepTime = 0;
  let sweepDirection = 1;
  let sweepPosition = Math.log(state.frequency);
  let runtimePromise = null;
  const changed = () => window.dispatchEvent(new Event("resonance-change"));

  function status(text, error = "") {
    ui.status.textContent = text;
    ui.error.textContent = error;
    ui.error.hidden = !error;
  }
  function grainLimit() {
    return Math.floor(Math.min(20000, 20000 / (state.grainSize * state.grainSize)) / 500) * 500;
  }
  function nearestResonance(frequency) {
    const modes = state.resonances;
    if (!modes.length) return frequency;
    const position = Math.log(frequency);
    return modes.reduce((best, mode) => Math.abs(Math.log(mode) - position) < Math.abs(Math.log(best) - position) ? mode : best, modes[0]);
  }
  function frequencyAt(position) {
    return MIN_FREQUENCY * Math.exp(Math.max(0, Math.min(1, position)) * LOG_SPAN);
  }
  function normalizeFrequency(value) {
    const frequency = Math.max(MIN_FREQUENCY, Math.min(MAX_FREQUENCY, Number(value)));
    return state.snapToResonance ? nearestResonance(frequency) : Math.round(frequency * 10) / 10;
  }
  function setFrequency(value, fine = false) {
    if (!Number.isFinite(Number(value))) return;
    sweepOff();
    if (fine) state.snapToResonance = false;
    state.frequency = normalizeFrequency(value);
    apply(); sync(); changed();
  }
  function sync() {
    ui.start.disabled = !active || !prepared || Boolean(session);
    ui.stop.disabled = !active || !session;
    ui.sweep.disabled = !active || !state.playing;
    ui.sweep.setAttribute("aria-pressed", String(state.sweeping));
    ui.sweep.textContent = "Sweep";
    ui.sweep.setAttribute("aria-label", state.sweeping ? "Pause frequency sweep" : "Start frequency sweep");
    ui.frequency.value = (Math.log(state.frequency) - LOG_MIN) / LOG_SPAN;
    ui.frequency.setAttribute("aria-valuetext", `${state.frequency.toFixed(1)} hertz`);
    ui.frequency.setAttribute("aria-valuenow", String(state.frequency));
    ui["frequency-value"].textContent = `${state.frequency.toFixed(1)} Hz`;
    if (document.activeElement !== ui["frequency-hz"]) ui["frequency-hz"].value = state.frequency.toFixed(1);
    ui.snap.disabled = !active || state.resonances.length === 0;
    ui.snap.setAttribute("aria-pressed", String(state.snapToResonance));
    ui["drive-value"].textContent = `${Math.round(state.drive * 100)}%`;
    ui["damping-value"].textContent = `${Math.round(state.damping * 100)}%`;
    ui["gain-value"].textContent = `${Math.round(state.level / 0.12 * 100)}%`;
    ui.grains.max = grainLimit();
    ui.grains.value = state.grainCount;
    ui["grains-value"].textContent = state.grainCount.toLocaleString("en-US");
    ui["grain-size"].value = state.grainSize;
    ui["grain-size-value"].textContent = `${state.grainSize.toFixed(1)}×`;
    ui["grain-limit"].hidden = grainLimit() === 20000;
    ui["grain-limit"].textContent = `Max ${grainLimit().toLocaleString("en-US")} at this size`;
  }
  state.setExciter = (x, y) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    state.exciter.x = Math.max(0.03, Math.min(0.97, x));
    state.exciter.y = Math.max(0.03, Math.min(0.97, y));
    if (ui["exciter-position"]) ui["exciter-position"].textContent = `Exciter ${Math.round(state.exciter.x * 100)}%, ${Math.round(state.exciter.y * 100)}%`;
    changed();
  };

  function sweepOff() {
    state.sweeping = false;
    cancelAnimationFrame(sweepFrame);
    sweepFrame = 0;
    sweepTime = 0;
  }
  function close(entry) {
    if (!entry || entry.closing) return;
    entry.closing = true;
    try { entry.output.gain.cancelScheduledValues(entry.context.currentTime); entry.output.gain.value = 0; } catch {}
    for (const node of [entry.device?.node, entry.output, entry.analyser]) {
      try { node?.disconnect(); } catch {}
    }
    if (entry.context.state !== "closed") entry.context.close().catch(() => {});
  }
  function stop(announce = true) {
    const previous = session;
    session = null;
    state.playing = false;
    state.audio = null;
    sweepOff();
    close(previous);
    if (announce && prepared) status("Stopped");
    sync();
    changed();
  }
  function current(entry) {
    if (entry === session && active && !document.hidden) return true;
    if (entry === session) stop();
    else close(entry);
    return false;
  }
  function apply() {
    const entry = session;
    if (!entry?.device || entry.closing) return;
    try {
      entry.frequency.value = state.frequency;
      // Keep the real RNBO oscillator at a fixed gain; smooth level/drive in Web Audio.
      const time = entry.context.currentTime;
      entry.output.gain.cancelScheduledValues(time);
      entry.output.gain.setTargetAtTime(state.level * state.drive / 0.12, time, 0.018);
    } catch (error) {
      stop(false);
      status("Sound stopped", error.message || "Click Start to try again.");
    }
  }
  function sweep(now) {
    if (!state.sweeping || !state.playing || !active) return;
    // A logarithmic sweep spends equal time in each octave and updates the actual tone.
    const dt = sweepTime ? Math.min(0.1, (now - sweepTime) / 1000) : 0;
    sweepTime = now;
    let value = sweepPosition + dt * 0.085 * sweepDirection;
    if (value >= Math.log(MAX_FREQUENCY)) { value = Math.log(MAX_FREQUENCY); sweepDirection = -1; }
    if (value <= LOG_MIN) { value = LOG_MIN; sweepDirection = 1; }
    const nextFrequency = normalizeFrequency(Math.exp(value));
    sweepPosition = value;
    if (nextFrequency !== state.frequency) {
      state.frequency = nextFrequency;
      apply(); sync(); changed();
    }
    sweepFrame = requestAnimationFrame(sweep);
  }

  async function start() {
    if (!prepared || session || !active || document.hidden) return;
    if (!window.isSecureContext) { status("Use localhost or HTTPS", "Open the site through Start.command or its online address."); return; }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) { status("Audio unavailable", "Open this project in a browser with Web Audio support."); return; }
    let entry;
    try {
      const context = new AudioContextClass();
      const output = context.createGain();
      output.gain.value = 0;
      const analyser = context.createAnalyser();
      analyser.fftSize = 4096;
      output.connect(analyser);
      analyser.connect(context.destination);
      entry = { context, output, analyser, device: null, frequency: null, closing: false };
      session = entry;
      const resumed = context.resume();
      status("Starting…"); sync();
      await resumed;
      if (!current(entry)) return;
      if (!context.audioWorklet) throw new Error("This browser needs AudioWorklet support to run RNBO.");
      entry.device = await prepared.api.createDevice({ context, patcher: prepared.patcher });
      if (!current(entry)) { try { entry.device.node.disconnect(); } catch {} return; }
      entry.frequency = entry.device.parametersById.get("frequency");
      const gain = entry.device.parametersById.get("gain");
      if (!entry.frequency || !gain || entry.device.numOutputChannels !== 2) throw new Error("The RNBO export needs frequency and gain parameters and two audio outputs.");
      if (entry.frequency.min > MIN_FREQUENCY || entry.frequency.max < MAX_FREQUENCY || gain.min > 0.12 || gain.max < 0.12) throw new Error("The exported parameter ranges do not cover this instrument.");
      entry.frequency.value = state.frequency;
      gain.value = 0.12;
      entry.device.node.connect(output);
      state.audio = { analyser, sampleRate: context.sampleRate };
      state.playing = true;
      apply();
      status("Playing"); sync(); changed();
    } catch (error) {
      if (entry && session !== entry) { close(entry); return; }
      stop(false);
      status("Could not start sound", error.message || "Refresh and try again.");
    }
  }
  function loadRuntime(version) {
    if (runtimePromise) return runtimePromise;
    runtimePromise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://c74-public.nyc3.digitaloceanspaces.com/rnbo/${version}/rnbo.min.js`;
      const timer = setTimeout(() => {
        script.remove();
        reject(new Error("RNBO took too long to load. Check your connection and refresh."));
      }, 15000);
      script.onload = () => {
        clearTimeout(timer);
        window.RNBO ? resolve(window.RNBO) : reject(new Error("RNBO did not initialize."));
      };
      script.onerror = () => {
        clearTimeout(timer);
        reject(new Error("Could not load RNBO. Check your connection and refresh."));
      };
      document.head.append(script);
    });
    runtimePromise.catch(() => { runtimePromise = null; });
    return runtimePromise;
  }
  async function prepare() {
    const generation = ++loadGeneration;
    controller?.abort();
    controller = new AbortController();
    if (location.protocol === "file:") { status("Open the local site", "Double-click Start.command in Creative Playground, then choose 004."); return; }
    status("Loading…");
    try {
      const response = await fetch("patch.export.json", { cache: "no-store", signal: controller.signal });
      if (!response.ok) throw new Error(`Could not read the Max export (HTTP ${response.status}).`);
      const patcher = await response.json();
      const version = patcher?.desc?.meta?.rnboversion;
      if (typeof version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(version)) throw new Error("The export needs a released RNBO version.");
      const api = await loadRuntime(version);
      if (generation !== loadGeneration || !active) return;
      prepared = { api, patcher };
      status("Ready"); sync();
    } catch (error) {
      if (generation !== loadGeneration || !active || error.name === "AbortError") return;
      status("Could not load sound", error.message || "Refresh and try again.");
    }
  }

  ui.start.addEventListener("click", start);
  ui.stop.addEventListener("click", () => stop());
  ui.sweep.addEventListener("click", () => {
    if (!state.playing) return;
    if (state.sweeping) sweepOff();
    else { state.sweeping = true; sweepTime = 0; sweepPosition = Math.log(state.frequency); sweepFrame = requestAnimationFrame(sweep); }
    sync(); changed();
  });
  ui.frequency.addEventListener("input", () => setFrequency(frequencyAt(Number(ui.frequency.value))));
  ui.frequency.addEventListener("keydown", event => {
    const up = ["ArrowRight", "ArrowUp", "PageUp"].includes(event.key);
    const down = ["ArrowLeft", "ArrowDown", "PageDown"].includes(event.key);
    if (!up && !down && !["Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") { setFrequency(MIN_FREQUENCY); return; }
    if (event.key === "End") { setFrequency(MAX_FREQUENCY); return; }
    const direction = up ? 1 : -1;
    if (state.snapToResonance) {
      const modes = state.resonances;
      const index = modes.indexOf(nearestResonance(state.frequency));
      setFrequency(modes[Math.max(0, Math.min(modes.length - 1, index + direction))]);
    } else setFrequency(state.frequency + direction * (event.shiftKey || event.key.startsWith("Page") ? 1 : 0.1));
  });
  ui["frequency-hz"].addEventListener("input", () => {
    // Keep partial numeric edits intact while typing; apply only an in-range Hz value.
    sweepOff(); state.snapToResonance = false;
    const frequency = ui["frequency-hz"].valueAsNumber;
    if (Number.isFinite(frequency) && frequency >= MIN_FREQUENCY && frequency <= MAX_FREQUENCY) setFrequency(frequency, true);
    else sync();
  });
  function commitFineFrequency() {
    const value = ui["frequency-hz"].valueAsNumber;
    setFrequency(Number.isFinite(value) ? value : state.frequency, true);
    ui["frequency-hz"].value = state.frequency.toFixed(1);
  }
  ui["frequency-hz"].addEventListener("change", commitFineFrequency);
  ui["frequency-hz"].addEventListener("keydown", event => {
    if (event.key === "Enter") { event.preventDefault(); commitFineFrequency(); }
  });
  ui.snap.addEventListener("click", () => {
    sweepOff();
    state.snapToResonance = !state.snapToResonance;
    if (state.snapToResonance) state.frequency = nearestResonance(state.frequency);
    apply(); sync(); changed();
  });
  for (const [id, key] of [["drive", "drive"], ["damping", "damping"], ["gain", "level"]]) {
    ui[id].addEventListener("input", () => {
      state[key] = Number(ui[id].value);
      apply(); sync(); changed();
    });
  }
  ui.grains.addEventListener("input", () => {
    state.grainCount = Math.max(0, Math.min(grainLimit(), Math.round(Number(ui.grains.value) / 500) * 500));
    sync(); changed();
  });
  ui["grain-size"].addEventListener("input", () => {
    state.grainSize = Math.max(0.5, Math.min(4, Number(ui["grain-size"].value)));
    state.grainCount = Math.min(state.grainCount, grainLimit());
    sync(); changed();
  });
  ui.view.addEventListener("change", () => { state.view = ui.view.value; changed(); });
  ui.reset.addEventListener("click", () => window.dispatchEvent(new Event("resonance-scatter")));
  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });
  window.addEventListener("pagehide", () => {
    active = false; loadGeneration++; controller?.abort(); stop(false);
  });
  window.addEventListener("pageshow", () => {
    if (active) return;
    active = true;
    if (prepared) { status("Stopped"); sync(); } else prepare();
  });
  window.addEventListener("load", sync);
  document.addEventListener("DOMContentLoaded", sync, { once: true });
  sync(); prepare();
})();
