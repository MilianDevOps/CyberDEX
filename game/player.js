// player.js
// ----------------------------------------------------------------------------
// First-person controller: pointer-lock mouse look + WASD movement with simple
// cylinder collision against world colliders and the arena firewall boundary.
// ----------------------------------------------------------------------------
import * as THREE from "three";
import { WORLD } from "./world.js";

const EYE = 1.7;
const RADIUS = 0.7;
const WALK = 9;
const SPRINT = 16;

export class Player {
  constructor(camera, dom) {
    this.camera = camera;
    this.dom = dom;
    this.colliders = [];

    this.yaw = 0;
    this.pitch = 0;
    this.pos = new THREE.Vector3(0, EYE, 42);
    this.vel = new THREE.Vector3();
    this.enabled = false;

    this.keys = Object.create(null);
    this._initInput();
    this._sync();
  }

  setColliders(colliders) {
    this.colliders = colliders;
  }

  reset() {
    this.pos.set(0, EYE, 42);
    this.vel.set(0, 0, 0);
    this.yaw = 0; // face -z, toward the vault at the origin
    this.pitch = 0;
    this._sync();
  }

  get locked() {
    return document.pointerLockElement === this.dom;
  }

  lock() {
    this.dom.requestPointerLock?.();
  }

  unlock() {
    if (this.locked) document.exitPointerLock?.();
  }

  _initInput() {
    document.addEventListener("keydown", (e) => {
      this.keys[e.code] = true;
    });
    document.addEventListener("keyup", (e) => {
      this.keys[e.code] = false;
    });

    document.addEventListener("mousemove", (e) => {
      if (!this.enabled || !this.locked) return;
      const s = 0.0022;
      this.yaw -= e.movementX * s;
      this.pitch -= e.movementY * s;
      const lim = Math.PI / 2 - 0.05;
      this.pitch = Math.max(-lim, Math.min(lim, this.pitch));
    });
  }

  // Direction the camera is looking (for interaction raycasts).
  forward() {
    return new THREE.Vector3(
      Math.sin(this.yaw) * Math.cos(this.pitch),
      Math.sin(this.pitch),
      Math.cos(this.yaw) * Math.cos(this.pitch)
    ).multiplyScalar(-1);
  }

  update(dt) {
    if (this.enabled && this.locked) {
      const sprint = this.keys["ShiftLeft"] || this.keys["ShiftRight"];
      const speed = sprint ? SPRINT : WALK;

      // movement basis on the XZ plane
      const fx = -Math.sin(this.yaw);
      const fz = -Math.cos(this.yaw);
      const rx = -Math.cos(this.yaw);
      const rz = Math.sin(this.yaw);

      let mx = 0;
      let mz = 0;
      if (this.keys["KeyW"]) { mx += fx; mz += fz; }
      if (this.keys["KeyS"]) { mx -= fx; mz -= fz; }
      if (this.keys["KeyD"]) { mx += rx; mz += rz; }
      if (this.keys["KeyA"]) { mx -= rx; mz -= rz; }

      const len = Math.hypot(mx, mz);
      if (len > 0) {
        mx /= len;
        mz /= len;
      }

      this._move(mx * speed * dt, mz * speed * dt);
    }
    this._sync();
  }

  _move(dx, dz) {
    // resolve each axis separately so we slide along obstacles
    this.pos.x += dx;
    this._resolve("x");
    this.pos.z += dz;
    this._resolve("z");

    // arena firewall boundary
    const d = Math.hypot(this.pos.x, this.pos.z);
    const max = WORLD.radius - RADIUS;
    if (d > max) {
      this.pos.x = (this.pos.x / d) * max;
      this.pos.z = (this.pos.z / d) * max;
    }
  }

  _resolve(axis) {
    for (const c of this.colliders) {
      // unlocked vault is walkable (so the player can enter and win)
      if (c.vault && c.open) continue;
      const dx = this.pos.x - c.x;
      const dz = this.pos.z - c.z;
      const dist = Math.hypot(dx, dz);
      const min = c.r + RADIUS;
      if (dist < min && dist > 0.0001) {
        const push = (min - dist) / dist;
        this.pos.x += dx * push;
        this.pos.z += dz * push;
      }
    }
  }

  _sync() {
    this.camera.position.copy(this.pos);
    const dir = this.forward();
    this.camera.lookAt(
      this.pos.x + dir.x,
      this.pos.y + dir.y,
      this.pos.z + dir.z
    );
  }
}
