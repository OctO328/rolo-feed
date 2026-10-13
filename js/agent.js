/**
 * Rolo Agent Runtime
 * Vibe Coding architecture layer:
 *   natural-language vibe  ->  compiled policy  ->  decisions on posture events
 * This is NOT a "coding companion persona"; it is the product brain on Rolo's screen.
 */
(function (global) {
  const DEFAULT_POLICY = {
    name: "default-pata-rolo",
    pitchThreshold: 15,
    rollThreshold: 20,
    longSitMs: 10_000, // demo default; production 15min
    badPenalty: 8,
    longPenalty: 18,
    goodRewardXp: 4,
    goodRewardFocus: 1,
    recoverBonusXp: 12,
    tone: "gentle-kid",
    labels: {
      bad: "坐直一点点，尾巴轻戳提醒",
      long: "坐太久啦，起来活动一下",
      good: "姿势很棒，触角给你加油",
      recover: "恢复啦，正反馈启动",
      break: "休息模式：伸展 20 秒",
    },
    xpPerLevel: 100,
    softMode: false,
  };

  function clamp(n, a, b) {
    return Math.max(a, Math.min(b, n));
  }

  class RoloAgent {
    constructor() {
      this.policy = { ...DEFAULT_POLICY, labels: { ...DEFAULT_POLICY.labels } };
      this.state = {
        running: false,
        posture: "CORRECT",
        pitch: 0,
        roll: 0,
        xp: 0,
        focus: 100,
        health: 100,
        correctMs: 0,
        badCount: 0,
        breakDone: false,
        level: 1,
        lastDecision: "策略已加载：对应 Pata 三类反馈 + Rolo 养成。",
        mood: "idle",
        breakUntil: 0,
      };
      this.listeners = new Set();
      this._lastTs = performance.now();
    }

    onChange(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }

    emit() {
      for (const fn of this.listeners) fn(this.snapshot());
    }

    snapshot() {
      return {
        policy: { ...this.policy, labels: { ...this.policy.labels } },
        ...this.state,
        levelProgress: (this.state.xp % this.policy.xpPerLevel) / this.policy.xpPerLevel,
      };
    }

    start() {
      this.state.running = true;
      this.state.mood = "focus";
      this.state.lastDecision = "会话开始：Agent 在 Rolo 屏上接管养成闭环。";
      this.emit();
    }

    resetPolicy() {
      this.policy = { ...DEFAULT_POLICY, labels: { ...DEFAULT_POLICY.labels } };
      this.state.lastDecision = "已恢复默认策略（对齐原设计阈值与反馈强度）。";
      this.emit();
    }

    /**
     * Lightweight vibe compiler: parse natural language into policy knobs.
     * In a full stack this would call an LLM; here rules keep it offline-runnable.
     */
    compileVibe(text) {
      const raw = String(text || "").trim();
      if (!raw) {
        this.state.lastDecision = "空 vibe，未修改策略。";
        this.emit();
        return this.policy;
      }

      const p = { ...this.policy, labels: { ...this.policy.labels } };
      const notes = [];

      const minMatch = raw.match(/(\d+)\s*分/);
      const secMatch = raw.match(/(\d+)\s*秒/);
      if (minMatch) {
        p.longSitMs = Number(minMatch[1]) * 60_000;
        notes.push(`久坐阈值=${minMatch[1]}分钟`);
      } else if (secMatch) {
        p.longSitMs = Number(secMatch[1]) * 1000;
        notes.push(`久坐阈值=${secMatch[1]}秒(演示)`);
      }

      if (/温柔|温和|轻|小孩|儿童|友好/.test(raw)) {
        p.tone = "gentle-kid";
        p.badPenalty = 5;
        p.longPenalty = 12;
        p.softMode = true;
        p.labels.bad = "轻轻提醒：肩膀打开，眼睛平视";
        p.labels.long = "休息一下会更有精神哦";
        notes.push("语气=儿童向温柔", "惩罚减弱");
      }
      if (/严格|强硬|军训|狠/.test(raw)) {
        p.tone = "strict";
        p.badPenalty = 14;
        p.longPenalty = 28;
        p.softMode = false;
        p.labels.bad = "姿态偏差，立即回正";
        p.labels.long = "强制休息，禁止继续久坐";
        notes.push("语气=严格", "惩罚增强");
      }
      if (/升级快|成长快|奖励多/.test(raw)) {
        p.goodRewardXp = 10;
        p.recoverBonusXp = 22;
        p.xpPerLevel = 80;
        notes.push("养成加速");
      }
      if (/升级慢|难升级/.test(raw)) {
        p.goodRewardXp = 2;
        p.xpPerLevel = 150;
        notes.push("养成减速");
      }
      if (/程序员|开发|代码梗/.test(raw)) {
        p.labels.good = "build passed：坐姿稳定";
        p.labels.bad = "lint error：脊柱未对齐";
        p.labels.long = "CI timeout：该站起来 deploy 血液了";
        p.labels.recover = "hotfix 成功，姿势回绿";
        notes.push("文案=开发者梗（仅文案层）");
      }
      if (/pitch\s*[<=：:]\s*(\d+)/i.test(raw)) {
        p.pitchThreshold = Number(raw.match(/pitch\s*[<=：:]\s*(\d+)/i)[1]);
        notes.push(`pitch阈值=${p.pitchThreshold}`);
      }
      if (/roll\s*[<=：:]\s*(\d+)/i.test(raw)) {
        p.rollThreshold = Number(raw.match(/roll\s*[<=：:]\s*(\d+)/i)[1]);
        notes.push(`roll阈值=${p.rollThreshold}`);
      }

      // Always keep a free-form summary line for the decision panel
      p.name = "vibe-" + Date.now().toString(36);
      this.policy = p;
      this.state.lastDecision =
        "Vibe 已编译为策略\n" +
        (notes.length ? notes.map((n) => "· " + n).join("\n") : "· 保留默认数值，仅记录意图") +
        "\n意图原文: " + raw.slice(0, 80);
      this.emit();
      return this.policy;
    }

    setAngles(pitch, roll, source = "sim") {
      this.state.pitch = pitch;
      this.state.roll = roll;
      const bad =
        Math.abs(pitch) > this.policy.pitchThreshold ||
        Math.abs(roll) > this.policy.rollThreshold;
      if (!this.state.running) {
        this.emit();
        return;
      }
      if (Date.now() < this.state.breakUntil) {
        this.state.posture = "BREAK";
        this.state.mood = "break";
        this.emit();
        return;
      }
      if (bad) this.applyPosture("INSTANT_ERROR", source);
      else this.applyPosture("CORRECT", source);
    }

    applyPosture(next, source = "sim") {
      if (!this.state.running && source !== "force") return;
      const prev = this.state.posture;
      this.state.posture = next;

      if (next === "INSTANT_ERROR") {
        this.state.mood = "warn";
        this.state.health = clamp(this.state.health - this.policy.badPenalty * 0.35, 0, 100);
        this.state.focus = clamp(this.state.focus - 4, 0, 100);
        this.state.badCount += 1;
        this.state.correctMs = 0;
        this.state.lastDecision =
          `决策: 负反馈\n硬件映射: 尾巴戳1下\n文案: ${this.policy.labels.bad}\nsource=${source}`;
      } else if (next === "LONG_SITTING") {
        this.state.mood = "long";
        this.state.health = clamp(this.state.health - this.policy.longPenalty * 0.4, 0, 100);
        this.state.focus = clamp(this.state.focus - 12, 0, 100);
        this.state.correctMs = 0;
        this.state.breakUntil = Date.now() + 20_000;
        this.state.breakDone = true;
        this.state.lastDecision =
          `决策: 久坐增强反馈\n硬件映射: 尾巴节奏戳4下\n进入休息 20s\n文案: ${this.policy.labels.long}`;
      } else if (next === "CORRECT") {
        this.state.mood = "happy";
        if (prev !== "CORRECT") {
          this.gainXp(this.policy.recoverBonusXp);
          this.state.health = clamp(this.state.health + 6, 0, 100);
          this.state.lastDecision =
            `决策: 正反馈\n硬件映射: 触角前后摆动\n文案: ${this.policy.labels.recover}`;
        }
      } else if (next === "RECOVER") {
        this.state.posture = "CORRECT";
        this.state.mood = "happy";
        this.gainXp(this.policy.recoverBonusXp);
        this.state.health = clamp(this.state.health + 10, 0, 100);
        this.state.focus = clamp(this.state.focus + 8, 0, 100);
        this.state.lastDecision =
          `决策: 恢复奖励\n硬件映射: 触角正反馈\n文案: ${this.policy.labels.good}`;
      }

      this.emit();
    }

    forceLongSit() {
      this.state.running = true;
      this.applyPosture("LONG_SITTING", "force");
    }

    forceRecover() {
      this.state.running = true;
      this.state.breakUntil = 0;
      this.applyPosture("RECOVER", "force");
    }

    gainXp(n) {
      this.state.xp += n;
      this.state.level = 1 + Math.floor(this.state.xp / this.policy.xpPerLevel);
    }

    tick(dtMs) {
      if (!this.state.running) return;
      if (Date.now() < this.state.breakUntil) {
        this.state.posture = "BREAK";
        this.state.mood = "break";
        this.state.lastDecision = this.policy.labels.break + `\n剩余 ${Math.ceil((this.state.breakUntil - Date.now()) / 1000)}s`;
        this.emit();
        return;
      }

      if (this.state.posture === "CORRECT") {
        this.state.correctMs += dtMs;
        // passive reward while holding good posture
        if (Math.random() < dtMs / 1000) {
          this.gainXp(this.policy.goodRewardXp * 0.15);
          this.state.focus = clamp(this.state.focus + this.policy.goodRewardFocus * 0.2, 0, 100);
          this.state.health = clamp(this.state.health + 0.05, 0, 100);
        }
      } else if (this.state.posture === "INSTANT_ERROR") {
        this.state.health = clamp(this.state.health - dtMs * 0.002, 0, 100);
      }

      this.emit();
    }
  }

  global.RoloAgent = RoloAgent;
  global.ROLO_DEFAULT_POLICY = DEFAULT_POLICY;
})(window);