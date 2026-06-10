// world.js
// ----------------------------------------------------------------------------
// Builds the CyberDEX "grid": a neon cyberspace plaza with data towers, five
// hackable nodes, floating $DEX tokens, and the sealed central vault.
// Returns handles the rest of the game uses for interaction + collision.
// ----------------------------------------------------------------------------
import * as THREE from "three";

export const WORLD = {
  radius: 95, // playable circle radius
  vaultRadius: 6,
};

const CYAN = 0x15f5ff;
const MAGENTA = 0xff2bd6;
const GREEN = 0x2bff88;

export function buildWorld(scene) {
  const colliders = []; // { x, z, r } cylinders the player can't walk through
  const nodes = []; // hackable terminals
  const tokens = []; // collectible $DEX pickups
  const sentinelSpawns = [];

  // ---- Atmosphere ---------------------------------------------------------
  // Background + fog live on the real Scene; everything else goes into a single
  // root Group so an entire run can be torn down with one scene.remove(root).
  scene.background = new THREE.Color(0x05060d);
  scene.fog = new THREE.FogExp2(0x05060d, 0.0085);

  const root = new THREE.Group();
  scene.add(root);
  scene = root; // redirect all subsequent .add() calls into the group

  scene.add(new THREE.AmbientLight(0x223344, 1.2));
  const key = new THREE.PointLight(CYAN, 1.4, 220, 1.5);
  key.position.set(0, 40, 0);
  scene.add(key);
  const rim = new THREE.DirectionalLight(MAGENTA, 0.6);
  rim.position.set(-40, 30, 40);
  scene.add(rim);

  // ---- Floor: dark plane + glowing grid -----------------------------------
  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(WORLD.radius + 30, 64),
    new THREE.MeshStandardMaterial({
      color: 0x07101c,
      metalness: 0.6,
      roughness: 0.35,
    })
  );
  floor.rotation.x = -Math.PI / 2;
  scene.add(floor);

  const grid = new THREE.GridHelper(WORLD.radius * 2 + 40, 60, CYAN, 0x123544);
  grid.material.transparent = true;
  grid.material.opacity = 0.55;
  grid.position.y = 0.02;
  scene.add(grid);

  // Boundary ring — the "firewall" edge of the arena.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(WORLD.radius, 0.4, 8, 120),
    glowMat(MAGENTA)
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  scene.add(ring);

  // ---- Skyline of wireframe data towers -----------------------------------
  const towerColors = [CYAN, MAGENTA, 0x6a5cff, GREEN];
  const towerCount = 46;
  for (let i = 0; i < towerCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 26 + Math.random() * (WORLD.radius - 18);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;

    // keep the central vault plaza clear
    if (Math.hypot(x, z) < 16) continue;

    const w = 3 + Math.random() * 6;
    const h = 10 + Math.random() * 46;
    const color = towerColors[(Math.random() * towerColors.length) | 0];

    const geo = new THREE.BoxGeometry(w, h, w);
    const solid = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({
        color: 0x0a1424,
        metalness: 0.8,
        roughness: 0.4,
        emissive: new THREE.Color(color).multiplyScalar(0.04),
      })
    );
    solid.position.set(x, h / 2, z);
    scene.add(solid);

    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(geo),
      new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 })
    );
    wire.position.copy(solid.position);
    scene.add(wire);

    // a glowing band partway up for flavor
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.3, 0.6, w + 0.3),
      glowMat(color)
    );
    band.position.set(x, h * (0.4 + Math.random() * 0.4), z);
    scene.add(band);

    colliders.push({ x, z, r: Math.hypot(w, w) * 0.5 + 0.4 });
  }

  // ---- Central DEX vault (sealed until all shards collected) ---------------
  const vault = buildVault(scene);
  colliders.push({ x: 0, z: 0, r: WORLD.vaultRadius + 0.5, vault: true });

  // ---- Five hackable nodes in a ring around the vault ---------------------
  const NODE_NAMES = ["ICE-7", "NEXUS", "GHOST", "ORACLE", "ZERO-DAY"];
  const nodeCount = 5;
  for (let i = 0; i < nodeCount; i++) {
    const ang = (i / nodeCount) * Math.PI * 2 + 0.3;
    const dist = 34 + (i % 2) * 10;
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    nodes.push(buildNode(scene, x, z, NODE_NAMES[i], i));
    colliders.push({ x, z, r: 1.6 });
  }

  // ---- Floating $DEX token pickups -----------------------------------------
  for (let i = 0; i < 26; i++) {
    const ang = Math.random() * Math.PI * 2;
    const dist = 14 + Math.random() * (WORLD.radius - 18);
    const x = Math.cos(ang) * dist;
    const z = Math.sin(ang) * dist;
    if (Math.hypot(x, z) < 10) continue;
    tokens.push(buildToken(scene, x, z));
  }

  // ---- Sentinel (black ICE) spawn points -----------------------------------
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2;
    sentinelSpawns.push({
      x: Math.cos(ang) * 40,
      z: Math.sin(ang) * 40,
    });
  }

  return { colliders, nodes, tokens, sentinelSpawns, vault, grid, root };
}

