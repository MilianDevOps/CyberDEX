// wallet.js
// ----------------------------------------------------------------------------
// The "crypto" layer of CyberDEX, fully migrated off the Canto blockchain.
// Instead of an on-chain wallet + gas + smart contracts, the game runs a
// self-contained, deterministic, OFF-CHAIN ledger persisted in localStorage.
// Same vibe (a wallet address, a token balance, signed "drains"), zero chain.
// ----------------------------------------------------------------------------

const STORAGE_KEY = "cyberdex.wallet.v1";
const TOKEN = "$DEX";

const HEX = "0123456789abcdef";

function randomHex(len) {
  let s = "";
  for (let i = 0; i < len; i++) s += HEX[(Math.random() * 16) | 0];
  return s;
}

// A fake-but-plausible 0x address. No keys, no chain — purely cosmetic identity.
function generateAddress() {
  return "0x" + randomHex(40);
}

export class Wallet {
  constructor() {
    this.address = generateAddress();
    this.balance = 0;
    this.bestRun = 0;
    this.runEarnings = 0;
    this._load();
  }

  short() {
    return this.address.slice(0, 6) + "…" + this.address.slice(-4);
  }

  // Credit tokens to the wallet. Returns the new balance.
  credit(amount) {
    amount = Math.max(0, Math.round(amount));
    this.balance += amount;
    this.runEarnings += amount;
    this._save();
    return this.balance;
  }

  resetRun() {
    this.runEarnings = 0;
  }

  // Called when a run is completed successfully.
  finishRun() {
    if (this.runEarnings > this.bestRun) this.bestRun = this.runEarnings;
    this._save();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        this._save();
        return;
      }
      const data = JSON.parse(raw);
      if (data.address) this.address = data.address;
      if (typeof data.balance === "number") this.balance = data.balance;
      if (typeof data.bestRun === "number") this.bestRun = data.bestRun;
    } catch (e) {
      /* storage unavailable — run in-memory only */
    }
  }

  _save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          address: this.address,
          balance: this.balance,
          bestRun: this.bestRun,
        })
      );
    } catch (e) {
      /* ignore */
    }
  }
}

export const TOKEN_SYMBOL = TOKEN;
