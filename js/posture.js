/**
 * Mirrors Pata firmware posture state machine for the browser simulator.
 */
(function (global) {
  class PostureSimulator {
    constructor(agent) {
      this.agent = agent;
      this.pitch = 0;
      this.roll = 0;
      this.staticMs = 0;
      this.enabled = true;
    }

    setPitch(v) { this.pitch = Number(v); this.push(); }
    setRoll(v) { this.roll = Number(v); this.push(); }

    push() {
      this.agent.setAngles(this.pitch, this.roll, "sim");
    }

    tick(dt) {
      if (!this.enabled || !this.agent.state.running) return;
      const p = this.agent.policy;
      const bad = Math.abs(this.pitch) > p.pitchThreshold || Math.abs(this.roll) > p.rollThreshold;
      const isStatic = Math.abs(this.pitch) < 2 && Math.abs(this.roll) < 2;
      if (isStatic && !bad) {
        this.staticMs += dt;
        if (this.staticMs >= p.longSitMs) {
          this.staticMs = 0;
          this.agent.forceLongSit();
        }
      } else if (bad) {
        this.staticMs = 0;
      } else {
        // moving a little resets long-sit accumulation slowly
        this.staticMs = Math.max(0, this.staticMs - dt * 0.2);
      }
    }
  }

  global.PostureSimulator = PostureSimulator;
})(window);