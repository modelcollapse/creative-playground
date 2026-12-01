class RelationshipsAnalysis extends AudioWorkletProcessor {
  constructor() {
    super();
    this.stride = Math.max(1, Math.floor(sampleRate / 16000));
    this.rate = sampleRate / this.stride;
    this.capacity = Math.max(4096, Math.ceil(this.rate * 0.18));
    this.buffers = Array.from({ length: 4 }, () => new Float32Array(this.capacity));
    this.position = 0;
    this.filled = 0;
    this.sampleCount = 0;
    this.elapsed = 0;
    this.serial = 0;
    this.revision = 0;
    this.warmup = 0;
    this.port.onmessage = ({ data }) => {
      if (data.type !== "reset") return;
      this.position = 0;
      this.filled = 0;
      this.elapsed = 0;
      this.revision = data.revision;
      this.warmup = Math.ceil(sampleRate * 0.025);
    };
  }

  process(inputs, outputs) {
    const input = inputs[0];
    // The analysis tap is connected to the graph only to keep it processing.
    // Its speaker output is always silent; the audible mix has its own route.
    for (const channel of outputs[0]) channel.fill(0);
    if (!input || input.length < 4) return true;
    const length = input[0].length;
    for (let i = 0; i < length; i++) {
      if (this.warmup > 0) { this.warmup--; continue; }
      if (this.sampleCount++ % this.stride) continue;
      for (let channel = 0; channel < 4; channel++) {
        this.buffers[channel][this.position] = input[channel][i] || 0;
      }
      this.position = (this.position + 1) % this.capacity;
      this.filled = Math.min(this.filled + 1, this.capacity);
    }
    this.elapsed += length;
    if (this.filled < this.capacity || this.elapsed < sampleRate / 20) return true;
    this.elapsed = 0;
    const arrays = this.buffers.map(buffer => {
      const ordered = new Float32Array(this.capacity);
      ordered.set(buffer.subarray(this.position));
      ordered.set(buffer.subarray(0, this.position), this.capacity - this.position);
      return ordered;
    });
    const recent = Math.min(this.capacity, Math.round(this.rate * 0.025));
    let squareSum = 0;
    for (let i = this.capacity - recent; i < this.capacity; i++) squareSum += arrays[3][i] ** 2;
    this.port.postMessage({
      x: arrays[0], y: arrays[1], reference: arrays[2], sum: arrays[3],
      sampleRate: this.rate, rms: Math.sqrt(squareSum / recent),
      serial: ++this.serial, revision: this.revision, time: currentTime
    }, arrays.map(array => array.buffer));
    return true;
  }
}
registerProcessor("relationships-analysis", RelationshipsAnalysis);
