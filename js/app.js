(function () {
  const agent = new RoloAgent();
  const screen = new RoloScreen(document.getElementById("rolo-screen"));
  const sim = new PostureSimulator(agent);
  const serial = new SerialBridge(agent, (ok) => {
    document.getElementById("link-dot").className = "link-dot " + (ok ? "on" : "off");
    document.getElementById("link-text").textContent = ok ? "UART" : "SIM";
    logEvent(ok ? "串口已连接，接收 Pata 姿态流" : "串口断开");
  });

  screen.start();

  const $ = (id) => document.getElementById(id);
  const decisionLog = $("decision-log");
  const eventLog = $("event-log");

  function logEvent(msg) {
    const div = document.createElement("div");
    const t = new Date();
    const ts = t.toTimeString().slice(0, 8);
    div.innerHTML = `<span class="t">${ts}</span>${msg}`;
    eventLog.prepend(div);
  }

  function render(s) {
    screen.setState(s);
    $("agent-mood").textContent =
      s.mood === "warn" ? "🙀" :
      s.mood === "long" ? "😫" :
      s.mood === "break" ? "🧘" :
      s.mood === "happy" ? "😸" :
      s.running ? "🙂" : "😴";
    $("agent-title").textContent =
      s.posture === "BREAK" ? "休息模式" :
      s.posture === "INSTANT_ERROR" ? "姿态纠偏" :
      s.posture === "LONG_SITTING" ? "久坐干预" :
      s.running ? "养成运行中" : "待机";
    $("agent-subtitle").textContent = s.policy.name + " · " + s.policy.tone;
    $("m-posture").textContent = s.posture;
    $("m-pitch").textContent = s.pitch.toFixed(1) + "°";
    $("m-roll").textContent = s.roll.toFixed(1) + "°";
    $("m-streak").textContent = Math.round(s.correctMs / 1000) + "s";
    $("xp-label").textContent = s.xp.toFixed(0);
    $("focus-label").textContent = Math.round(s.focus) + "%";
    $("health-label").textContent = Math.round(s.health) + "%";
    $("xp-bar").style.width = (s.levelProgress * 100) + "%";
    $("focus-bar").style.width = s.focus + "%";
    $("health-bar").style.width = s.health + "%";
    $("pet-level").textContent = `Lv.${s.level} ROLO`;
    decisionLog.textContent = s.lastDecision;

    // habits
    const sit5 = s.correctMs >= 5 * 60 * 1000;
    const noSlouch = s.running && s.badCount <= 2;
    const break1 = s.breakDone;
    document.querySelectorAll("#habit-list li").forEach((li) => {
      const id = li.getAttribute("data-id");
      const done = (id === "sit5" && sit5) || (id === "no-slouch" && noSlouch && s.correctMs > 3000) || (id === "break1" && break1);
      li.classList.toggle("done", !!done);
    });
  }

  agent.onChange(render);
  render(agent.snapshot());

  $("btn-demo").addEventListener("click", () => {
    agent.start();
    logEvent("智能体会话启动（Rolo 屏开始执行养成策略）");
  });

  $("btn-vibe").addEventListener("click", () => {
    const text = $("vibe-input").value;
    agent.compileVibe(text);
    // sync sit slider if policy longSit changed to seconds range for demo
    const sec = Math.round(agent.policy.longSitMs / 1000);
    if (sec >= 5 && sec <= 60) {
      $("sit-slider").value = String(sec);
      $("sit-val").textContent = String(sec);
    }
    logEvent("Vibe 编译完成 → 策略已热更新");
  });

  $("btn-vibe-reset").addEventListener("click", () => {
    agent.resetPolicy();
    $("vibe-input").value = "";
    $("sit-slider").value = "10";
    $("sit-val").textContent = "10";
    logEvent("策略重置为默认 Pata&Rolo 映射");
  });

  document.querySelectorAll(".sim-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = btn.getAttribute("data-action");
      if (!agent.state.running) agent.start();
      if (a === "good") {
        $("pitch-slider").value = "0";
        $("roll-slider").value = "0";
        $("pitch-val").textContent = "0";
        $("roll-val").textContent = "0";
        sim.setPitch(0); sim.setRoll(0);
        agent.applyPosture("CORRECT", "button");
        logEvent("模拟正确坐姿");
      } else if (a === "bad") {
        $("pitch-slider").value = "24";
        $("pitch-val").textContent = "24";
        sim.setPitch(24);
        agent.applyPosture("INSTANT_ERROR", "button");
        logEvent("模拟歪坐 → 尾巴戳1下映射");
      } else if (a === "long") {
        agent.forceLongSit();
        logEvent("模拟久坐 → 节奏戳4下 + 休息模式");
      } else if (a === "recover") {
        $("pitch-slider").value = "0";
        $("roll-slider").value = "0";
        $("pitch-val").textContent = "0";
        $("roll-val").textContent = "0";
        sim.setPitch(0); sim.setRoll(0);
        agent.forceRecover();
        logEvent("恢复 + 触角正反馈映射");
      }
    });
  });

  $("pitch-slider").addEventListener("input", (e) => {
    $("pitch-val").textContent = e.target.value;
    if (!agent.state.running) agent.start();
    sim.setPitch(e.target.value);
  });
  $("roll-slider").addEventListener("input", (e) => {
    $("roll-val").textContent = e.target.value;
    if (!agent.state.running) agent.start();
    sim.setRoll(e.target.value);
  });
  $("sit-slider").addEventListener("input", (e) => {
    $("sit-val").textContent = e.target.value;
    agent.policy.longSitMs = Number(e.target.value) * 1000;
    logEvent(`久坐阈值改为 ${e.target.value}s（演示）`);
  });

  $("btn-serial").addEventListener("click", async () => {
    try {
      await serial.connect();
      agent.start();
      logEvent("Web Serial 已连接");
    } catch (err) {
      logEvent("串口连接失败: " + err.message);
      alert(err.message);
    }
  });

  let last = performance.now();
  function frame(now) {
    const dt = now - last;
    last = now;
    sim.tick(dt);
    agent.tick(dt);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  logEvent("Rolo Agent 就绪 · Vibe Coding 架构演示");
})();