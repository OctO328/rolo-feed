/**
 * Optional Web Serial bridge.
 * Expects lines like: P:12.3,R:-4.1,GOOD
 */
(function (global) {
  class SerialBridge {
    constructor(agent, onStatus) {
      this.agent = agent;
      this.onStatus = onStatus || (() => {});
      this.port = null;
      this.reader = null;
      this.buffer = "";
    }

    supported() {
      return "serial" in navigator;
    }

    async connect() {
      if (!this.supported()) throw new Error("当前浏览器不支持 Web Serial（请用 Chromium 桌面版）");
      this.port = await navigator.serial.requestPort();
      await this.port.open({ baudRate: 115200 });
      this.onStatus(true);
      this.readLoop();
    }

    async readLoop() {
      const decoder = new TextDecoderStream();
      this.port.readable.pipeTo(decoder.writable);
      this.reader = decoder.readable.getReader();
      while (true) {
        const { value, done } = await this.reader.read();
        if (done) break;
        this.buffer += value;
        let idx;
        while ((idx = this.buffer.indexOf("\n")) >= 0) {
          const line = this.buffer.slice(0, idx).trim();
          this.buffer = this.buffer.slice(idx + 1);
          this.handleLine(line);
        }
      }
    }

    handleLine(line) {
      // P:12.3,R:-4.1,GOOD|BAD
      const m = line.match(/P:([-\d.]+),R:([-\d.]+),(GOOD|BAD)/i);
      if (!m) return;
      const pitch = parseFloat(m[1]);
      const roll = parseFloat(m[2]);
      const bad = m[3].toUpperCase() === "BAD";
      this.agent.state.running = true;
      this.agent.setAngles(pitch, roll, "serial");
      if (bad) this.agent.applyPosture("INSTANT_ERROR", "serial");
    }
  }

  global.SerialBridge = SerialBridge;
})(window);