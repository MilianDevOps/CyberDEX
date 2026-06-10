// ui.js
// ----------------------------------------------------------------------------
// Thin DOM layer: HUD updates, toasts, interaction prompt, and overlay
// show/hide. Keeps all getElementById churn out of main.js.
// ----------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);

export class UI {
  constructor() {
    this.el = {
      hud: $("hud"),
      menu: $("menu"),
      pause: $("pause"),
      end: $("end"),
      loading: $("loading"),
      bal: $("bal"),
      addr: $("wallet-addr"),
      shards: $("shards"),
      objective: $("objective-text"),
      integrity: $("integrity-fill"),
      prompt: $("prompt"),
      toasts: $("toast-stack"),
      endTitle: $("end-title"),
      endText: $("end-text"),
      walletNote: $("wallet-note"),
    };
  }

  showHUD(on) {
    this.el.hud.classList.toggle("hidden", !on);
  }

  setWallet(addr, bal) {
    this.el.addr.textContent = addr;
    this.el.bal.textContent = bal.toLocaleString();
  }

  setBalance(bal) {
    this.el.bal.textContent = bal.toLocaleString();
  }

  setShards(n, total) {
    this.el.shards.textContent = n;
  }

  setObjective(text) {
    this.el.objective.textContent = text;
  }

  setIntegrity(frac) {
    const pct = Math.max(0, Math.min(1, frac)) * 100;
    this.el.integrity.style.width = pct + "%";
    this.el.integrity.style.background =
      frac > 0.5
        ? "linear-gradient(90deg,#2bff88,#15f5ff)"
        : frac > 0.25
        ? "linear-gradient(90deg,#ffd02b,#ff8a2b)"
        : "linear-gradient(90deg,#ff3b5c,#ff2bd6)";
  }

  prompt(html) {
    if (!html) {
      this.el.prompt.classList.add("hidden");
      return;
    }
    this.el.prompt.innerHTML = html;
    this.el.prompt.classList.remove("hidden");
  }

  toast(msg, warn = false) {
    const t = document.createElement("div");
    t.className = "toast" + (warn ? " warn" : "");
    t.textContent = msg;
    this.el.toasts.appendChild(t);
    setTimeout(() => t.remove(), 3000);
  }

  overlay(name, on) {
    const map = {
      menu: this.el.menu,
      pause: this.el.pause,
      end: this.el.end,
      loading: this.el.loading,
    };
    map[name]?.classList.toggle("hidden", !on);
  }

  showEnd(win, html) {
    this.el.endTitle.textContent = win ? "ACCESS GRANTED" : "FLATLINED";
    this.el.endTitle.setAttribute(
      "data-text",
      win ? "ACCESS GRANTED" : "FLATLINED"
    );
    this.el.endTitle.style.textShadow = win
      ? "0 0 18px #2bff88"
      : "0 0 18px #ff3b5c";
    this.el.endText.innerHTML = html;
    this.overlay("end", true);
  }
}
