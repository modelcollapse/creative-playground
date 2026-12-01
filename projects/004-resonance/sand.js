(() => {
  "use strict";
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

  // A reduced, cycle-averaged granular model. The field controls impact energy,
  // not a force attracting grains to nodes. Individual visible hops are ballistic;
  // the audible 55–1000 Hz carrier is not sampled at the display/physics rate.
  class ResonanceSand {
    constructor({ maxCount = 20000, seed = 104729 } = {}) {
      this.maxCount = Math.max(1, Math.min(20000, Math.round(maxCount)));
      this.count = 0;
      this.seed = seed | 0;
      for (const key of ["x", "y", "z", "vx", "vy", "vz", "radius", "baseRadius", "inverseMass", "localEnergy"]) this[key] = new Float32Array(this.maxCount);
      this.grainSize = 1;
      this.gridSize = 224;
      this.cellWidth = 1 / this.gridSize;
      this.head = new Int32Array(this.gridSize * this.gridSize);
      this.next = new Int32Array(this.maxCount);
      this.sleeping = new Uint8Array(this.maxCount);
      this.supported = new Uint8Array(this.maxCount);
      this.quietTime = new Float32Array(this.maxCount);
      this.head.fill(-1);
      this.moving = false;
      this.stepCount = 0;
      this.collisionCount = 0;
      this.plateImpactCount = 0;
      this.lastCollisionCount = 0;
      this.lastPlateImpactCount = 0;
      this.pairChecks = 0;
      this.maxOverlap = 0;
      this.sample = {};
    }

    random() {
      this.seed = (Math.imul(this.seed, 1664525) + 1013904223) | 0;
      return (this.seed >>> 0) / 4294967296;
    }

    rebuildGrid() {
      this.head.fill(-1);
      const grid = this.gridSize;
      for (let i = 0; i < this.count; i++) {
        const cx = clamp(Math.floor(this.x[i] * grid), 0, grid - 1);
        const cy = clamp(Math.floor(this.y[i] * grid), 0, grid - 1);
        const cell = cy * grid + cx;
        this.next[i] = this.head[cell];
        this.head[cell] = i;
      }
    }

    spawn(i) {
      const baseRadius = 0.00145 + this.random() * 0.00075;
      const r = baseRadius * this.grainSize;
      const grid = this.gridSize;
      let x = 0, y = 0, cx = 0, cy = 0;
      // Rejection uses the same local grid, so added grains do not reset or
      // interpenetrate existing grains. At the maximum count the layer is dilute
      // enough that these bounded attempts normally find space immediately.
      for (let attempt = 0; attempt < 36; attempt++) {
        x = r + (1 - r * 2) * this.random();
        y = r + (1 - r * 2) * this.random();
        cx = Math.min(grid - 1, Math.floor(x * grid));
        cy = Math.min(grid - 1, Math.floor(y * grid));
        let clear = true;
        for (let gy = Math.max(0, cy - 1); gy <= Math.min(grid - 1, cy + 1) && clear; gy++) {
          for (let gx = Math.max(0, cx - 1); gx <= Math.min(grid - 1, cx + 1) && clear; gx++) {
            for (let j = this.head[gy * grid + gx]; j !== -1; j = this.next[j]) {
              const dx = x - this.x[j], dy = y - this.y[j];
              const dz = r - (this.z[j] + this.radius[j]);
              const distance = r + this.radius[j];
              if (dx * dx + dy * dy + dz * dz < distance * distance * 1.02) { clear = false; break; }
            }
          }
        }
        if (clear) break;
      }
      this.x[i] = x; this.y[i] = y; this.z[i] = 0;
      this.vx[i] = 0; this.vy[i] = 0; this.vz[i] = 0;
      this.radius[i] = r;
      this.baseRadius[i] = baseRadius;
      this.inverseMass[i] = Math.pow(0.0018 / r, 3);
      this.localEnergy[i] = 0;
      this.sleeping[i] = 1; this.supported[i] = 1; this.quietTime[i] = 0;
      const cell = cy * grid + cx;
      this.next[i] = this.head[cell];
      this.head[cell] = i;
    }

    setSize(value) {
      const size = clamp(Number(value) || 1, 0.5, 4);
      if (size === this.grainSize) return;
      this.grainSize = size;
      // One-cell neighbors cover the largest possible pair at every size.
      this.gridSize = Math.max(1, Math.floor(224 / size));
      this.cellWidth = 1 / this.gridSize;
      this.head = new Int32Array(this.gridSize * this.gridSize);
      this.head.fill(-1);
      for (let i = 0; i < this.count; i++) {
        const radius = this.baseRadius[i] * size;
        this.radius[i] = radius;
        this.inverseMass[i] = Math.pow(0.0018 / radius, 3);
        this.sleeping[i] = 0; this.supported[i] = 0; this.quietTime[i] = 0;
        this.walls(i);
      }
      // Enlarged neighbors separate locally instead of scattering the layer.
      // The regular fixed-step solver then lets displaced grains settle.
      for (let pass = 0; pass < 4 && this.count; pass++) {
        this.resolveContacts(0.35);
        for (let i = 0; i < this.count; i++) this.walls(i);
      }
      this.moving = this.count > 0;
    }

    setCount(value) {
      const count = clamp(Math.round(Number(value) || 0), 0, this.maxCount);
      if (count === this.count) return;
      if (count > this.count) {
        this.rebuildGrid();
        for (let i = this.count; i < count; i++) this.spawn(i);
      }
      this.count = count;
    }

    scatter() {
      this.head.fill(-1);
      for (let i = 0; i < this.count; i++) this.spawn(i);
      this.moving = false;
    }

    walls(i) {
      const r = this.radius[i];
      if (this.x[i] < r) { this.x[i] = r + (r - this.x[i]); this.vx[i] = Math.abs(this.vx[i]) * 0.25; }
      else if (this.x[i] > 1 - r) { this.x[i] = 2 * (1 - r) - this.x[i]; this.vx[i] = -Math.abs(this.vx[i]) * 0.25; }
      if (this.y[i] < r) { this.y[i] = r + (r - this.y[i]); this.vy[i] = Math.abs(this.vy[i]) * 0.25; }
      else if (this.y[i] > 1 - r) { this.y[i] = 2 * (1 - r) - this.y[i]; this.vy[i] = -Math.abs(this.vy[i]) * 0.25; }
      // Cap an exceptional contact correction to the physical plate bounds.
      this.x[i] = clamp(this.x[i], r, 1 - r);
      this.y[i] = clamp(this.y[i], r, 1 - r);
      if (this.z[i] < 0 || this.z[i] < 0.000001 && this.vz[i] <= 0) {
        this.z[i] = 0; if (this.vz[i] < 0) this.vz[i] = 0;
      }
    }

    resolveContacts(damping) {
      this.rebuildGrid();
      const grid = this.gridSize;
      const x = this.x, y = this.y, z = this.z;
      const vx = this.vx, vy = this.vy, vz = this.vz;
      const radius = this.radius, inverseMass = this.inverseMass;
      const restitution = 0.18 - damping * 0.08;
      const friction = 0.25 + damping * 0.25;
      let collisions = 0, checks = 0, maxOverlap = 0;
      for (let i = 0; i < this.count; i++) {
        const cx = clamp(Math.floor(x[i] * grid), 0, grid - 1);
        const cy = clamp(Math.floor(y[i] * grid), 0, grid - 1);
        for (let gy = Math.max(0, cy - 1); gy <= Math.min(grid - 1, cy + 1); gy++) {
          for (let gx = Math.max(0, cx - 1); gx <= Math.min(grid - 1, cx + 1); gx++) {
            for (let j = this.head[gy * grid + gx]; j !== -1; j = this.next[j]) {
              if (j <= i) continue;
              checks++;
              const sumRadius = radius[i] + radius[j];
              let dz = z[j] + radius[j] - z[i] - radius[i];
              if (Math.abs(dz) >= sumRadius) continue;
              let dx = x[j] - x[i], dy = y[j] - y[i];
              const distanceSquared = dx * dx + dy * dy + dz * dz;
              if (distanceSquared >= sumRadius * sumRadius) continue;
              let distance;
              if (distanceSquared < 1e-14) { dx = 1; dy = 0; dz = 0; distance = 0; }
              else { distance = Math.sqrt(distanceSquared); const inverse = 1 / distance; dx *= inverse; dy *= inverse; dz *= inverse; }
              if (dz < -0.25) this.supported[i] = 1;
              if (dz > 0.25) this.supported[j] = 1;
              const overlap = sumRadius - distance;
              maxOverlap = Math.max(maxOverlap, overlap);
              const inverseSum = 1 / (inverseMass[i] + inverseMass[j]);
              const shareI = inverseMass[i] * inverseSum, shareJ = inverseMass[j] * inverseSum;
              const correction = Math.max(0, overlap - 0.00001) * 0.85;
              x[i] -= dx * correction * shareI; y[i] -= dy * correction * shareI; z[i] -= dz * correction * shareI;
              x[j] += dx * correction * shareJ; y[j] += dy * correction * shareJ; z[j] += dz * correction * shareJ;
              const rvx = vx[j] - vx[i], rvy = vy[j] - vy[i], rvz = vz[j] - vz[i];
              const normalSpeed = rvx * dx + rvy * dy + rvz * dz;
              if (normalSpeed < 0) {
                const impulse = -(1 + restitution) * normalSpeed * inverseSum;
                let ix = impulse * dx, iy = impulse * dy, iz = impulse * dz;
                const tx = rvx - normalSpeed * dx, ty = rvy - normalSpeed * dy, tz = rvz - normalSpeed * dz;
                const tangentSpeed = Math.sqrt(tx * tx + ty * ty + tz * tz);
                if (tangentSpeed > 1e-9) {
                  const tangentImpulse = Math.min(friction * impulse, tangentSpeed * inverseSum) / tangentSpeed;
                  ix += tx * -tangentImpulse; iy += ty * -tangentImpulse; iz += tz * -tangentImpulse;
                }
                vx[i] -= ix * inverseMass[i]; vy[i] -= iy * inverseMass[i]; vz[i] -= iz * inverseMass[i];
                vx[j] += ix * inverseMass[j]; vy[j] += iy * inverseMass[j]; vz[j] += iz * inverseMass[j];
                // Static contacts absorb tiny resting impulses. A meaningful
                // impact wakes a grain so it can bounce or roll again.
                if (this.sleeping[i] && vx[i] * vx[i] + vy[i] * vy[i] + vz[i] * vz[i] > 0.000225) { this.sleeping[i] = 0; this.quietTime[i] = 0; }
                if (this.sleeping[j] && vx[j] * vx[j] + vy[j] * vy[j] + vz[j] * vz[j] > 0.000225) { this.sleeping[j] = 0; this.quietTime[j] = 0; }
              }
              collisions++;
            }
          }
        }
      }
      this.lastCollisionCount = collisions;
      this.collisionCount += collisions;
      this.pairChecks = checks;
      this.maxOverlap = maxOverlap;
    }

    sampleEnergy(field, x, y) {
      // The hop model only needs energy. Avoid interpolating the other four
      // field channels for every contact at high grain counts.
      if (!field.energy || !field.cells) { field.sample(x, y, this.sample); return this.sample.energy; }
      const cells = field.cells, size = field.size;
      const px = x * cells, py = y * cells;
      const ix = Math.min(cells - 1, Math.floor(px)), iy = Math.min(cells - 1, Math.floor(py));
      const tx = px - ix, ty = py - iy, index = iy * size + ix;
      const values = field.energy;
      return (values[index] * (1 - tx) + values[index + 1] * tx) * (1 - ty)
        + (values[index + size] * (1 - tx) + values[index + size + 1] * tx) * ty;
    }

    step(seconds, field, state) {
      const dt = clamp(Number(seconds) || 0, 0, 1 / 60);
      if (dt <= 0 || this.count === 0) { this.moving = false; return; }
      const damping = clamp(Number(state?.damping) || 0, 0, 1);
      const activity = clamp(Number(field?.activity) || 0, 0, 1);
      const gravity = 1.6;
      const floorRestitution = 0.28 - damping * 0.1;
      const rollingFriction = (0.34 + damping * 0.45) * gravity * dt;
      const airDrag = Math.exp(-dt * 0.12);
      const frequencyScale = clamp(Math.sqrt((Number(state?.frequency) || 220) / 220), 0.65, 1.35);
      // Bound travel before integration so even the smallest pair cannot pass
      // completely through each other between collision searches.
      const maxSpeed = Math.min(0.25 * Math.min(1, this.grainSize), 0.00232 * this.grainSize / dt);
      let impacts = 0;
      this.supported.fill(0, 0, this.count);
      for (let i = 0; i < this.count; i++) {
        if (this.z[i] < 1e-7) this.supported[i] = 1;
        if (this.sleeping[i] && this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i] > 1e-10) {
          this.sleeping[i] = 0; this.quietTime[i] = 0;
        }
        let excitation = 0;
        // Sample only on/near contact; ballistic flight carries previous momentum.
        if (this.z[i] < 0.00005 || this.z[i] + this.vz[i] * dt < 0) {
          const energy = this.sampleEnergy(field, this.x[i], this.y[i]);
          this.localEnergy[i] = energy;
          excitation = Math.sqrt(Math.max(0, energy)) * activity * frequencyScale;
        }
        const grounded = this.z[i] <= 1e-7 && this.vz[i] === 0;
        if (grounded) {
          const speed = Math.hypot(this.vx[i], this.vy[i]);
          const remaining = speed > 0 ? Math.max(0, speed - rollingFriction) / speed : 0;
          this.vx[i] *= remaining; this.vy[i] *= remaining;
          // A roughness/lift-off threshold leaves quiet grains resting. The random
          // horizontal impulse is stronger where plate vibration is stronger;
          // accumulation emerges through longer residence in quiet regions.
          const launch = Math.max(0, excitation * 1.35 - 0.008);
          if (launch > 0.006) {
            this.sleeping[i] = 0; this.quietTime[i] = 0;
            this.vz[i] = Math.min(0.24, launch * (0.7 + this.random() * 0.6));
            this.vx[i] += (this.random() - 0.5) * excitation * 2.7;
            this.vy[i] += (this.random() - 0.5) * excitation * 2.7;
            impacts++;
          }
        } else if (!this.sleeping[i]) {
          this.vz[i] -= gravity * dt;
          this.vx[i] *= airDrag; this.vy[i] *= airDrag;
        }
        const speed = Math.hypot(this.vx[i], this.vy[i]);
        if (speed > maxSpeed) { this.vx[i] *= maxSpeed / speed; this.vy[i] *= maxSpeed / speed; }
        this.x[i] += this.vx[i] * dt;
        this.y[i] += this.vy[i] * dt;
        this.z[i] += this.vz[i] * dt;
        if (this.z[i] < 0) {
          const incoming = Math.min(0, this.vz[i]);
          const launch = Math.max(0, excitation * 1.35 - 0.008);
          let bounce = Math.max(-incoming * floorRestitution, Math.min(0.24, launch * (0.7 + this.random() * 0.6)));
          if (bounce < 0.009) bounce = 0;
          this.z[i] = 0;
          this.vz[i] = bounce;
          const horizontalSpeed = Math.hypot(this.vx[i], this.vy[i]);
          const loss = (0.25 + damping * 0.25) * (bounce - incoming);
          const remaining = horizontalSpeed > 0 ? Math.max(0, horizontalSpeed - loss) / horizontalSpeed : 0;
          this.vx[i] *= remaining; this.vy[i] *= remaining;
          if (launch > 0.006) {
            this.vx[i] += (this.random() - 0.5) * excitation * 2.7;
            this.vy[i] += (this.random() - 0.5) * excitation * 2.7;
          }
          impacts++;
        }
        this.walls(i);
      }
      this.resolveContacts(damping);
      let moving = false;
      for (let i = 0; i < this.count; i++) {
        this.walls(i);
        if (this.z[i] < 1e-7) this.supported[i] = 1;
        const speedSquared = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i];
        if (this.sleeping[i]) {
          if (!this.supported[i]) { this.sleeping[i] = 0; this.quietTime[i] = 0; }
          else { this.vx[i] = 0; this.vy[i] = 0; this.vz[i] = 0; }
        } else if (this.supported[i] && speedSquared < 0.000225) {
          this.quietTime[i] += dt;
          if (this.quietTime[i] > 0.28) { this.sleeping[i] = 1; this.vx[i] = 0; this.vy[i] = 0; this.vz[i] = 0; }
        } else this.quietTime[i] = 0;
        if (!this.sleeping[i]) moving = true;
      }
      this.lastPlateImpactCount = impacts;
      this.plateImpactCount += impacts;
      this.stepCount++;
      this.moving = moving;
    }

    writePositions(target) {
      if (!target || target.length < this.count * 4) throw new RangeError("Position buffer is too small.");
      for (let i = 0; i < this.count; i++) {
        const offset = i * 4;
        target[offset] = this.x[i]; target[offset + 1] = this.y[i]; target[offset + 2] = this.z[i]; target[offset + 3] = this.radius[i];
      }
      return target;
    }

    diagnostics(field = null) {
      let energy = 0, meanHeight = 0, meanSpeed = 0, maxHeight = 0, kineticEnergy = 0, sleeping = 0;
      for (let i = 0; i < this.count; i++) {
        if (field) energy += this.sampleEnergy(field, this.x[i], this.y[i]);
        else energy += this.localEnergy[i];
        const speedSquared = this.vx[i] * this.vx[i] + this.vy[i] * this.vy[i] + this.vz[i] * this.vz[i];
        meanHeight += this.z[i]; meanSpeed += Math.sqrt(speedSquared);
        maxHeight = Math.max(maxHeight, this.z[i]);
        kineticEnergy += speedSquared * 0.5 / this.inverseMass[i];
        if (this.sleeping[i]) sleeping++;
      }
      const divisor = this.count || 1;
      return { count: this.count, grainSize: this.grainSize, moving: this.moving, stepCount: this.stepCount,
        collisionCount: this.collisionCount, plateImpactCount: this.plateImpactCount,
        lastCollisionCount: this.lastCollisionCount, lastPlateImpactCount: this.lastPlateImpactCount,
        pairChecks: this.pairChecks, maxOverlap: this.maxOverlap,
        meanHeight: meanHeight / divisor, maxHeight, meanSpeed: meanSpeed / divisor,
        meanGrainEnergy: energy / divisor, kineticEnergy, sleepingCount: sleeping };
    }
  }
  globalThis.ResonanceSand = ResonanceSand;
})();
