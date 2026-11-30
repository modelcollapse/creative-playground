(() => {
  "use strict";

  const status = document.getElementById("status-title");
  const detail = document.getElementById("status-detail");
  const start = document.getElementById("start");
  const stop = document.getElementById("stop");
  const reload = document.getElementById("reload");
  const frequency = document.getElementById("frequency");
  const frequencyValue = document.getElementById("frequency-value");
  const gain = document.getElementById("gain");
  const gainValue = document.getElementById("gain-value");
  const runtimeVersion = document.getElementById("runtime-version");
  const runtimeLoads = new Map();
  let prepared = null;
  let session = null;
  let generation = 0;
  let preparing = false;
  let pageActive = true;
  let fetchController = null;

  function showState(summary, explanation) {
    status.textContent = summary;
    detail.textContent = explanation;
  }

  function syncControls() {
    start.disabled = !pageActive || !prepared || Boolean(session);
    stop.disabled = !pageActive || !session;
    reload.disabled = !pageActive || preparing;
    frequency.disabled = !pageActive || !prepared;
    gain.disabled = !pageActive || !prepared;
  }

  function updateLabels() {
    frequencyValue.textContent = `${Math.round(Number(frequency.value))} Hz`;
    gainValue.textContent = Number(gain.value).toFixed(3);
  }

  function disposeSession(entry) {
    if (!entry) return;
    // A device may finish loading after Stop; always disconnect a late node too.
    try { entry.output.gain.cancelScheduledValues(entry.context.currentTime); } catch {}
    try { entry.output.gain.setValueAtTime(0, entry.context.currentTime); } catch {}
    try { entry.device?.node.disconnect(); } catch {}
    try { entry.output.disconnect(); } catch {}
    if (!entry.closeRequested && entry.context.state !== "closed") {
      entry.closeRequested = true;
      entry.context.close().catch(() => {});
    }
  }

  function stopSound(announce = true) {
    const previous = session;
    session = null;
    disposeSession(previous);
    if (announce && prepared) {
      showState("Ready to play", "Sound is stopped. Click Start when you are ready.");
    }
    syncControls();
  }

  function isCurrent(entry) {
    if (session === entry && pageActive && !document.hidden) return true;
    if (session === entry) stopSound();
    else disposeSession(entry);
    return false;
  }

  function loadRuntime(version) {
    if (runtimeLoads.has(version)) return runtimeLoads.get(version);
    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `https://c74-public.nyc3.digitaloceanspaces.com/rnbo/${version}/rnbo.min.js`;
      const timer = setTimeout(() => fail("The RNBO runtime took too long to load. Check your connection, then click Reload export."), 15000);
      function fail(message) {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        script.remove();
        reject(new Error(message));
      }
      script.onload = () => {
        clearTimeout(timer);
        script.onload = null;
        script.onerror = null;
        const api = window.RNBO;
        if (typeof api?.createDevice !== "function") {
          fail("The RNBO runtime loaded incorrectly. Click Reload export to try again.");
        } else resolve(api);
      };
      script.onerror = () => fail(`Could not load RNBO ${version}. Check your internet connection and that Max uses a released RNBO version, then click Reload export.`);
      document.head.append(script);
    });
    runtimeLoads.set(version, promise);
    promise.catch(() => runtimeLoads.delete(version));
    return promise;
  }

  async function prepare() {
    const token = ++generation;
    fetchController?.abort();
    fetchController = new AbortController();
    stopSound(false);
    prepared = null;
    preparing = true;
    runtimeVersion.textContent = "Not loaded";
    syncControls();
    if (window.location.protocol === "file:") {
      showState("Open the local site", "Double-click Start.command in Creative Playground, then select 001. RNBO exports need the local web server.");
      preparing = false;
      syncControls();
      return;
    }
    showState("Checking Max export", "Looking for export/patch.export.json in this project folder.");
    try {
      const response = await fetch("./export/patch.export.json", { cache: "no-store", signal: fetchController.signal });
      if (token !== generation || !pageActive) return;
      if (response.status === 404) {
        showState("Waiting for Max export", "Export your RNBO patch as patch.export.json into this project's export folder, then click Reload export.");
        return;
      }
      if (!response.ok) throw new Error(`The export could not be read (HTTP ${response.status}). Check the local server and click Reload export.`);
      let patcher;
      try { patcher = await response.json(); }
      catch { throw new Error("patch.export.json is not valid JSON. Export again from RNBO using Web Export."); }
      if (token !== generation || !pageActive) return;
      const version = patcher?.desc?.meta?.rnboversion;
      if (typeof version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(version)) {
        throw new Error("This file does not identify a released RNBO version. Use Web Export from a released RNBO package in Max, then export again.");
      }
      runtimeVersion.textContent = version;
      showState("Loading RNBO", `Loading the browser runtime that matches your RNBO ${version} export. No sound will start yet.`);
      const api = await loadRuntime(version);
      if (token !== generation || !pageActive) return;
      prepared = { api, patcher };
      showState("Ready to play", "Click Start to hear your RNBO patch. The level starts quietly.");
    } catch (error) {
      if (token !== generation || !pageActive || error.name === "AbortError") return;
      showState("Could not load the export", error.message || "Check the export and try Reload export.");
    } finally {
      if (token === generation && pageActive) {
        preparing = false;
        syncControls();
      }
    }
  }

  async function startSound() {
    if (!prepared || session || !pageActive || document.hidden) return;
    if (!window.isSecureContext) {
      showState("Use localhost or HTTPS", "Open the site through Start.command. RNBO audio requires localhost or an HTTPS connection.");
      return;
    }
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      showState("Web Audio is unavailable", "Try a current version of Chrome, Safari, Firefox, or Edge.");
      return;
    }
    const currentExport = prepared;
    let entry;
    try {
      // Both calls happen during this click, before awaiting any asynchronous work.
      const context = new AudioContextClass();
      const output = context.createGain();
      output.gain.value = 0;
      output.connect(context.destination);
      entry = { context, output, device: null, parameters: null, closeRequested: false };
      session = entry;
      const resume = context.resume();
      showState("Starting sound", "Connecting your RNBO patch to the browser audio output.");
      syncControls();
      await resume;
      if (!isCurrent(entry)) return;
      if (!context.audioWorklet) throw new Error("This browser does not provide AudioWorklet. Open the local site in a current browser.");
      entry.device = await currentExport.api.createDevice({ context, patcher: currentExport.patcher });
      if (!isCurrent(entry)) return;
      const frequencyParam = entry.device.parametersById.get("frequency");
      const gainParam = entry.device.parametersById.get("gain");
      if (!frequencyParam || !gainParam) throw new Error("The patch must expose top-level parameters named frequency and gain. Check the Max patch, re-export, and click Reload export.");
      if (frequencyParam.min > 50 || frequencyParam.max < 2000 || gainParam.min > 0 || gainParam.max < 0.2) {
        throw new Error("Set frequency's range to 50–2000 and gain's range to 0–0.2 in Max, then re-export and click Reload export.");
      }
      if (entry.device.numOutputChannels !== 2) throw new Error("This test expects two audio outputs. Connect the oscillator to out~ 1 and out~ 2 in RNBO, then re-export.");
      entry.parameters = { frequency: frequencyParam, gain: gainParam };
      frequencyParam.value = Number(frequency.value);
      gainParam.value = Number(gain.value);
      entry.device.node.connect(output);
      if (!isCurrent(entry)) return;
      output.gain.setValueAtTime(0, context.currentTime);
      output.gain.linearRampToValueAtTime(1, context.currentTime + 0.04);
      showState("Sound is playing", "Move Frequency or Level to control the RNBO patch. Stop silences and closes the audio session.");
    } catch (error) {
      if (entry && session !== entry) {
        disposeSession(entry);
        return;
      }
      stopSound(false);
      showState("Could not start sound", error.message || "Click Reload export and try again.");
    }
    syncControls();
  }

  function changeParameter(id, input) {
    updateLabels();
    if (!session?.parameters) return;
    try { session.parameters[id].value = Number(input.value); }
    catch (error) {
      stopSound(false);
      showState("Sound stopped", error.message || "The parameter could not be updated. Click Start to try again.");
    }
  }

  start.addEventListener("click", startSound);
  stop.addEventListener("click", () => stopSound());
  reload.addEventListener("click", prepare);
  frequency.addEventListener("input", () => changeParameter("frequency", frequency));
  gain.addEventListener("input", () => changeParameter("gain", gain));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session) stopSound();
  });
  window.addEventListener("pagehide", () => {
    pageActive = false;
    generation++;
    fetchController?.abort();
    preparing = false;
    stopSound(false);
  });
  window.addEventListener("pageshow", () => {
    if (pageActive) return;
    pageActive = true;
    if (prepared) {
      showState("Ready to play", "Sound is stopped. Click Start to begin a new audio session.");
      syncControls();
    } else prepare();
  });

  updateLabels();
  prepare();
})();
