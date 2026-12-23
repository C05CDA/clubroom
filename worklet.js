class Room extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.engine = new WebAssembly.Instance(processorOptions).exports;
    this.buf = new Float32Array(this.engine.memory.buffer);
    this.port.onmessage = (e) => (this.settings = e.data);
  }
  process([input], [out]) {
    if (input.length && this.settings) {
      const n = input[0].length;
      this.buf.set(input[0]);
      this.buf.set(input[1] || input[0], 512);
      this.engine.process(n, ...this.settings);
      out[0].set(this.buf.subarray(0, n));
      out[1].set(this.buf.subarray(512, 512 + n));
    }
    return true;
  }
}
registerProcessor("room", Room);

// Each bank shares the same signal history. Never replace a live kernel.
class Binaural extends AudioWorkletProcessor {
  constructor({ processorOptions }) {
    super();
    this.dsp = new WebAssembly.Instance(processorOptions).exports;
    this.dsp.setup();
    this.samples = new Float32Array(this.dsp.memory.buffer);
    this.previous = new Float32Array(640);
    this.active = 0;
    this.lengths = [0, 0];
    this.fade = 0;
    this.port.onmessage = (e) => {
      this.next = e.data;
    };
  }
  process([input], [out]) {
    const { samples: s, dsp, previous } = this;
    if (!this.fade && !this.lengths[this.active] && !this.next?.length)
      return true;
    if (!this.fade && this.next) {
      let bank = this.active ^ 1;
      s.set(this.next, (4320000 + bank * 4200 * 512) / 4);
      this.lengths[bank] = this.next.length / 1050;
      this.next = null;
      this.fade = 8;
    }
    for (let ch = 0; ch < 2; ch++) {
      if (input.length) s.set(input[ch] || input[0], ch * 512);
      else s.fill(0, ch * 512, ch * 512 + 128);
    }
    dsp.analyze();
    dsp.render(this.active, this.lengths[this.active]);
    if (this.fade) {
      previous.set(s.subarray(0, 640));
      const target = this.active ^ 1;
      dsp.render(target, this.lengths[target]);
      for (let i = 0; i < 128; i++) {
        let t = 1 - (this.fade - i / 128) / 8;
        for (let k = i; k < 640; k += 512)
          s[k] = previous[k] * (1 - t) + s[k] * t;
      }
      if (!--this.fade) this.active = target;
    }
    out[0].set(s.subarray(0, 128));
    out[1].set(s.subarray(512, 640));
    return true;
  }
}
registerProcessor("binaural", Binaural);