// ---------------------------------------------------------------------------
function buildVault(scene) {
  const group = new THREE.Group();

  const core = new THREE.Mesh(
    new THREE.IcosahedronGeometry(3.4, 1),
    new THREE.MeshStandardMaterial({
      color: 0x140018,
      emissive: new THREE.Color(MAGENTA).multiplyScalar(0.6),
      metalness: 0.9,
      roughness: 0.2,
      wireframe: true,
    })
  );
  core.position.y = 6;
  group.add(core);

  const shell = new THREE.Mesh(
    new THREE.IcosahedronGeometry(5, 0),
    new THREE.MeshBasicMaterial({
      color: MAGENTA,
      transparent: true,
      opacity: 0.12,
      wireframe: true,
    })
  );
  shell.position.y = 6;
  group.add(shell);

  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(WORLD.vaultRadius, WORLD.vaultRadius + 1, 2, 6),
    new THREE.MeshStandardMaterial({
      color: 0x0a1424,
      metalness: 0.8,
      roughness: 0.3,
      emissive: new THREE.Color(MAGENTA).multiplyScalar(0.06),
    })
  );
  pillar.position.y = 1;
  group.add(pillar);

  const light = new THREE.PointLight(MAGENTA, 2, 60, 2);
  light.position.y = 7;
  group.add(light);

  scene.add(group);

  return {
    group,
    core,
    shell,
    light,
    unlocked: false,
    unlock() {
      this.unlocked = true;
      this.core.material.emissive = new THREE.Color(GREEN);
      this.shell.material.color = new THREE.Color(GREEN);
      this.shell.material.opacity = 0.25;
      this.light.color = new THREE.Color(GREEN);
    },
    update(dt, t) {
      this.core.rotation.y += dt * 0.4;
      this.core.rotation.x += dt * 0.15;
      this.shell.rotation.y -= dt * 0.2;
      const pulse = 0.5 + Math.sin(t * 2) * 0.5;
      this.light.intensity = 1.4 + pulse * (this.unlocked ? 2.5 : 1);
    },
  };
}

// ---------------------------------------------------------------------------
function buildNode(scene, x, z, name, index) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(1.2, 1.5, 0.6, 6),
    new THREE.MeshStandardMaterial({
      color: 0x0a1424,
      metalness: 0.8,
      roughness: 0.3,
    })
  );
  base.position.y = 0.3;
  group.add(base);

  const pillar = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 2.4, 0.5),
    new THREE.MeshStandardMaterial({
      color: 0x0c1830,
      metalness: 0.7,
      roughness: 0.4,
      emissive: new THREE.Color(CYAN).multiplyScalar(0.15),
    })
  );
  pillar.position.y = 1.6;
  group.add(pillar);

  // Floating data shard above the node.
  const shard = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    glowMat(CYAN)
  );
  shard.position.y = 3.4;
  group.add(shard);

  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.5),
    new THREE.MeshBasicMaterial({ color: CYAN })
  );
  screen.position.set(0, 1.9, 0.27);
  group.add(screen);

  const light = new THREE.PointLight(CYAN, 1.2, 14, 2);
  light.position.y = 3;
  group.add(light);

  scene.add(group);

  return {
    name,
    index,
    x,
    z,
    group,
    shard,
    screen,
    light,
    hacked: false,
    hack() {
      this.hacked = true;
      this.screen.material.color = new THREE.Color(GREEN);
      this.light.color = new THREE.Color(GREEN);
      this.shard.visible = false;
    },
    update(dt, t) {
      if (!this.hacked) {
        this.shard.rotation.y += dt * 1.4;
        this.shard.position.y = 3.4 + Math.sin(t * 2 + this.index) * 0.18;
      }
    },
  };
}

// ---------------------------------------------------------------------------
function buildToken(scene, x, z) {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.45, 0.16, 8, 16),
    glowMat(GREEN)
  );
  mesh.position.set(x, 1.4, z);
  mesh.rotation.x = Math.PI / 2;
  scene.add(mesh);

  return {
    x,
    z,
    mesh,
    collected: false,
    value: 5 + ((Math.random() * 6) | 0),
    update(dt, t) {
      if (this.collected) return;
      mesh.rotation.z += dt * 2;
      mesh.position.y = 1.4 + Math.sin(t * 3 + x) * 0.2;
    },
    collect() {
      this.collected = true;
      mesh.visible = false;
    },
  };
}

// ---------------------------------------------------------------------------
function glowMat(color) {
  return new THREE.MeshBasicMaterial({ color });
}
