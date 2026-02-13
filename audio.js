export class AudioEngine {
  constructor() {
    this.ctx = null;
  }
  async init() {
    this.ctx = new AudioContext();
    console.log('AudioEngine initialized');
  }
}
