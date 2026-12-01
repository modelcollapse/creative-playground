(() => {
  "use strict";

  const status = document.getElementById("status-title");
  const detail = document.getElementById("status-detail");
  const start = document.getElementById("start");
  const stop = document.getElementById("stop");
  const frequency = document.getElementById("frequency");
  const frequencyValue = document.getElementById("frequency-value");
  const gain = document.getElementById("gain");
  const gainValue = document.getElementById("gain-value");
  const patchURL = document.body.dataset.patch || "./export/patch.export.json";
  const visual = document.body.hasAttribute("data-audio-visual");
  const runtimeLoads = new Map();
  let prepared = null;
  let session = null;
  let generation = 0;
  let pageActive = true;
  let fetchController = null;

  function showState(summary, explanation) {
    status.textContent = summary;
    detail.textContent = explanation || "";
    detail.hidden = !explanation;
  }

  function syncControls() {
    start.disabled = !pageActive || !prepared || Boolean(session);
    stop.disabled = !pageActive || !session;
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
    try { entry.analyser?.disconnect(); } catch {}
    if (!entry.closeRequested && entry.context.state !== "closed") {
      entry.closeRequested = true;
      entry.context.close().catch(() => {});
    }
  }

  function stopSound(announce = true) {
    const previous = session;
    session = null;
    disposeSession(previous);
    if (visual) window.dispatchEvent(new CustomEvent("rnbo-audio", { detail: null }));
    if (announce && prepared) {
      showState("Stopped");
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
      const timer = setTimeout(() => fail("The RNBO runtime took too long to load. Check your connection, then refresh the page."), 15000);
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
          fail("The RNBO runtime loaded incorrectly. Refresh the page to try again.");
        } else resolve(api);
      };
      script.onerror = () => fail(`Could not load RNBO ${version}. Check your internet connection and that Max uses a released RNBO version, then refresh the page.`);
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
    syncControls();
    if (window.location.protocol === "file:") {
      showState("Open the local site", "Double-click Start.command in Creative Playground, then select a sound project. RNBO exports need the local web server.");
      syncControls();
      return;
    }
    showState("Loading…");
    try {
      const response = await fetch(patchURL, { cache: "no-store", signal: fetchController.signal });
      if (token !== generation || !pageActive) return;
      if (response.status === 404) {
        showState("Waiting for Max export", `Save the RNBO Web Export as ${patchURL}, then refresh the page.`);
        return;
      }
      if (!response.ok) throw new Error(`The export could not be read (HTTP ${response.status}). Check the local server and refresh the page.`);
      let patcher;
      try { patcher = await response.json(); }
      catch { throw new Error("patch.export.json is not valid JSON. Export again from RNBO using Web Export."); }
      if (token !== generation || !pageActive) return;
      const version = patcher?.desc?.meta?.rnboversion;
      if (typeof version !== "string" || !/^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(version)) {
        throw new Error("This file does not identify a released RNBO version. Use Web Export from a released RNBO package in Max, then export again.");
      }
      showState("Loading…");
      const api = await loadRuntime(version);
      if (token !== generation || !pageActive) return;
      prepared = { api, patcher };
      showState("Ready");
    } catch (error) {
      if (token !== generation || !pageActive || error.name === "AbortError") return;
      showState("Could not load the export", error.message || "Check the export and refresh the page.");
    } finally {
      if (token === generation && pageActive) {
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
      const analyser = visual ? context.createAnalyser() : null;
      if (analyser) {
        analyser.fftSize = 2048;
        analyser.smoothingTimeConstant = 0.65;
        output.connect(analyser);
        analyser.connect(context.destination);
      } else output.connect(context.destination);
      entry = { context, output, analyser, device: null, parameters: null, closeRequested: false };
      session = entry;
      const resume = context.resume();
      showState("Starting…");
      syncControls();
      await resume;
      if (!isCurrent(entry)) return;
      if (!context.audioWorklet) throw new Error("This browser does not provide AudioWorklet. Open the local site in a current browser.");
      entry.device = await currentExport.api.createDevice({ context, patcher: currentExport.patcher });
      if (!isCurrent(entry)) return;
      const frequencyParam = entry.device.parametersById.get("frequency");
      const gainParam = entry.device.parametersById.get("gain");
      if (!frequencyParam || !gainParam) throw new Error("The patch must expose top-level parameters named frequency and gain. Check the Max patch, re-export, and refresh the page.");
      if (frequencyParam.min > 50 || frequencyParam.max < 2000 || gainParam.min > 0 || gainParam.max < 0.2) {
        throw new Error("Set frequency's range to 50–2000 and gain's range to 0–0.2 in Max, then re-export and refresh the page.");
      }
      if (entry.device.numOutputChannels !== 2) throw new Error("This test expects two audio outputs. Connect the oscillator to out~ 1 and out~ 2 in RNBO, then re-export.");
      entry.parameters = { frequency: frequencyParam, gain: gainParam };
      frequencyParam.value = Number(frequency.value);
      gainParam.value = Number(gain.value);
      entry.device.node.connect(output);
      if (!isCurrent(entry)) return;
      output.gain.setValueAtTime(0, context.currentTime);
      output.gain.linearRampToValueAtTime(1, context.currentTime + 0.04);
      if (analyser) window.dispatchEvent(new CustomEvent("rnbo-audio", { detail: { analyser, sampleRate: context.sampleRate } }));
      showState("Playing");
    } catch (error) {
      if (entry && session !== entry) {
        disposeSession(entry);
        return;
      }
      stopSound(false);
      showState("Could not start sound", error.message || "Refresh the page and try again.");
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
  frequency.addEventListener("input", () => changeParameter("frequency", frequency));
  gain.addEventListener("input", () => changeParameter("gain", gain));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && session) stopSound();
  });
  window.addEventListener("pagehide", () => {
    pageActive = false;
    generation++;
    fetchController?.abort();
    stopSound(false);
  });
  window.addEventListener("pageshow", () => {
    if (pageActive) return;
    pageActive = true;
    if (prepared) {
      showState("Stopped");
      syncControls();
    } else prepare();
  });

  updateLabels();
  prepare();
})();
