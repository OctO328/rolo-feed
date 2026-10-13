
(function (global) {
  class PetRenderer {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = canvas.width;
      this.h = canvas.height;
      this.m = window.ROLO_MANIFEST;
      this.cache = new Map();
      this.state = null;
      this.framei = 0;
      this.ms = 380;
      this.acc = 0;
      this.prev = 0;
      this.key = "";
      this.seq = [];
    }

    async load() {
      this.m = window.ROLO_MANIFEST;
      const paths = new Set();
      const add = (arr) => (arr || []).forEach((p) => paths.add(p));
      add(this.m.loading.boot);
      add(this.m.loading.shutdown);
      Object.values(this.m.stages).forEach((st) => {
        Object.values(st.idle_hearts || {}).forEach(add);
        add(st.good); add(st.bad); add(st.levelup);
        add(st.evolve_gate); add(st.end);
      });
      await Promise.all(
        [...paths].map(
          (p) =>
            new Promise((res) => {
              const img = new Image();
              img.onload = () => { this.cache.set(p, img); res(); };
              img.onerror = () => res();
              img.src = "./assets/v4/" + p;
            })
        )
      );
    }

    setState(s) {
      const key = [s.mode, s.stage, s.hearts, s.power].join(":");
      if (key !== this.key) {
        this.key = key;
        this.framei = 0;
        this.acc = 0;
        this.seq = this.resolveSeq(s);
      }
      this.state = s;
    }

    resolveSeq(s) {
      if (!s.power || s.mode === "off") return [];
      if (s.mode === "loading") return this.m.loading.boot || [];
      if (s.mode === "shutdown") return this.m.loading.shutdown || [];
      const st = this.m.stages[String(s.stage)];
      if (!st) return [];
      if (s.mode === "good") return st.good || [];
      if (s.mode === "bad") return st.bad || [];
      if (s.mode === "levelup") return st.levelup || [];
      if (s.mode === "evolve_gate") return st.evolve_gate || [];
      if (s.mode === "end") return st.end || st.idle_hearts["10"] || [];
      // idle with hearts
      const h = String(Math.max(0, Math.min(10, s.hearts|0)));
      return (st.idle_hearts && (st.idle_hearts[h] || st.idle_hearts["0"])) || [];
    }

    start() {
      const loop = (now) => {
        if (!this.prev) this.prev = now;
        const dt = now - this.prev;
        this.prev = now;
        this.acc += dt;
        if (this.acc >= this.ms) {
          this.acc = 0;
          if (this.seq.length) this.framei++;
        }
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      const s = this.state || { power: false, mode: "off" };

      if (!s.power || s.mode === "off") {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, this.w, this.h);
        // tiny standby pixel
        ctx.fillStyle = "#222";
        ctx.fillRect(this.w/2 - 2, this.h/2 - 2, 4, 4);
        return;
      }

      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, this.w, this.h);

      if (!this.seq.length) {
        // fallback: stage1 initial idle instead of ellipsis
        const fb = (this.m.stages && this.m.stages["1"] && this.m.stages["1"].idle_hearts && this.m.stages["1"].idle_hearts["0"]) || [];
        if (fb.length) this.seq = fb;
        else {
          ctx.fillStyle = "#fff";
          ctx.fillRect(0, 0, this.w, this.h);
          return;
        }
      }

      const path = this.seq[this.framei % this.seq.length];
      const img = this.cache.get(path);
      if (!img) return;

      // integer scale
      let scale = Math.floor(Math.min(300 / img.width, 200 / img.height));
      if (scale < 1) scale = 1;
      // loading bars are wide-ish — fit nicely
      if (s.mode === "loading" || s.mode === "shutdown") {
        scale = Math.floor(Math.min(280 / img.width, 160 / img.height));
        if (scale < 1) scale = 1;
      }
      const w = img.width * scale;
      const h = img.height * scale;
      const x = Math.floor((this.w - w) / 2);
      const y = Math.floor((this.h - h) / 2);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(img, x, y, w, h);
    }
  }

  global.PetRenderer = PetRenderer;
})(window);
