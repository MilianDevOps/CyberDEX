// main.js
// ----------------------------------------------------------------------------
// CyberDEX // Ghost Protocol — entry point and game loop.
//
// A self-contained, browser-native 3D cyberpunk puzzle game. Breach five data
// nodes, dodge the black ICE, drain the vault. The "crypto" layer ($DEX wallet)
// is simulated locally — fully migrated off the Canto blockchain.
// ----------------------------------------------------------------------------
import * as THREE from "three";
import { buildWorld, WORLD } from "./world.js";
import { Player } from "./player.js";
import { spawnSentinels } from "./sentinels.js";
import { HackGame } from "./hack.js";
import { Wallet, TOKEN_SYMBOL } from "./wallet.js";
import { UI } from "./ui.js";

const TOTAL_SHARDS = 5;
const INTERACT_RANGE = 4.5;
const TOKEN_RANGE = 2.2;
const SENTINEL_HIT = 1.6;
const DRAIN_PER_SEC = 14; // integrity drained per second of ICE contact

class Game {
  constructor() {
    this.ui = new UI();
    this.wallet = new Wallet();
    this.hackGame = new HackGame();

    this.state = "menu"; // menu | playing | paused | hacking | end
    this.clock = new THREE.Clock();
    this.t = 0;

    this._initThree();
    this._initWorld();
    this._initEvents();

    this.ui.overlay("loading", false);
    this.ui.setWallet(this.wallet.short(), this.wallet.balance);
    this.ui.el.walletNote.textContent =
      `Wallet ${this.wallet.short()} • lifetime balance ${this.wallet.balance.toLocaleString()} ${TOKEN_SYMBOL}` +
      (this.wallet.bestRun ? ` • best run ${this.wallet.bestRun.toLocaleString()}` : "");

    this._loop();
  }

  _initThree() {
    this.canvas = document.getElementById("game");
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      72,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );

    this.player = new Player(this.camera, this.canvas);

