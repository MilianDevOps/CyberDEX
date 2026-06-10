// hack.js
// ----------------------------------------------------------------------------
// The "signal lock" breach minigame. A cursor sweeps a track; the player must
// lock it inside the green band. Three good locks = node breached. The band
// shrinks and the cursor speeds up each round for escalating tension.
// Promise resolves with { success, hits }.
// ----------------------------------------------------------------------------

export class HackGame {
  constructor() {
    this.el = document.getElementById("hack");
    this.track = document.getElementById("hack-track");
    this.zone = document.getElementById("hack-zone");
    this.cursor = document.getElementById("hack-cursor");
    this.pips = document.getElementById("hack-pips");
    this.sub = document.getElementById("hack-sub");
    this.abortBtn = document.getElementById("hack-abort");

    this.active = false;
    this.raf = null;

    this._onKey = (e) => {
      if (!this.active) return;
      if (e.code === "Space") {
        e.preventDefault();
        this._attempt();
      }
    };
    this._onClick = () => this.active && this._attempt();
  }

  // returns a Promise<{success:boolean, hits:number}>
  start(nodeName, rounds = 3) {
    return new Promise((resolve) => {
      this._resolve = resolve;
      this.rounds = rounds;
      this.round = 0;
      this.hits = 0;
      this.sub.textContent = `Breaching ${nodeName} — lock the signal inside the green band`;

      this.el.classList.remove("hidden");
      this.active = true;

      document.addEventListener("keydown", this._onKey);
      this.track.addEventListener("click", this._onClick);
      this.abortBtn.onclick = () => this._finish(false);

      this._renderPips();
      this._setupRound();
      this._loop();
    });
  }

  _setupRound() {
    const trackW = this.track.clientWidth || 500;
    // band shrinks each round; cursor gets faster
    const bandW = Math.max(54 - this.round * 12, 26);
    const bandX = 30 + Math.random() * (trackW - 60 - bandW);

    this.zone.style.width = bandW + "px";
    this.zone.style.left = bandX + "px";

    this.bandMin = bandX;
    this.bandMax = bandX + bandW;
    this.trackW = trackW;

    this.cursorX = 0;
    this.dir = 1;
    this.speed = 320 + this.round * 130; // px/sec
    this.last = performance.now();
  }

  _renderPips() {
    this.pips.innerHTML = "";
    for (let i = 0; i < this.rounds; i++) {
      const p = document.createElement("div");
      p.className = "pip";
      this.pips.appendChild(p);
    }
  }

  _loop() {
    if (!this.active) return;
    const now = performance.now();
    const dt = (now - this.last) / 1000;
    this.last = now;

    this.cursorX += this.dir * this.speed * dt;
    if (this.cursorX <= 0) {
      this.cursorX = 0;
      this.dir = 1;
    } else if (this.cursorX >= this.trackW - 4) {
      this.cursorX = this.trackW - 4;
      this.dir = -1;
    }
    this.cursor.style.left = this.cursorX + "px";

    this.raf = requestAnimationFrame(() => this._loop());
  }

  _attempt() {
    const c = this.cursorX + 2;
    const good = c >= this.bandMin && c <= this.bandMax;

    // flash the band
    this.zone.style.background = good
      ? "rgba(43,255,136,0.6)"
      : "rgba(255,59,92,0.5)";
    setTimeout(() => {
      this.zone.style.background = "rgba(43,255,136,0.3)";
    }, 120);

    if (good) this.hits++;

    // mark pip
    const pip = this.pips.children[this.round];
    if (pip) pip.classList.add(good ? "ok" : "bad");

    this.round++;
    if (this.round >= this.rounds) {
      // breach succeeds if the player lands at least rounds-1 locks
      const success = this.hits >= this.rounds - 1;
      setTimeout(() => this._finish(success), 260);
    } else {
      setTimeout(() => this._setupRound(), 160);
    }
  }

  _finish(success) {
    if (!this.active) return;
    this.active = false;
    cancelAnimationFrame(this.raf);
    document.removeEventListener("keydown", this._onKey);
    this.track.removeEventListener("click", this._onClick);
    this.el.classList.add("hidden");
    this._resolve?.({ success, hits: this.hits });
  }
}
