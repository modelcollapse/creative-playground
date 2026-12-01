(() => {
  "use strict";
  const moduleQuery = document.currentScript ? new URL(document.currentScript.src).search : "";
  const ui = Object.fromEntries([
    "view", "frequency", "ratio", "phase", "detune", "gain", "frequency-value", "phase-value",
    "detune-value", "gain-value", "relationship", "start", "stop", "freeze", "status", "error"
  ].map(id => [id, document.getElementById(id)]));
  const state = window.Relationships = {
    view: "ratios", frequencyA: 220, frequencyB: 330, numerator: 3, denominator: 2,
    phase: 90, detune: 0, level: 0.05, playing: false, frozen: false, packet: null
  };
  let prepared = null;
  let session = null;
  let active = true;
  let generation = 0;
  let revision = 0;
  let savedRatio = "3:2";
  let savedDetune = Number(ui.detune.value) || 2;
  let request = null;

  function emit() { window.dispatchEvent(new Event("relationships-change")); }
  function status(message, error = "") {
    ui.status.textContent = message;
    ui.error.textContent = error;
    ui.error.hidden = !error;
  }
  function controls() {
    ui.start.disabled = !active || !prepared || Boolean(session);
    ui.stop.disabled = !active || !session;
    // Geometry can be explored silently before starting the audio.
    for (const id of ["view", "frequency", "ratio", "phase", "detune", "gain", "freeze"]) ui[id].disabled = !active;
    ui.freeze.textContent = state.frozen ? "Unfreeze" : "Freeze";
    ui.freeze.setAttribute("aria-pressed", String(state.frozen));
  }

  function close(entry) {
    if (!entry) return;
    clearTimeout(entry.changeTimer);
    if (entry.analysis) entry.analysis.port.onmessage = null;
    try { entry.output.gain.cancelScheduledValues(entry.context.currentTime); entry.output.gain.value = 0; } catch {}
    for (const node of [entry.device?.node, entry.splitter, entry.mix, entry.output, entry.tap, entry.analysis]) {
      try { node?.disconnect(); } catch {}
    }
    if (!entry.closing && entry.context.state !== "closed") {
      entry.closing = true;
      entry.context.close().catch(() => {});
    }
  }
  function stop(announce = true) {
    const previous = session;
    session = null;
    state.playing = false;
    state.packet = null;
    close(previous);
    if (announce && prepared) status("Stopped");
    controls();
    emit();
    window.dispatchEvent(new Event("relationships-audio"));
  }
  function current(entry) {
    if (session === entry && active && !document.hidden) return true;
    if (session === entry) stop();
    else close(entry);
    return false;
  }

  function parameterValues() {
    return { frequency: state.frequencyA, numerator: state.numerator, denominator: state.denominator,
      phase: state.phase / 360, detune: state.detune, gain: state.level };
  }
  function apply(entry) {
    const values = parameterValues();
    // Denominator first gives the shared phase engine its new fundamental.
    for (const name of ["denominator", "numerator", "frequency", "phase", "detune", "gain"]) {
      const parameter = entry.device.parametersById.get(name);
      if (!parameter) throw new Error(`The RNBO export is missing the ${name} parameter.`);
      parameter.value = values[name];
    }
    entry.revision = ++revision;
    state.packet = null;
    entry.analysis.port.postMessage({ type: "reset", revision: entry.revision });
  }

  function update(event) {
    const source = event?.target?.id;
    if (source === "view") {
      if (ui.view.value === "beats") { savedRatio = ui.ratio.value; ui.ratio.value = "1:1"; ui.detune.value = savedDetune; }
      else { savedDetune = Number(ui.detune.value); ui.ratio.value = savedRatio; }
    }
    state.view = ui.view.value;
    state.frequencyA = Number(ui.frequency.value);
    const [numerator, denominator] = ui.ratio.value.split(":").map(Number);
    state.numerator = state.view === "beats" ? 1 : numerator;
    state.denominator = state.view === "beats" ? 1 : denominator;
    state.phase = Number(ui.phase.value);
    state.detune = state.view === "beats" ? Number(ui.detune.value) : 0;
    state.level = Number(ui.gain.value);
    state.frequencyB = state.frequencyA * state.numerator / state.denominator + state.detune;
    ui["frequency-value"].textContent = `${state.frequencyA} Hz`;
    ui["phase-value"].textContent = `${state.phase}°`;
    ui["detune-value"].textContent = `${state.detune.toFixed(1)} Hz`;
    ui["gain-value"].textContent = state.level.toFixed(3);
    const format = value => Number.isInteger(value) ? String(value) : value.toFixed(1);
    ui.relationship.textContent = `A ${format(state.frequencyA)} Hz · B ${format(state.frequencyB)} Hz · ` +
      (state.view === "beats" ? `${format(state.detune)} beats/s` : `B/A ${state.numerator}:${state.denominator}`);
    const ratioControl = document.getElementById("ratio-control");
    const detuneControl = document.getElementById("detune-control");
    if (ratioControl) ratioControl.hidden = state.view === "beats";
    if (detuneControl) detuneControl.hidden = state.view !== "beats";
    state.packet = null;
    if (session?.device) {
      try {
        // Ratio/phase changes can jump the waveform. Briefly duck those changes;
        // frequency/level remain directly responsive while dragging a slider.
        const structural = ["view", "ratio"].includes(source);
        if (structural) {
          const entry = session;
          clearTimeout(entry.changeTimer);
          entry.output.gain.cancelScheduledValues(entry.context.currentTime);
          entry.output.gain.setTargetAtTime(0, entry.context.currentTime, 0.003);
          entry.changeTimer = setTimeout(() => {
            if (!current(entry)) return;
            try {
              apply(entry);
              const now = entry.context.currentTime;
              entry.output.gain.setValueAtTime(0, now);
              entry.output.gain.linearRampToValueAtTime(1, now + 0.02);
            } catch (error) { stop(false); status("Audio stopped", error.message); }
          }, 18);
        } else apply(session);
      } catch (error) { stop(false); status("Audio stopped", error.message); }
    }
    emit();
  }

  function loadRuntime(version) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      const timer = setTimeout(() => fail(), 15000);
      function fail() { clearTimeout(timer); script.remove(); reject(new Error("RNBO could not load. Check your connection and refresh.")); }
      script.src = `https://c74-public.nyc3.digitaloceanspaces.com/rnbo/${version}/rnbo.min.js`;
      script.onerror = fail;
      script.onload = () => { clearTimeout(timer); typeof window.RNBO?.createDevice === "function" ? resolve(window.RNBO) : fail(); };
      document.head.append(script);
    });
  }
  async function prepare() {
    const token = ++generation;
    request?.abort();
    request = new AbortController();
    if (location.protocol === "file:") { status("Open the local site", "Double-click Start.command in Creative Playground to run the audio."); return; }
    status("Loading…");
    try {
      const response = await fetch("patch.export.json", { cache: "no-store", signal: request.signal });
      if (!response.ok) throw new Error("The RNBO export could not be loaded. Refresh to try again.");
      const patcher = await response.json();
      const version = patcher?.desc?.meta?.rnboversion;
      if (!/^\d+\.\d+\.\d+$/.test(version || "")) throw new Error("The export needs a released RNBO runtime version.");
      const api = await loadRuntime(version);
      if (!active || token !== generation) return;
      prepared = { patcher, api };
      status("Ready");
    } catch (error) {
      if (active && error.name !== "AbortError") status("Could not load audio", error.message);
    }
    controls();
  }

  async function start() {
    if (!prepared || session || !active || document.hidden) return;
    if (!window.isSecureContext) { status("Use localhost or HTTPS", "Open the site through Start.command or its public website."); return; }
    let entry;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      const context = new AudioContextClass();
      entry = { context, device: null, output: context.createGain(), revision: 0, closing: false };
      entry.output.gain.value = 0;
      entry.output.connect(context.destination);
      session = entry;
      // Unlock Safari audio while this click is still on the stack.
      const resumed = context.resume();
      status("Starting…");
      controls();
      await resumed;
      if (!current(entry)) return;
      await context.audioWorklet.addModule("analysis-worklet.js" + moduleQuery);
      if (!current(entry)) return;
      entry.device = await prepared.api.createDevice({ context, patcher: prepared.patcher });
      if (!current(entry)) return;
      if (entry.device.numOutputChannels !== 5) throw new Error("This project needs the five-channel Relationships RNBO export.");
      entry.splitter = context.createChannelSplitter(5);
      entry.mix = context.createChannelMerger(2);
      entry.tap = context.createChannelMerger(4);
      entry.analysis = new AudioWorkletNode(context, "relationships-analysis", {
        numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 4, channelCountMode: "explicit", channelInterpretation: "discrete"
      });
      entry.device.node.connect(entry.splitter);
      entry.splitter.connect(entry.mix, 0, 0);
      entry.splitter.connect(entry.mix, 1, 1);
      entry.mix.connect(entry.output);
      // Raw A/B and fundamental phase are for drawing only, never speakers.
      for (const [source, destination] of [[2, 0], [3, 1], [4, 2], [0, 3]]) entry.splitter.connect(entry.tap, source, destination);
      entry.tap.connect(entry.analysis);
      entry.analysis.connect(context.destination); // processor emits only zeros
      entry.analysis.port.onmessage = ({ data }) => {
        if (session !== entry || !active || data.revision !== entry.revision) return;
        state.packet = data;
        window.dispatchEvent(new Event("relationships-audio"));
      };
      apply(entry);
      if (!current(entry)) return;
      const now = context.currentTime;
      entry.output.gain.setValueAtTime(0, now);
      entry.output.gain.linearRampToValueAtTime(1, now + 0.04);
      state.playing = true;
      status("Playing");
      controls();
      emit();
    } catch (error) {
      if (entry && session !== entry) { close(entry); return; }
      stop(false);
      status("Could not start audio", error.message || "Refresh and try again.");
    }
  }

  for (const id of ["frequency", "phase", "detune", "gain"]) ui[id].addEventListener("input", update);
  for (const id of ["view", "ratio"]) ui[id].addEventListener("change", update);
  ui.start.addEventListener("click", start);
  ui.stop.addEventListener("click", () => stop());
  ui.freeze.addEventListener("click", () => { state.frozen = !state.frozen; controls(); emit(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && session) stop(); });
  window.addEventListener("pagehide", () => { active = false; generation++; request?.abort(); stop(false); });
  window.addEventListener("pageshow", () => {
    if (active) return;
    active = true;
    if (prepared) { status("Stopped"); controls(); emit(); } else prepare();
  });
  update();
  controls();
  prepare();
})();
