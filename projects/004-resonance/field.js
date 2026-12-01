(() => {
  "use strict";

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const PI = Math.PI;
  const MODE_COUNT = 8;
  const modes = [];
  for (let m = 1; m <= MODE_COUNT; m++) {
    for (let n = 1; n <= MODE_COUNT; n++) modes.push({ m, n, frequency: 11 * (m * m + n * n) });
  }
  const resonances = Object.freeze([...new Set(modes.map(mode => mode.frequency))].sort((a, b) => a - b));

  // An idealized, simply supported square plate. Its spatial modes are
  // sin(mπx) sin(nπy); modal frequencies scale with m²+n². Material constants
  // and side length are collected into this illustrative 11 Hz scale.
  class ResonanceField {
    static get resonances() { return resonances; }
    static get minFrequency() { return resonances[0]; }
    static get maxFrequency() { return resonances[resonances.length - 1]; }

    constructor(cells = 64) {
      this.cells = cells;
      this.size = cells + 1;
      this.real = new Float32Array(this.size * this.size);
      this.imaginary = new Float32Array(this.real.length);
      this.energy = new Float32Array(this.real.length);
      this.gradientX = new Float32Array(this.real.length);
      this.gradientY = new Float32Array(this.real.length);
      this.axis = Array.from({ length: MODE_COUNT + 1 }, (_, order) => {
        const values = new Float32Array(this.size);
        for (let index = 0; index <= cells; index++) values[index] = Math.sin(order * PI * index / cells);
        return values;
      });
      this.modes = modes.map(mode => ({ ...mode, real: 0, imaginary: 0, targetReal: 0, targetImaginary: 0 }));
      this.key = "";
      this.strength = 0;
      this.targetStrength = 0;
      this.activity = 0;
      this.rawRms = 0;
      this.revision = 0;
      this.rebuild = true;
    }

    setParameters(state) {
      const frequency = clamp(Number(state.frequency) || 220, ResonanceField.minFrequency, ResonanceField.maxFrequency);
      const damping = clamp(Number(state.damping) || 0, 0, 1);
      const x = clamp(Number(state.exciter?.x) || 0.37, 0.001, 0.999);
      const y = clamp(Number(state.exciter?.y) || 0.43, 0.001, 0.999);
      const key = `${frequency}/${damping}/${x}/${y}`;
      if (key === this.key) return false;
      this.key = key;
      this.frequency = frequency;
      this.damping = damping;
      this.loss = 0.004 + 0.075 * damping * damping;
      let squaredResponse = 0;
      // Common forcing frequency and coherent complex response. All modes use
      // the same carrier: their phase offsets come from the damped denominator.
      for (const mode of this.modes) {
        const projection = Math.sin(mode.m * PI * x) * Math.sin(mode.n * PI * y);
        const realDenominator = mode.frequency * mode.frequency - frequency * frequency;
        const imaginaryDenominator = 2 * this.loss * mode.frequency * frequency;
        const denominator = realDenominator * realDenominator + imaginaryDenominator * imaginaryDenominator;
        const force = projection * 1210;
        mode.targetReal = force * realDenominator / denominator;
        mode.targetImaginary = -force * imaginaryDenominator / denominator;
        squaredResponse += mode.targetReal * mode.targetReal + mode.targetImaginary * mode.targetImaginary;
      }
      this.rawRms = Math.sqrt(squaredResponse) / 2;
      this.targetStrength = this.rawRms / (this.rawRms + 0.16);
      // Display normalization keeps nodal structure readable off resonance;
      // rawRms/strength remain separate and govern excitation and grain motion.
      const scale = 0.33 / Math.max(1e-12, this.rawRms);
      for (const mode of this.modes) {
        mode.targetReal *= scale;
        mode.targetImaginary *= scale;
      }
      return true;
    }

    update(state, seconds, snap = false) {
      this.setParameters(state);
      const dt = clamp(seconds, 0, 0.05);
      const blend = snap ? 1 : 1 - Math.exp(-dt * (2.5 + this.damping * 6));
      let difference = 0;
      for (const mode of this.modes) {
        const dr = mode.targetReal - mode.real;
        const di = mode.targetImaginary - mode.imaginary;
        mode.real += dr * blend;
        mode.imaginary += di * blend;
        difference += Math.abs(dr) + Math.abs(di);
      }
      this.strength += (this.targetStrength - this.strength) * blend;
      const drive = clamp(Number(state.drive) || 0, 0, 1);
      const targetActivity = state.playing ? drive * (0.16 + this.strength * 0.84) : 0;
      const decay = 1 - Math.exp(-dt * (1.4 + this.damping * 7));
      this.activity += (targetActivity - this.activity) * decay;
      if (this.activity < 0.0001) this.activity = 0;
      if (this.rebuild || difference > 0.00001 || snap) {
        this.buildGrid();
        this.rebuild = false;
        return true;
      }
      return false;
    }

    buildGrid() {
      this.real.fill(0);
      this.imaginary.fill(0);
      const size = this.size;
      for (const mode of this.modes) {
        if (Math.abs(mode.real) + Math.abs(mode.imaginary) < 0.00001) continue;
        const xs = this.axis[mode.m];
        const ys = this.axis[mode.n];
        for (let y = 1; y < this.cells; y++) {
          const row = y * size;
          const realY = mode.real * ys[y];
          const imaginaryY = mode.imaginary * ys[y];
          for (let x = 1; x < this.cells; x++) {
            this.real[row + x] += xs[x] * realY;
            this.imaginary[row + x] += xs[x] * imaginaryY;
          }
        }
      }
      for (let index = 0; index < this.real.length; index++) {
        const re = this.real[index], im = this.imaginary[index];
        // Time-averaged squared motion is proportional to |complex field|².
        this.energy[index] = (re * re + im * im) * 0.5;
      }
      for (let y = 1; y < this.cells; y++) {
        for (let x = 1; x < this.cells; x++) {
          const index = y * size + x;
          this.gradientX[index] = (this.energy[index + 1] - this.energy[index - 1]) * this.cells * 0.5;
          this.gradientY[index] = (this.energy[index + size] - this.energy[index - size]) * this.cells * 0.5;
        }
      }
      this.revision++;
    }

    sample(x, y, result = {}) {
      const px = clamp(x, 0, 1) * this.cells;
      const py = clamp(y, 0, 1) * this.cells;
      const ix = Math.min(this.cells - 1, Math.floor(px)), iy = Math.min(this.cells - 1, Math.floor(py));
      const tx = px - ix, ty = py - iy;
      const index = iy * this.size + ix;
      const a = (1 - tx) * (1 - ty), b = tx * (1 - ty), c = (1 - tx) * ty, d = tx * ty;
      const interpolate = (values) => values[index] * a + values[index + 1] * b + values[index + this.size] * c + values[index + this.size + 1] * d;
      result.real = interpolate(this.real);
      result.imaginary = interpolate(this.imaginary);
      result.energy = interpolate(this.energy);
      result.gradientX = interpolate(this.gradientX);
      result.gradientY = interpolate(this.gradientY);
      return result;
    }

    diagnostics() {
      return {
        frequency: this.frequency,
        loss: this.loss,
        rawRms: this.rawRms,
        strength: this.strength,
        activity: this.activity,
        revision: this.revision,
        dominantModes: this.modes.map((mode) => ({ m: mode.m, n: mode.n, frequency: mode.frequency, weight: Math.hypot(mode.real, mode.imaginary) })).sort((a, b) => b.weight - a.weight).slice(0, 4)
      };
    }
  }
  globalThis.ResonanceField = ResonanceField;
})();
