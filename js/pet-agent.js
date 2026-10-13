
/**
 * ROLO v4 — feed-data pet
 * Stage1: idle 7228 / good 7230-33 / bad 7234-41 / hearts→10 → 7248 → stage2
 * Stage2: up 7249-50 / idle 7251 / good 7252-55 / bad 7256-60 / gate 7262
 * Stage3: up 7263-64 / idle 7265 / good 7266-69 / bad 7270-75 / end
 */
(function (global) {
  const NEED = 10; // hearts to evolve

  class PetAgent {
    constructor() {
      this.power = false; // screen off
      this.stage = 1; // 1..3
      this.hearts = 0; // 0..10
      this.mode = "off"; // off | loading | idle | good | bad | levelup | evolve_gate | end | shutdown
      this.busy = false;
      this.finished = false;
      this.listeners = new Set();
      this._t = null;
      this.pGood = 0.85; // hidden random bias
    }

    on(fn) { this.listeners.add(fn); fn(this.snap()); }
    emit() {
      const s = this.snap();
      for (const f of this.listeners) f(s);
    }
    snap() {
      return {
        power: this.power,
        stage: this.stage,
        hearts: this.hearts,
        mode: this.mode,
        busy: this.busy,
        finished: this.finished,
        canFeed: this.power && !this.busy && this.mode !== "loading" && this.mode !== "shutdown" && this.mode !== "end",
      };
    }

    _wait(ms) {
      return new Promise((resolve) => {
        if (this._t) clearTimeout(this._t);
        this._t = setTimeout(resolve, ms);
      });
    }

    async powerToggle() {
      if (this.busy && this.mode !== "idle") return;
      if (!this.power) await this.boot();
      else await this.shutdown();
    }

    async boot() {
      if (this.busy) return;
      this.busy = true;
      this.power = true;
      this.mode = "loading";
      this.emit();
      // loading duration ~ boot frames * slow
      await this._wait(2800);
      this.mode = "idle";
      this.busy = false;
      this.emit();
    }

    async shutdown() {
      if (this.busy) return;
      this.busy = true;
      this.mode = "shutdown";
      this.emit();
      await this._wait(1800);
      this.power = false;
      this.mode = "off";
      this.busy = false;
      this.emit();
    }

    /** 喂食 = random day data from Pata */
    async feed() {
      if (!this.snap().canFeed) return null;
      this.busy = true;
      const good = Math.random() < this.pGood;
      if (good) {
        this.mode = "good";
        this.emit();
        await this._wait(this._animMs("good"));
        this.hearts = Math.min(NEED, this.hearts + 1);
        // return idle with new hearts
        this.mode = "idle";
        this.emit();
        if (this.hearts >= NEED) {
          await this._evolve();
        } else {
          this.busy = false;
          this.emit();
        }
        return { kind: "good", hearts: this.hearts, stage: this.stage };
      } else {
        this.mode = "bad";
        this.emit();
        await this._wait(this._animMs("bad"));
        this.hearts = Math.max(0, this.hearts - 1);
        this.mode = "idle";
        this.busy = false;
        this.emit();
        return { kind: "bad", hearts: this.hearts, stage: this.stage };
      }
    }

    _animMs(kind) {
      // approximate: frames * 380ms — renderer also slow
      const table = {
        good: { 1: 3200, 2: 4000, 3: 4000 },
        bad: { 1: 5200, 2: 4200, 3: 5600 },
      };
      return (table[kind] && table[kind][this.stage]) || 3600;
    }

    async _evolve() {
      // 10-heart gate on CURRENT stage art
      this.mode = "evolve_gate";
      this.emit();
      await this._wait(2200);

      if (this.stage >= 3) {
        // brief end beat, then soft-loop back to stage-1 initial form
        this.mode = "end";
        this.emit();
        await this._wait(2400);
        this.stage = 1;
        this.hearts = 0;
        this.finished = false;
        this.mode = "idle";
        this.busy = false;
        this.emit();
        return;
      }

      // next stage first, then play THAT stage's level-up strip (7249-50 / 7263-64)
      this.stage += 1;
      this.hearts = 0;
      this.mode = "levelup";
      this.emit();
      await this._wait(3200);

      this.mode = "idle";
      this.busy = false;
      this.emit();
    }
  }

  global.PetAgent = PetAgent;
})(window);
