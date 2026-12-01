(() => {
  "use strict";
  if (typeof window.p5 !== "function") {
    const error = document.getElementById("visual-error");
    if (error) error.hidden = false;
    return;
  }

  const host = document.getElementById("sketch");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let analyser = null;
  let sampleRate = 44100;
  let samples = new Float32Array(2048);
  let spectrum = new Uint8Array(1024);
  let heldSamples = new Float32Array(2048);
  let heldRms = 1;
  let waveRms = 0.035;
  let energy = 0;
  let pitch = 220;
  let time = 0;
  let dirty = true;
  let lastEnergy = -1;
  let lastPitch = -1;
  let instance = null;

  function onAudio(event) {
    analyser = event.detail?.analyser || null;
    if (analyser) {
      sampleRate = event.detail.sampleRate;
      samples = new Float32Array(analyser.fftSize);
      spectrum = new Uint8Array(analyser.frequencyBinCount);
      heldSamples = new Float32Array(analyser.fftSize);
    }
    dirty = true;
    if (!document.hidden) instance?.loop();
  }

  function readAudio() {
    if (!analyser) return { rms: 0, frequency: pitch };
    analyser.getFloatTimeDomainData(samples);
    analyser.getByteFrequencyData(spectrum);
    let sum = 0;
    for (const value of samples) sum += value * value;
    const rms = Math.sqrt(sum / samples.length);
    const first = Math.max(1, Math.floor(50 * analyser.fftSize / sampleRate));
    const end = Math.min(spectrum.length - 1, Math.ceil(2000 * analyser.fftSize / sampleRate));
    let peak = first;
    for (let bin = first + 1; bin <= end; bin++) {
      if (spectrum[bin] > spectrum[peak]) peak = bin;
    }
    return { rms, frequency: rms > 0.0002 ? peak * sampleRate / analyser.fftSize : pitch };
  }

  const sketch = (p) => {
    p.setup = () => {
      p.createCanvas(host.clientWidth, host.clientHeight);
      p.pixelDensity(Math.min(window.devicePixelRatio || 1, 2));
      p.frameRate(30);
      p.describe("An orange ring of threads moves with the RNBO sound. Frequency changes its curl; level changes the strength of its movement. The ring settles when sound stops.");
    };

    p.draw = () => {
      const audio = readAudio();
      const dt = Math.min((p.deltaTime || 33) / 1000, 0.08);
      const target = audio.rms > 0.0002 ? Math.min(audio.rms / 0.14, 1) : 0;
      if (audio.rms > 0.0002) waveRms = audio.rms;
      if (reducedMotion.matches) {
        if (dirty || Math.abs(target - energy) > 0.04) energy = Math.round(target * 20) / 20;
        pitch = audio.frequency;
        const changed = dirty || energy !== lastEnergy || Math.abs(pitch - lastPitch) > 5;
        if (!changed) return;
        heldSamples.set(samples);
        heldRms = Math.max(audio.rms, 0.001);
      } else {
        energy += (target - energy) * (1 - Math.exp(-dt * 8));
        if (energy < 0.001 && target === 0) energy = 0;
        pitch += (audio.frequency - pitch) * (1 - Math.exp(-dt * 8));
        if (!dirty && energy === 0 && lastEnergy === 0) return;
        const speed = Math.log2(Math.max(50, pitch) / 50) / Math.log2(40);
        time += dt * energy * (0.65 + speed * 2.2);
      }
      lastEnergy = energy;
      lastPitch = pitch;
      dirty = false;
      const wave = reducedMotion.matches ? heldSamples : samples;
      const scale = Math.max(reducedMotion.matches ? heldRms : waveRms, 0.001) * 2;
      const pitchShape = Math.max(0, Math.min(1, Math.log2(Math.max(50, pitch) / 50) / Math.log2(40)));
      const radius = Math.min(p.width * 0.31, p.height * 0.32, 235) * (1 + energy * 0.1);
      p.background(17, 19, 21);
      p.push();
      p.translate(p.width / 2, p.height / 2);
      p.noFill();
      p.strokeWeight(1.05);
      for (let i = 0; i < 64; i++) {
        const phase = i / 64 * p.TWO_PI;
        p.stroke(252, 99, 58, 72 + 65 * (1 + Math.sin(phase)) / 2);
        p.beginShape();
        for (let j = 0; j <= 110; j++) {
          const angle = j / 110 * p.TWO_PI;
          const sample = wave[(Math.floor(j / 110 * (wave.length - 1)) + i * 19) % wave.length] / scale;
          const ripple = 1 + (0.095 + energy * 0.12) * Math.sin((3 + pitchShape * energy * 3) * angle + phase + time)
            + sample * energy * 0.16;
          const x = radius * ripple * Math.cos(angle) * (0.73 + 0.19 * Math.cos(phase + time * 0.3));
          const y = radius * ripple * Math.sin(angle) * (0.86 + 0.12 * Math.sin(phase));
          const depth = radius * 0.34 * Math.sin(phase + angle + time * 0.5);
          p.vertex(x + depth * 0.65, y + depth * energy * 0.25);
        }
        p.endShape();
      }
      p.pop();
    };
  };

  instance = new window.p5(sketch, host);
  window.addEventListener("rnbo-audio", onAudio);
  const observer = new ResizeObserver(() => {
    if (!instance?.canvas) return;
    dirty = true;
    instance.resizeCanvas(host.clientWidth, host.clientHeight);
  });
  observer.observe(host);
  function onVisibility() {
    if (document.hidden) instance.noLoop();
    else { dirty = true; instance.loop(); }
  }
  function onMotionPreference() { dirty = true; }
  document.addEventListener("visibilitychange", onVisibility);
  reducedMotion.addEventListener("change", onMotionPreference);
  window.addEventListener("pagehide", (event) => {
    analyser = null;
    if (event.persisted) instance.noLoop();
    else {
      observer.disconnect();
      window.removeEventListener("rnbo-audio", onAudio);
      document.removeEventListener("visibilitychange", onVisibility);
      reducedMotion.removeEventListener("change", onMotionPreference);
      instance.remove();
    }
  });
  window.addEventListener("pageshow", (event) => {
    if (event.persisted) { dirty = true; instance.loop(); }
  });
})();