    window.addEventListener("resize", () => this._onResize());
  }

  _initWorld() {
    // clear any previous run's objects
    if (this.worldRoot) this.scene.remove(this.worldRoot);

    const built = buildWorld(this.scene);
    this.worldRoot = built.root;
    this.colliders = built.colliders;
    this.nodes = built.nodes;
    this.tokens = built.tokens;
    this.vault = built.vault;
    // sentinels join the world root so they tear down with everything else
    this.sentinels = spawnSentinels(this.worldRoot, built.sentinelSpawns);

    this.player.setColliders(this.colliders);
    this.player.reset();

    this.shards = 0;
    this.integrity = 1;
    this.won = false;
    this.wallet.resetRun();

    this.ui.setShards(0, TOTAL_SHARDS);
    this.ui.setIntegrity(1);
    this.ui.setBalance(this.wallet.balance);
    this.ui.setObjective(`Breach ${TOTAL_SHARDS} data nodes`);
  }

  // Rebuild the world for a fresh run (after win/lose/abort).
  _resetWorld() {
    // _initWorld() removes the previous root group wholesale.
    this._initWorld();
  }

  _initEvents() {
    document.getElementById("btn-start").onclick = () => this.start();
    document.getElementById("btn-resume").onclick = () => this.resume();
    document.getElementById("btn-reset").onclick = () => this.abort();
    document.getElementById("btn-again").onclick = () => {
      this.ui.overlay("end", false);
      this._resetWorld();
      this.start();
    };

    document.addEventListener("keydown", (e) => {
      if (e.code === "Escape") return; // pointer lock handles this implicitly
      if (this.state !== "playing") return;
      if (e.code === "KeyE") this._interact();
    });

    // Pointer lock drives pause/resume.
    document.addEventListener("pointerlockchange", () => {
      if (this.state === "playing" && !this.player.locked) {
        this.pause();
      }
    });

    // Fallback: if a programmatic re-lock (e.g. after a hack) didn't take,
    // a click on the canvas re-acquires the lock without forcing a pause.
    this.canvas.addEventListener("mousedown", () => {
      if (this.state === "playing" && !this.player.locked) this.player.lock();
    });
  }

  start() {
    this.ui.overlay("menu", false);
    this.ui.overlay("end", false);
    this.ui.overlay("pause", false);
    this.ui.showHUD(true);
    this.state = "playing";
    this.player.enabled = true;
    this.player.lock();
    this.ui.toast("Jacked in. Breach the nodes.");
  }

  pause() {
    if (this.state !== "playing") return;
    this.state = "paused";
    this.player.enabled = false;
    this.ui.overlay("pause", true);
    this.ui.prompt(null);
  }

  resume() {
    if (this.state !== "paused") return;
    this.ui.overlay("pause", false);
    this.state = "playing";
    this.player.enabled = true;
    this.player.lock();
  }

  abort() {
    this.ui.overlay("pause", false);
    this.ui.showHUD(false);
    this.state = "menu";
    this.player.enabled = false;
    this._resetWorld();
    this.ui.overlay("menu", true);
  }

  // ---- Interaction --------------------------------------------------------
  _nearestNode() {
    let best = null;
    let bestD = INTERACT_RANGE;
    for (const n of this.nodes) {
      if (n.hacked) continue;
      const d = Math.hypot(this.player.pos.x - n.x, this.player.pos.z - n.z);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    return best;
  }

  async _interact() {
    const node = this._nearestNode();
    if (!node) {
      // drain the vault only once it's open and the player is standing in it
      const atVault =
        Math.hypot(this.player.pos.x, this.player.pos.z) <
        WORLD.vaultRadius + 2.5;
      if (this.vault.unlocked && atVault) this._win();
      return;
    }
    await this._hackNode(node);
  }

  async _hackNode(node) {
    this.state = "hacking";
    this.player.enabled = false;
    this.player.unlock();
    this.ui.prompt(null);

    const result = await this.hackGame.start(node.name);

    if (result.success) {
      node.hack();
      this.shards++;
      const payout = 100 + this.shards * 25;
      this.wallet.credit(payout);
      this.ui.setBalance(this.wallet.balance);
      this.ui.setShards(this.shards, TOTAL_SHARDS);
      this.ui.toast(`${node.name} breached  +${payout} ${TOKEN_SYMBOL}`);

      if (this.shards >= TOTAL_SHARDS) {
        this.vault.unlock();
        const vc = this.colliders.find((c) => c.vault);
        if (vc) vc.open = true;
        this.ui.setObjective("Decryption key assembled — drain the vault");
        this.ui.toast("ALL SHARDS ACQUIRED. The vault is open.");
      } else {
        this.ui.setObjective(
          `Breach ${TOTAL_SHARDS - this.shards} more node${
            TOTAL_SHARDS - this.shards === 1 ? "" : "s"
          }`
        );
      }
    } else {
      this._damage(0.12);
      this.ui.toast(`${node.name} breach failed — ICE bit back`, true);
    }

    // resume play if still alive
    if (this.state === "hacking") {
      this.state = "playing";
      this.player.enabled = true;
      this.player.lock();
    }
  }

  _damage(frac) {
    this.integrity = Math.max(0, this.integrity - frac);
    this.ui.setIntegrity(this.integrity);
    if (this.integrity <= 0 && this.state !== "end") this._lose();
  }

  _win() {
    if (this.won) return;
    this.won = true;
    this.state = "end";
    this.player.enabled = false;
    this.player.unlock();
    this.wallet.finishRun();
    this.ui.showHUD(false);
    this.ui.showEnd(
      true,
      `You drained the CyberDEX core and ghosted before the trace completed.<br/><br/>
       This run: <b>+${this.wallet.runEarnings.toLocaleString()} ${TOKEN_SYMBOL}</b><br/>
       Wallet ${this.wallet.short()} • balance <b>${this.wallet.balance.toLocaleString()} ${TOKEN_SYMBOL}</b><br/>
       Best run: ${this.wallet.bestRun.toLocaleString()} ${TOKEN_SYMBOL}<br/><br/>
       <span class="dim">No chain. No gas. No Canto. Just clean credits.</span>`
    );
  }

  _lose() {
    this.state = "end";
    this.player.enabled = false;
    this.player.unlock();
    this.wallet.finishRun();
    this.ui.showHUD(false);
    this.ui.showEnd(
      false,
      `Black ICE shredded your integrity and flushed you from the grid.<br/><br/>
       You held <b>${this.shards}/${TOTAL_SHARDS}</b> shards.<br/>
       Salvaged this run: <b>${this.wallet.runEarnings.toLocaleString()} ${TOKEN_SYMBOL}</b><br/>
       Wallet balance: ${this.wallet.balance.toLocaleString()} ${TOKEN_SYMBOL}<br/><br/>
       <span class="dim">Jack back in and try a cleaner route.</span>`
    );
  }

  // ---- Loop ---------------------------------------------------------------
  _update(dt) {
    this.t += dt;

    this.vault.update(dt, this.t);
    for (const n of this.nodes) n.update(dt, this.t);
    for (const tk of this.tokens) tk.update(dt, this.t);

    if (this.state !== "playing") return;

    this.player.update(dt);
    const p = this.player.pos;

    // collect $DEX tokens
    for (const tk of this.tokens) {
      if (tk.collected) continue;
      if (Math.hypot(p.x - tk.x, p.z - tk.z) < TOKEN_RANGE) {
        tk.collect();
        this.wallet.credit(tk.value);
        this.ui.setBalance(this.wallet.balance);
        this.ui.toast(`+${tk.value} ${TOKEN_SYMBOL}`);
      }
    }

    // sentinels: move + contact damage
    let touching = false;
    for (const s of this.sentinels) {
      const d = s.update(dt, this.t, p);
      if (d < SENTINEL_HIT) touching = true;
    }
    if (touching) this._damage((DRAIN_PER_SEC / 100) * dt);

    // interaction prompt
    const node = this._nearestNode();
    if (node) {
      this.ui.prompt(`<b>[E]</b> Breach ${node.name}`);
    } else if (
      this.vault.unlocked &&
      Math.hypot(p.x, p.z) < WORLD.vaultRadius + 2.5
    ) {
      this.ui.prompt(`<b>[E]</b> Drain the vault`);
    } else {
      this.ui.prompt(null);
    }
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    this._update(dt);
    this.renderer.render(this.scene, this.camera);
  }

  _onResize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }
}

// Boot once three.js has loaded.
window.addEventListener("DOMContentLoaded", () => {
  try {
    new Game();
  } catch (err) {
    console.error(err);
    const loading = document.getElementById("loading");
    if (loading) {
      loading.innerHTML =
        '<div class="menu-inner"><div class="boot" style="color:#ff3b5c">KERNEL PANIC — three.js failed to load.<br/>Check your network / CDN access and reload.</div></div>';
    }
  }
});
