/**
 * Pixel screen renderer approximating Rolo's ILI9341 320x240 game hemisphere.
 */
(function (global) {
  class RoloScreen {
    constructor(canvas) {
      this.cv = canvas;
      this.ctx = canvas.getContext("2d");
      this.w = canvas.width;
      this.h = canvas.height;
      this.t = 0;
      this.frame = 0;
      this.snap = null;
      this._blink = 0;
    }

    setState(snap) {
      this.snap = snap;
    }

    start() {
      const loop = () => {
        this.t += 0.05;
        this.frame++;
        this.draw();
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }

    draw() {
      const ctx = this.ctx;
      const s = this.snap;
      const mood = s ? s.mood : "idle";

      // CRT-ish background
      ctx.fillStyle = "#0b0f14";
      ctx.fillRect(0, 0, this.w, this.h);

      // soft ambient
      const g = ctx.createRadialGradient(160, 110, 10, 160, 120, 160);
      if (mood === "warn" || mood === "long") {
        g.addColorStop(0, "rgba(230,117,119,0.35)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      } else if (mood === "happy") {
        g.addColorStop(0, "rgba(156,220,206,0.4)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      } else if (mood === "break") {
        g.addColorStop(0, "rgba(247,219,136,0.35)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      } else {
        g.addColorStop(0, "rgba(188,117,202,0.25)");
        g.addColorStop(1, "rgba(0,0,0,0)");
      }
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.w, this.h);

      this.drawHeader(s);
      this.drawPet(mood, s);
      this.drawHUD(s);
      this.drawFooter(s);
    }

    drawHeader(s) {
      const ctx = this.ctx;
      ctx.fillStyle = "#9cdcce";
      ctx.font = "10px 'Press Start 2P', monospace";
      ctx.fillText("ROLO OS", 12, 18);
      ctx.fillStyle = "#f7db88";
      const lv = s ? `LV${s.level}` : "LV1";
      ctx.fillText(lv, 250, 18);

      // link bar
      ctx.fillStyle = "#1c2430";
      ctx.fillRect(12, 26, 296, 8);
      ctx.fillStyle = s && s.running ? "#3ecf8e" : "#e6b84d";
      const pw = s ? Math.max(8, (s.xp % (s.policy?.xpPerLevel || 100)) / (s.policy?.xpPerLevel || 100) * 296) : 40;
      ctx.fillRect(12, 26, pw, 8);
    }

    drawPet(mood, s) {
      const ctx = this.ctx;
      const bob = Math.sin(this.t) * 3;
      const cx = 160;
      const cy = 118 + bob;
      const shake = mood === "warn" ? Math.sin(this.t * 8) * 3 : 0;

      // body
      ctx.fillStyle = mood === "long" ? "#e67577" : mood === "break" ? "#f7db88" : "#9cdcce";
      this.roundBlob(cx + shake, cy, 54, 48);

      // ears / antenna
      ctx.fillStyle = "#bc75ca";
      ctx.beginPath();
      ctx.arc(cx - 28, cy - 42, 7, 0, Math.PI * 2);
      ctx.arc(cx + 28, cy - 42 + Math.sin(this.t * 2) * 2, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#f7db88";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - 20, cy - 20);
      ctx.lineTo(cx - 28, cy - 36);
      ctx.moveTo(cx + 20, cy - 20);
      ctx.lineTo(cx + 28, cy - 36);
      ctx.stroke();

      // eyes
      this._blink = (this._blink + 1) % 120;
      const eyeH = this._blink > 110 ? 2 : 10;
      ctx.fillStyle = "#1b1f24";
      ctx.fillRect(cx - 22, cy - 8, 10, eyeH);
      ctx.fillRect(cx + 8, cy - 8, 10, eyeH);
      if (eyeH > 2) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(cx - 19, cy - 6, 3, 3);
        ctx.fillRect(cx + 11, cy - 6, 3, 3);
      }

      // mouth
      ctx.strokeStyle = "#1b1f24";
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (mood === "warn" || mood === "long") {
        ctx.arc(cx, cy + 16, 8, Math.PI + 0.2, -0.2);
      } else if (mood === "happy") {
        ctx.arc(cx, cy + 10, 10, 0.15, Math.PI - 0.15);
      } else {
        ctx.moveTo(cx - 8, cy + 14);
        ctx.lineTo(cx + 8, cy + 14);
      }
      ctx.stroke();

      // side fins like pata arms
      ctx.fillStyle = "#7fb6e8";
      ctx.beginPath();
      ctx.ellipse(cx - 58, cy + 6, 16, 8, -0.4, 0, Math.PI * 2);
      ctx.ellipse(cx + 58, cy + 6, 16, 8, 0.4, 0, Math.PI * 2);
      ctx.fill();

      // status bubble
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(18, 168, 284, 34);
      ctx.fillStyle = "#fff";
      ctx.font = "9px 'Press Start 2P', monospace";
      const line = this.moodText(mood, s);
      ctx.fillText(line.slice(0, 28), 26, 189);
    }

    moodText(mood, s) {
      if (!s) return "BOOTING AGENT...";
      if (mood === "warn") return "BAD POSTURE!";
      if (mood === "long") return "LONG SIT BREAK";
      if (mood === "break") return "STRETCH TIME";
      if (mood === "happy") return "GOOD JOB +XP";
      if (s.running) return "FOCUS MODE";
      return "READY";
    }

    roundBlob(x, y, rx, ry) {
      const ctx = this.ctx;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      // pixel edge
      ctx.strokeStyle = "rgba(255,255,255,0.25)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    drawHUD(s) {
      if (!s) return;
      const ctx = this.ctx;
      ctx.font = "8px 'Press Start 2P', monospace";
      ctx.fillStyle = "#9cdcce";
      ctx.fillText(`P ${s.pitch.toFixed(0)}`, 12, 52);
      ctx.fillStyle = "#e67577";
      ctx.fillText(`R ${s.roll.toFixed(0)}`, 70, 52);
      ctx.fillStyle = "#f7db88";
      ctx.fillText(s.posture.slice(0, 10), 130, 52);
    }

    drawFooter(s) {
      const ctx = this.ctx;
      ctx.fillStyle = "#121820";
      ctx.fillRect(0, 220, 320, 20);
      ctx.fillStyle = "#bc75ca";
      ctx.font = "8px 'Press Start 2P', monospace";
      const hp = s ? Math.round(s.health) : 100;
      const fp = s ? Math.round(s.focus) : 100;
      ctx.fillText(`HP ${hp}  FOC ${fp}  XP ${s ? s.xp : 0}`, 12, 234);
    }
  }

  global.RoloScreen = RoloScreen;
})(window);