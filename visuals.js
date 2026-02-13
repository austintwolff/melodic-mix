export class CanvasBackground {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.particles = [];
    this.auroraOffset = 0;
    this.burstQueue = [];
    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    this.canvas.width = window.innerWidth;
    this.canvas.height = window.innerHeight;
  }

  start() {
    for (let i = 0; i < 60; i++) {
      this.particles.push(this._createParticle());
    }
    this._loop();
  }

  _createParticle(x, y, color) {
    return {
      x: x ?? Math.random() * this.canvas.width,
      y: y ?? Math.random() * this.canvas.height,
      vx: (Math.random() - 0.5) * 0.3,
      vy: -(Math.random() * 0.5 + 0.1),
      radius: Math.random() * 2 + 0.5,
      opacity: Math.random() * 0.4 + 0.1,
      color: color || '#ffffff',
      life: 1,
      decay: color ? 0.01 + Math.random() * 0.01 : 0,
    };
  }

  burst(x, y, color) {
    for (let i = 0; i < 15; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 2 + 0.5;
      const p = this._createParticle(x, y, color);
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed - 0.5;
      p.radius = Math.random() * 3 + 1;
      p.opacity = 0.7;
      this.particles.push(p);
    }
  }

  onBeat(beat) {
    if (beat % 4 === 0) {
      this.auroraOffset += 0.3;
    }
  }

  _loop() {
    this._draw();
    requestAnimationFrame(() => this._loop());
  }

  _draw() {
    const { ctx, canvas } = this;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    this.auroraOffset += 0.002;
    this._drawAurora(w, h);

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;

      if (p.decay > 0) {
        p.life -= p.decay;
        p.opacity *= 0.98;
      }

      if (p.life <= 0 || p.opacity < 0.01) {
        if (p.decay > 0) {
          this.particles.splice(i, 1);
        } else {
          p.x = Math.random() * w;
          p.y = h + 10;
          p.opacity = Math.random() * 0.4 + 0.1;
        }
        continue;
      }

      if (p.y < -10) {
        if (p.decay === 0) {
          p.y = h + 10;
          p.x = Math.random() * w;
        }
      }

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.opacity * p.life;
      ctx.fill();
    }

    ctx.globalAlpha = 1;
  }

  _drawAurora(w, h) {
    const { ctx } = this;
    const t = this.auroraOffset;

    for (let band = 0; band < 2; band++) {
      ctx.beginPath();
      ctx.moveTo(0, h);

      const yBase = h * (0.4 + band * 0.2);
      for (let x = 0; x <= w; x += 10) {
        const y = yBase + Math.sin(x * 0.003 + t + band * 2) * 60
                        + Math.sin(x * 0.007 + t * 1.3) * 30;
        ctx.lineTo(x, y);
      }

      ctx.lineTo(w, h);
      ctx.closePath();

      const colors = band === 0
        ? ['rgba(77, 150, 255, 0.03)', 'rgba(155, 114, 207, 0.01)']
        : ['rgba(78, 205, 196, 0.02)', 'rgba(114, 221, 247, 0.005)'];

      const grad = ctx.createLinearGradient(0, yBase - 80, 0, h);
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[1]);
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
}
