(() => {
  "use strict";
  const ui = Object.fromEntries([
    "start", "stop", "sweep", "reset", "status", "error", "view", "frequency", "drive", "damping", "gain", "grains", "grain-size", "grain-size-value", "grain-limit",
    "frequency-value", "drive-value", "damping-value", "gain-value", "grains-value", "exciter-position"
  ].map(id => [id, document.getElementById(id)]));
  const state = window.Resonance = {
    frequency: 220, drive: 0.5, damping: 0.35, level: 0.035, grainSize: 1,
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
  function sync() {
    ui.start.disabled = !active || !prepared || Boolean(session);
    ui.stop.disabled = !active || !session;
    ui.sweep.disabled = !active || !state.playing;
    ui.sweep.setAttribute("aria-pressed", String(state.sweeping));
    ui.sweep.textContent = "Sweep";
    ui.sweep.setAttribute("aria-label", state.sweeping ? "Pause frequency sweep" : "Start frequency sweep");
    ui.frequency.value = state.frequency;
    ui["frequency-value"].textContent = `${state.frequency.toFixed(1)} Hz`;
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
    if (value >= Math.log(1000)) { value = Math.log(1000); sweepDirection = -1; }
    if (value <= Math.log(55)) { value = Math.log(55); sweepDirection = 1; }
    state.frequency = Math.round(Math.exp(value) * 10) / 10;
    sweepPosition = value;
    apply(); sync(); changed();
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
      if (entry.frequency.min > 55 || entry.frequency.max < 1000 || gain.min > 0.12 || gain.max < 0.12) throw new Error("The exported parameter ranges do not cover this instrument.");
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
  for (const [id, key] of [["frequency", "frequency"], ["drive", "drive"], ["damping", "damping"], ["gain", "level"]]) {
    ui[id].addEventListener("input", () => {
      state[key] = Number(ui[id].value);
      if (id === "frequency") sweepOff();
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
  sync(); prepare();
})();
