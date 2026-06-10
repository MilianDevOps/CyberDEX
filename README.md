# CyberDEX // Ghost Protocol

A neon, browser-native **3D cyberpunk puzzle game** — and the off-chain
successor to the original Canto-era CyberDEX.

> Jack into the grid. Breach the five data nodes. Dodge the black ICE.
> Reassemble the decryption key and **drain the vault**. Every shard pays out
> in `$DEX`.

## Migrated off Canto

The original CyberDEX shipped as a Unity WebGL build wired to the **Canto**
blockchain (wallet connect, on-chain mint/whitelist, gas). This version cuts
the chain entirely:

- **No blockchain, no gas, no wallet connect.** The `$DEX` economy is a
  self-contained, deterministic **off-chain ledger** persisted in
  `localStorage` (`game/wallet.js`). You still get a wallet address, a token
  balance, and per-run payouts — just nothing on Canto.
- **No Unity binary.** The world is rebuilt from scratch in
  [three.js](https://threejs.org/), authored entirely in plain ES modules.
  The previous Canto-branded Unity build was removed (it lives on in git
  history if you ever need it).

## Play

It's static files — no build step. Because it uses ES modules + an import map,
serve it over HTTP (opening `index.html` from `file://` won't work):

```bash
# any static server works
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed URL. three.js loads from a CDN, so the player needs
internet access on first load.

### Controls

| Key | Action |
| --- | --- |
| `W A S D` | Move |
| `Mouse` | Look |
| `Shift` | Sprint |
| `E` | Breach a node / drain the vault |
| `Esc` | Pause (releases the mouse) |

## How it plays

1. **Breach 5 data nodes.** Walk up to a node and press `E` to start the
   *signal-lock* breach minigame — stop the sweeping cursor inside the green
   band. Land enough locks and the node drops a data shard + `$DEX`.
2. **Grab the floating `$DEX` tokens** scattered across the grid for bonus
   credits.
3. **Survive the black ICE.** Patrolling sentinels chase you on sight and
   drain your integrity on contact. Hit zero and you flatline.
4. **Drain the vault.** Five shards assemble the decryption key, the central
   vault unlocks — walk in and press `E` to win and bank the run.

## Layout

```
index.html        game shell: HUD, menus, import map
styles.css        cyberpunk UI / CRT styling
game/
  main.js         entry point + game loop + run state
  world.js        builds the 3D grid: towers, nodes, tokens, vault
  player.js       pointer-lock FPS controls + collision
  sentinels.js    black ICE enemy AI
  hack.js         the signal-lock breach minigame
  wallet.js       off-chain $DEX ledger (localStorage)
  ui.js           HUD / toast / overlay DOM layer
```
