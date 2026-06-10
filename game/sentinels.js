// sentinels.js
// ----------------------------------------------------------------------------
// "Black ICE" — patrolling sentinel drones. They drift around the grid and
// home in on the player when close, draining integrity on contact.
// ----------------------------------------------------------------------------
import * as THREE from "three";
import { WORLD } from "./world.js";

const RED = 0xff3b5c;
const DETECT = 22;
const HOVER = 2.6;

export class Sentinel {
  constructor(scene, spawn) {
    const group = new THREE.Group();

    const body = new THREE.Mesh(
      new THREE.OctahedronGeometry(1, 0),
      new THREE.MeshStandardMaterial({
        color: 0x1a0008,
        emissive: new THREE.Color(RED).multiplyScalar(0.5),
        metalness: 0.7,
        roughness: 0.3,
        wireframe: true,
      })
    );
    group.add(body);

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 12, 12),
      new THREE.MeshBasicMaterial({ color: RED })
    );
    group.add(eye);

    const light = new THREE.PointLight(RED, 1.2, 16, 2);
    group.add(light);

    group.position.set(spawn.x, HOVER, spawn.z);
    scene.add(group);

    this.group = group;
    this.body = body;
    this.eye = eye;
    this.light = light;
    this.heading = Math.random() * Math.PI * 2;
    this.speed = 4 + Math.random() * 2;
    this.alerted = false;
  }

  get pos() {
    return this.group.position;
  }

  update(dt, t, playerPos) {
    const dx = playerPos.x - this.pos.x;
    const dz = playerPos.z - this.pos.z;
    const dist = Math.hypot(dx, dz);

    this.alerted = dist < DETECT;

    if (this.alerted) {
      // chase
      const target = Math.atan2(dx, dz);
      this.heading = target;
      const chase = this.speed * 1.6;
      this.pos.x += Math.sin(this.heading) * chase * dt;
      this.pos.z += Math.cos(this.heading) * chase * dt;
      this.light.intensity = 2.2;
    } else {
      // idle drift, bounce off the firewall
      this.pos.x += Math.sin(this.heading) * this.speed * dt;
      this.pos.z += Math.cos(this.heading) * this.speed * dt;
      if (Math.hypot(this.pos.x, this.pos.z) > WORLD.radius - 6) {
        this.heading += Math.PI * (0.6 + Math.random() * 0.4);
      }
      if (Math.random() < 0.004) this.heading += (Math.random() - 0.5);
      this.light.intensity = 1.0;
    }

    this.pos.y = HOVER + Math.sin(t * 2 + this.pos.x) * 0.25;
    this.body.rotation.y += dt * (this.alerted ? 4 : 1.5);
    this.body.rotation.x += dt * 0.6;
    this.eye.lookAt(playerPos.x, playerPos.y, playerPos.z);

    return dist; // let caller handle contact damage
  }
}

export function spawnSentinels(scene, spawns) {
  return spawns.map((s) => new Sentinel(scene, s));
}
