/* Dread & Steel: First Person Duel Prototype
   Samostatná KCD-like větev: směrové útoky, feinty, stamina, blok/parry, klinč, kuše. */

let scene, camera, renderer, clock;
let player, enemy;
let gameRunning = false;
let score = { player: 0, enemy: 0 };
let roundOver = false;
let lastTime = 0;
let timeScale = 1;
let cameraShake = 0;
let crossbowLoaded = true;
let crossbowCooldown = 0;
let bloodFlash = 0;
const particles = [];
const sparks = [];
const keys = Object.create(null);

const DIR = {
  TOP: 'top', RIGHT: 'right', BOTTOM: 'bottom', LEFT: 'left', THRUST: 'thrust'
};
const DIR_LABEL = { top:'SHORA', right:'ZPRAVA', bottom:'ZDOLA', left:'ZLEVA', thrust:'BOD' };
const DIR_UI = { top:'rose-top', right:'rose-right', bottom:'rose-bottom', left:'rose-left', thrust:'rose-thrust' };
const CUT_DIRS = [DIR.TOP, DIR.RIGHT, DIR.BOTTOM, DIR.LEFT];

const tmpV = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const upAxis = new THREE.Vector3(0, 1, 0);

const input = {
  mouseLocked: false,
  mouseDown: false,
  rightDown: false,
  yaw: 0,
  pitch: 0,
  recentMouseX: 0,
  recentMouseY: 0,
  guardDir: DIR.TOP,
  blockPressedAt: -100,
};

function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smoothstep(t) { return t * t * (3 - 2 * t); }
function distXZ(a, b) {
  const dx = a.x - b.x, dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}
function angleToDir(dx, dy, allowThrust = false) {
  const ax = Math.abs(dx), ay = Math.abs(dy);
  if (allowThrust && ax < 5 && ay < 5) return DIR.THRUST;
  if (ax > ay) return dx > 0 ? DIR.RIGHT : DIR.LEFT;
  return dy < 0 ? DIR.TOP : DIR.BOTTOM;
}
function directionVectorFromYaw(yaw) {
  return new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
}
function rightVectorFromYaw(yaw) {
  return new THREE.Vector3(Math.cos(yaw), 0, Math.sin(yaw));
}
function sameDir(a, b) { return a === b; }
function oppositeDir(d) {
  return d === DIR.TOP ? DIR.BOTTOM : d === DIR.BOTTOM ? DIR.TOP : d === DIR.LEFT ? DIR.RIGHT : d === DIR.RIGHT ? DIR.LEFT : DIR.THRUST;
}

function init() {
  const container = document.getElementById('canvas-container');
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x06060b);
  scene.fog = new THREE.FogExp2(0x06060b, 0.055);

  camera = new THREE.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.05, 100);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  container.appendChild(renderer.domElement);

  buildArena();
  player = createPlayer();
  enemy = new EnemyFighter();
  scene.add(enemy.group);

  document.getElementById('startButton').addEventListener('click', startGame);
  renderer.domElement.addEventListener('click', () => renderer.domElement.requestPointerLock());
  document.addEventListener('pointerlockchange', () => { input.mouseLocked = document.pointerLockElement === renderer.domElement; });
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  requestAnimationFrame(loop);
}

function buildArena() {
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x22222b, roughness: 0.9, metalness: 0.03 });
  const floor = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 8.5, 0.35, 64), floorMat);
  floor.position.y = -0.18;
  floor.receiveShadow = true;
  scene.add(floor);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0x111116, roughness: 0.82 });
  const colGeo = new THREE.CylinderGeometry(0.24, 0.32, 3.4, 8);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2;
    const x = Math.cos(a) * 8.3;
    const z = Math.sin(a) * 8.3;
    const col = new THREE.Mesh(colGeo, ringMat);
    col.position.set(x, 1.55, z);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);

    if (i % 3 === 0) addTorch(x * 0.96, 2.2, z * 0.96, i);
  }

  const ambient = new THREE.AmbientLight(0x22263a, 0.62);
  scene.add(ambient);

  const moon = new THREE.DirectionalLight(0xd9e6ff, 1.0);
  moon.position.set(-4, 9, 2);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  moon.shadow.camera.left = -10;
  moon.shadow.camera.right = 10;
  moon.shadow.camera.top = 10;
  moon.shadow.camera.bottom = -10;
  scene.add(moon);

  const warm = new THREE.PointLight(0xff6a2a, 2.0, 12);
  warm.position.set(0, 3, -3.5);
  scene.add(warm);

  // několik nízkých překážek pro orientaci v aréně
  const crateMat = new THREE.MeshStandardMaterial({ color: 0x2d2119, roughness: 0.88 });
  for (const p of [[-3.2, -2.7], [3.6, 2.2], [-4.5, 2.6]]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.7), crateMat);
    c.position.set(p[0], 0.22, p[1]);
    c.rotation.y = Math.random() * Math.PI;
    c.castShadow = true;
    c.receiveShadow = true;
    scene.add(c);
  }
}

const torchLights = [];
function addTorch(x, y, z, seed) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 0.55, 8), new THREE.MeshStandardMaterial({ color: 0x352010, roughness: 0.7 }));
  pole.rotation.z = 0.35;
  g.add(pole);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), new THREE.MeshBasicMaterial({ color: 0xff7a1a }));
  flame.position.y = 0.28;
  g.add(flame);
  const l = new THREE.PointLight(0xff5a1f, 1.8, 8);
  l.position.y = 0.32;
  g.add(l);
  g.userData = { l, flame, seed: seed * 0.61 };
  torchLights.push(g);
  scene.add(g);
}

function createPlayer() {
  const viewWeapon = buildFirstPersonWeapon();
  camera.add(viewWeapon.group);
  return {
    pos: new THREE.Vector3(0, 0, 4.2),
    vel: new THREE.Vector3(),
    yaw: 0,
    pitch: 0,
    health: 100,
    stamina: 100,
    maxHealth: 100,
    maxStamina: 100,
    alive: true,
    attack: { phase: 'idle', dir: DIR.TOP, timer: 0, charge: 0, feints: 0, released: false, hitDone: false, oldDir: DIR.TOP },
    block: { active: false, dir: DIR.TOP, perfectWindow: 0 },
    combo: [],
    comboTimer: 0,
    riposte: 0,
    lastAction: 0,
    stagger: 0,
    viewWeapon,
    shotCooldown: 0,
  };
}

function buildFirstPersonWeapon() {
  const group = new THREE.Group();
  group.position.set(0.42, -0.58, -1.0);

  const leather = new THREE.MeshStandardMaterial({ color: 0x3a2418, roughness: 0.82 });
  const sleeve = new THREE.MeshStandardMaterial({ color: 0x26344c, roughness: 0.72 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xa6a6ad, roughness: 0.24, metalness: 0.72 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1d1c20, roughness: 0.48, metalness: 0.35 });

  const rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.075, 0.72, 10), sleeve);
  rightArm.position.set(0.16, -0.22, 0.18);
  rightArm.rotation.set(1.25, 0.22, -0.28);
  group.add(rightArm);

  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.072, 0.68, 10), sleeve);
  leftArm.position.set(-0.16, -0.26, 0.16);
  leftArm.rotation.set(1.22, -0.18, 0.26);
  group.add(leftArm);

  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 8), leather);
  handR.position.set(0.08, 0.02, -0.12);
  group.add(handR);
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 8), leather);
  handL.position.set(-0.06, -0.04, -0.16);
  group.add(handL);

  const sword = new THREE.Group();
  sword.position.set(0, 0, -0.18);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.42, 10), leather);
  grip.position.y = 0.06;
  sword.add(grip);
  const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 8), dark);
  pommel.position.y = -0.18;
  sword.add(pommel);
  const guard = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.035, 0.04), dark);
  guard.position.y = 0.28;
  sword.add(guard);
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.055, 1.28, 0.018), steel);
  blade.position.y = 0.94;
  sword.add(blade);
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 4), steel);
  tip.position.y = 1.66;
  tip.rotation.y = Math.PI * 0.25;
  sword.add(tip);
  group.add(sword);

  return { group, sword, rightArm, leftArm, handR, handL };
}

class EnemyFighter {
  constructor() {
    this.pos = new THREE.Vector3(0, 0, -2.0);
    this.vel = new THREE.Vector3();
    this.yaw = Math.PI;
    this.health = 100;
    this.stamina = 100;
    this.maxHealth = 100;
    this.maxStamina = 100;
    this.alive = true;
    this.radius = 0.55;
    this.reach = 2.25;
    this.guardDir = DIR.TOP;
    this.attack = { phase:'idle', dir:DIR.TOP, timer:0, hitDone:false, windup:0.75, release:0.42, recovery:0.65 };
    this.blocking = false;
    this.decisionTimer = 0.6;
    this.stagger = 0;
    this.clinchTimer = 0;
    this.comboVulnerable = 0;
    this.group = this.buildVisuals();
    this.weapon = this.group.userData.weapon;
  }

  buildVisuals() {
    const g = new THREE.Group();
    const cloth = new THREE.MeshStandardMaterial({ color: 0x8c3030, roughness: 0.7 });
    const leather = new THREE.MeshStandardMaterial({ color: 0x392418, roughness: 0.8 });
    const steel = new THREE.MeshStandardMaterial({ color: 0x858590, roughness: 0.28, metalness: 0.78 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x23232a, roughness: 0.48, metalness: 0.35 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.86, 0.34), cloth);
    body.position.y = 1.18;
    body.castShadow = true;
    g.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 10), leather);
    head.position.y = 1.82;
    head.castShadow = true;
    g.add(head);
    const helm = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.55), steel);
    helm.position.y = 1.86;
    helm.castShadow = true;
    g.add(helm);

    const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 10), cloth);
    const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.72, 10), cloth);
    armL.castShadow = armR.castShadow = true;
    g.add(armL, armR);
    const legL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.88, 10), cloth);
    const legR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.88, 10), cloth);
    legL.position.set(-0.16, 0.45, 0);
    legR.position.set(0.16, 0.45, 0);
    legL.castShadow = legR.castShadow = true;
    g.add(legL, legR);

    const weapon = new THREE.Group();
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.42, 8), leather);
    grip.position.y = 0.08;
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.035, 0.04), dark);
    guard.position.y = 0.28;
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.052, 1.1, 0.017), steel);
    blade.position.y = 0.86;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.14, 4), steel);
    tip.position.y = 1.48;
    tip.rotation.y = Math.PI * 0.25;
    weapon.add(grip, guard, blade, tip);
    g.add(weapon);

    g.userData = { armL, armR, weapon, body, head };
    return g;
  }

  reset() {
    this.pos.set(0, 0, -2.2);
    this.vel.set(0, 0, 0);
    this.yaw = Math.PI;
    this.health = 100;
    this.stamina = 100;
    this.alive = true;
    this.guardDir = DIR.TOP;
    this.attack = { phase:'idle', dir:DIR.TOP, timer:0, hitDone:false, windup:0.75, release:0.42, recovery:0.65 };
    this.blocking = false;
    this.decisionTimer = 0.6;
    this.stagger = 0;
    this.clinchTimer = 0;
    this.comboVulnerable = 0;
    this.group.visible = true;
    this.group.rotation.set(0, this.yaw, 0);
  }

  update(dt) {
    if (!this.alive) return;
    const toPlayer = new THREE.Vector3().subVectors(player.pos, this.pos);
    this.yaw = Math.atan2(toPlayer.x, -toPlayer.z);
    const dist = distXZ(this.pos, player.pos);
    const forward = directionVectorFromYaw(this.yaw);
    const right = rightVectorFromYaw(this.yaw);

    if (this.stagger > 0) {
      this.stagger -= dt;
      this.vel.multiplyScalar(0.88);
    } else {
      this.updateAI(dt, dist, forward, right);
    }

    this.pos.addScaledVector(this.vel, dt);
    this.vel.multiplyScalar(0.84);
    keepInsideArena(this.pos);

    if (this.attack.phase !== 'idle') this.updateAttack(dt, dist);
    if (this.comboVulnerable > 0) this.comboVulnerable -= dt;

    this.stamina = clamp(this.stamina + dt * (this.attack.phase === 'idle' && !this.blocking ? 13 : 5), 0, 100);
    this.updateVisuals(dt);
  }

  updateAI(dt, dist, forward, right) {
    this.decisionTimer -= dt;

    if (this.decisionTimer <= 0) {
      this.decisionTimer = 0.28 + Math.random() * 0.35;
      const playerWinding = player.attack.phase === 'windup';

      if (playerWinding) {
        const fooledChance = clamp(0.58 - player.attack.feints * 0.22 - (player.riposte > 0 ? 0.18 : 0), 0.12, 0.68);
        this.blocking = true;
        this.guardDir = Math.random() < fooledChance ? player.attack.dir : CUT_DIRS[Math.floor(Math.random() * CUT_DIRS.length)];
      } else if (dist > 2.45) {
        this.blocking = false;
      } else if (Math.random() < 0.40 && this.attack.phase === 'idle' && this.stamina > 16) {
        this.startAttack(CUT_DIRS[Math.floor(Math.random() * CUT_DIRS.length)]);
      } else {
        this.blocking = Math.random() < 0.38;
        this.guardDir = CUT_DIRS[Math.floor(Math.random() * CUT_DIRS.length)];
      }
    }

    if (this.attack.phase === 'idle') {
      if (dist > 2.35) this.vel.addScaledVector(forward, 5.8 * dt);
      else if (dist < 1.35) this.vel.addScaledVector(forward, -5.4 * dt);
      else this.vel.addScaledVector(right, Math.sin(performance.now() * 0.0014) * 2.2 * dt);
    }
  }

  startAttack(dir) {
    this.attack.phase = 'windup';
    this.attack.dir = dir;
    this.attack.timer = 0;
    this.attack.hitDone = false;
    this.blocking = false;
    this.stamina = clamp(this.stamina - 8, 0, 100);
    logMsg(`Soupeř chystá útok: ${DIR_LABEL[dir]}`, '#ffb35a');
  }

  updateAttack(dt, dist) {
    this.attack.timer += dt;
    const a = this.attack;
    if (a.phase === 'windup') {
      if (a.timer >= a.windup) { a.phase = 'release'; a.timer = 0; }
    } else if (a.phase === 'release') {
      const active = a.timer > 0.12 && a.timer < 0.31;
      if (active && !a.hitDone && dist < this.reach) {
        a.hitDone = true;
        enemyAttackHitsPlayer(a.dir);
      }
      if (a.timer >= a.release) { a.phase = 'recovery'; a.timer = 0; }
    } else if (a.phase === 'recovery') {
      if (a.timer >= a.recovery) { a.phase = 'idle'; a.timer = 0; }
    }
  }

  takeHit(rawDamage, staminaDamage, dir, source) {
    if (!this.alive) return;
    let finalHealth = rawDamage;
    let finalStamina = staminaDamage;

    const blocking = this.blocking && sameDir(this.guardDir, dir) && this.stamina > 4 && this.stagger <= 0;
    if (blocking) {
      finalHealth *= 0.08;
      finalStamina *= 1.15;
      this.stamina = clamp(this.stamina - finalStamina, 0, 100);
      spawnSparks(this.pos.clone().add(new THREE.Vector3(0, 1.35, 0)), 0xffd36d, 14);
      logMsg('SOUPEŘ VYKRYL SMĚR', '#d8d8d8');
      if (this.stamina <= 8) {
        this.stagger = 0.55;
        this.blocking = false;
        logMsg('PROLOMENÝ GARD', '#ffdd5a');
      }
      return;
    }

    if (this.stamina > 20) {
      const absorbed = Math.min(this.stamina, finalStamina);
      this.stamina -= absorbed;
      finalHealth *= 0.22;
      logMsg('RÁNA ŠLA DO VÝDRŽE', '#f0c65a');
    } else {
      this.stamina = clamp(this.stamina - finalStamina * 0.35, 0, 100);
      finalHealth *= 1.05;
      logMsg('ZÁSAH DO TĚLA', '#ff4040');
    }

    if (source === 'combo') finalHealth *= 1.25;
    this.health = clamp(this.health - finalHealth, 0, 100);
    this.stagger = clamp(finalHealth / 45, 0.18, 0.72);
    this.comboVulnerable = 0.75;

    const push = new THREE.Vector3().subVectors(this.pos, player.pos).normalize();
    this.vel.addScaledVector(push, 0.9 + finalStamina * 0.025);
    spawnSparks(this.pos.clone().add(new THREE.Vector3(0, 1.35, 0)), source === 'combo' ? 0x66d9ff : 0x992222, 12);

    if (this.health <= 0) this.die();
  }

  die() {
    this.alive = false;
    this.group.rotation.x = Math.PI / 2;
    this.group.position.y = 0.12;
    showEnd('VÍTĚZSTVÍ', true);
  }

  updateVisuals(dt) {
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, this.yaw, 0);
    const ud = this.group.userData;
    const pose = getEnemyWeaponPose(this.attack, this.blocking ? this.guardDir : this.guardDir, this.blocking);
    ud.weapon.position.lerp(pose.pos, 1 - Math.exp(-dt * 10));
    ud.weapon.rotation.x = lerp(ud.weapon.rotation.x, pose.rot.x, 1 - Math.exp(-dt * 10));
    ud.weapon.rotation.y = lerp(ud.weapon.rotation.y, pose.rot.y, 1 - Math.exp(-dt * 10));
    ud.weapon.rotation.z = lerp(ud.weapon.rotation.z, pose.rot.z, 1 - Math.exp(-dt * 10));

    ud.armR.position.copy(pose.rArmPos);
    ud.armR.rotation.copy(pose.rArmRot);
    ud.armL.position.copy(pose.lArmPos);
    ud.armL.rotation.copy(pose.lArmRot);
  }
}

function getEnemyWeaponPose(attack, guardDir, blocking) {
  let dir = attack.phase === 'idle' ? guardDir : attack.dir;
  let t = attack.timer;
  const pose = {
    pos: new THREE.Vector3(0.16, 1.25, -0.44),
    rot: new THREE.Euler(0.85, 0.0, 0.0),
    rArmPos: new THREE.Vector3(0.24, 1.28, -0.18),
    lArmPos: new THREE.Vector3(-0.08, 1.15, -0.20),
    rArmRot: new THREE.Euler(1.1, 0, -0.25),
    lArmRot: new THREE.Euler(1.0, 0, 0.28),
  };
  const guard = {
    top:    [0.22, 1.42, -0.42, 0.52, 0.02, -0.15],
    right:  [0.42, 1.16, -0.38, 0.92, 0.00, -0.82],
    bottom: [0.10, 1.02, -0.44, 1.42, 0.00, 0.08],
    left:   [-0.28, 1.16, -0.38, 0.92, 0.00, 0.82],
    thrust: [0.08, 1.20, -0.58, 1.20, 0.00, 0.0]
  };
  const g = guard[dir] || guard.top;
  pose.pos.set(g[0], g[1], g[2]);
  pose.rot.set(g[3], g[4], g[5]);

  if (blocking) {
    pose.pos.z -= 0.20;
    pose.rot.x -= 0.26;
  }

  if (attack.phase === 'windup') {
    const k = smoothstep(clamp(t / attack.windup, 0, 1));
    pose.pos.x += (dir === DIR.LEFT ? -0.28 : dir === DIR.RIGHT ? 0.28 : 0) * k;
    pose.pos.y += (dir === DIR.TOP ? 0.22 : dir === DIR.BOTTOM ? -0.18 : 0.04) * k;
    pose.pos.z += 0.22 * k;
  } else if (attack.phase === 'release') {
    const k = smoothstep(clamp(t / attack.release, 0, 1));
    if (dir === DIR.LEFT || dir === DIR.RIGHT) {
      pose.pos.x = lerp(dir === DIR.LEFT ? -0.58 : 0.58, dir === DIR.LEFT ? 0.48 : -0.48, k);
      pose.pos.y = 1.30 - 0.18 * Math.sin(k * Math.PI);
      pose.rot.z = lerp(dir === DIR.LEFT ? 1.05 : -1.05, dir === DIR.LEFT ? -0.9 : 0.9, k);
    } else if (dir === DIR.TOP) {
      pose.pos.y = lerp(1.65, 1.05, k);
      pose.rot.x = lerp(0.35, 1.55, k);
    } else if (dir === DIR.BOTTOM) {
      pose.pos.y = lerp(0.95, 1.45, k);
      pose.rot.x = lerp(1.55, 0.45, k);
    } else {
      pose.pos.z = lerp(-0.30, -1.0, k);
      pose.rot.x = 1.45;
    }
  }
  return pose;
}

function startGame() {
  document.getElementById('lobby').style.display = 'none';
  document.getElementById('topHud').style.display = 'flex';
  document.getElementById('bottomHud').style.display = 'block';
  document.getElementById('floating-log').style.display = 'block';
  renderer.domElement.requestPointerLock();
  gameRunning = true;
  resetGame();
}

function resetGame() {
  player.pos.set(0, 0, 4.2);
  player.vel.set(0, 0, 0);
  player.yaw = 0;
  player.pitch = 0;
  player.health = 100;
  player.stamina = 100;
  player.alive = true;
  player.attack = { phase: 'idle', dir: DIR.TOP, timer: 0, charge: 0, feints: 0, released: false, hitDone: false, oldDir: DIR.TOP };
  player.block = { active: false, dir: DIR.TOP, perfectWindow: 0 };
  player.combo = [];
  player.comboTimer = 0;
  player.riposte = 0;
  player.lastAction = 0;
  player.stagger = 0;
  input.yaw = 0;
  input.pitch = 0;
  input.guardDir = DIR.TOP;
  input.mouseDown = false;
  input.rightDown = false;
  input.blockPressedAt = -100;
  crossbowLoaded = true;
  crossbowCooldown = 0;
  enemy.reset();
  document.getElementById('end-banner').style.display = 'none';
  roundOver = false;
  logMsg('Nový souboj. Čti gard, neklikej naslepo.', '#ffffff');
}

function onMouseMove(e) {
  if (!gameRunning || !input.mouseLocked) return;
  const sens = 0.0022;
  input.yaw -= e.movementX * sens;
  input.pitch -= e.movementY * sens;
  input.pitch = clamp(input.pitch, -0.55, 0.55);
  input.recentMouseX += e.movementX;
  input.recentMouseY += e.movementY;

  if (Math.abs(input.recentMouseX) + Math.abs(input.recentMouseY) > 10) {
    const newDir = angleToDir(input.recentMouseX, input.recentMouseY, false);
    if (newDir !== input.guardDir) {
      input.guardDir = newDir;
      if (player.attack.phase === 'windup' && newDir !== player.attack.dir) {
        player.attack.feints += 1;
        player.attack.oldDir = player.attack.dir;
        player.attack.dir = newDir;
        player.stamina = clamp(player.stamina - 2.5, 0, 100);
        logMsg(`FEINT: změna směru na ${DIR_LABEL[newDir]}`, '#8fd3ff');
      }
    }
    input.recentMouseX *= 0.38;
    input.recentMouseY *= 0.38;
  }
}

function onMouseDown(e) {
  if (!gameRunning) return;
  if (e.button === 0) {
    if (!player.alive) return;
    if (player.attack.phase === 'idle' && player.stamina > 9 && player.stagger <= 0) {
      player.attack.phase = 'windup';
      player.attack.dir = input.guardDir;
      player.attack.oldDir = input.guardDir;
      player.attack.timer = 0;
      player.attack.charge = 0;
      player.attack.feints = 0;
      player.attack.hitDone = false;
    }
    input.mouseDown = true;
  }
  if (e.button === 2) {
    e.preventDefault();
    input.rightDown = true;
    input.blockPressedAt = performance.now() * 0.001;
    player.block.active = true;
    player.block.dir = input.guardDir;
    player.block.perfectWindow = 0.24;
  }
}

function onMouseUp(e) {
  if (!gameRunning) return;
  if (e.button === 0) {
    input.mouseDown = false;
    if (player.attack.phase === 'windup') releasePlayerAttack();
  }
  if (e.button === 2) {
    input.rightDown = false;
    player.block.active = false;
  }
}

function onKeyDown(e) {
  const k = e.key.toLowerCase();
  keys[k] = true;
  if (k === 'r' && gameRunning) resetGame();
  if (!gameRunning || !player.alive) return;
  if (k === 'e') {
    input.guardDir = DIR.THRUST;
    if (player.attack.phase === 'idle' && player.stamina > 8) {
      player.attack.phase = 'windup';
      player.attack.dir = DIR.THRUST;
      player.attack.timer = 0;
      player.attack.charge = 0;
      player.attack.feints = 0;
      player.attack.hitDone = false;
      setTimeout(() => { if (player.attack.phase === 'windup' && player.attack.dir === DIR.THRUST) releasePlayerAttack(); }, 280);
    }
  }
  if (k === 'f') tryClinch();
  if (k === 'q') fireCrossbow();
}
function onKeyUp(e) { keys[e.key.toLowerCase()] = false; }
window.addEventListener('contextmenu', e => e.preventDefault());

function releasePlayerAttack() {
  const min = player.attack.dir === DIR.THRUST ? 0.20 : 0.34;
  const now = performance.now() * 0.001;
  const spamWindow = now - player.lastAction < 0.42;
  player.attack.charge = clamp(player.attack.timer / 0.72, 0.2, 1.2);
  if (player.attack.timer < min) {
    player.attack.charge *= 0.42;
    logMsg('PŘÍLIŠ RYCHLÉ — SLABÝ ÚDER', '#cfcfcf');
  }
  if (spamWindow) {
    player.attack.charge *= 0.72;
    player.stamina = clamp(player.stamina - 6, 0, 100);
    logMsg('ZBRKLÉ ŘETĚZENÍ — ZTRÁTA TEMPA', '#d7b46a');
  }
  if (player.stamina < 18) {
    player.attack.charge *= 0.62;
    logMsg('NEMÁŠ DECH — RÁNA JE TĚŽKOPÁDNÁ', '#ffdd5a');
  }
  player.attack.phase = 'release';
  player.attack.timer = 0;
  player.attack.hitDone = false;
  const cost = player.attack.dir === DIR.THRUST ? 11 : 15 + player.attack.feints * 3.5;
  player.stamina = clamp(player.stamina - cost, 0, 100);
  player.lastAction = now;
}

function updatePlayer(dt) {
  if (!player.alive) return;
  player.yaw = input.yaw;
  player.pitch = input.pitch;
  const forward = directionVectorFromYaw(player.yaw);
  const right = rightVectorFromYaw(player.yaw);

  if (player.stagger > 0) {
    player.stagger -= dt;
    player.vel.multiplyScalar(0.86);
  } else {
    let move = new THREE.Vector3();
    if (keys.w) move.add(forward);
    if (keys.s) move.addScaledVector(forward, -1);
    if (keys.a) move.addScaledVector(right, -1);
    if (keys.d) move.add(right);
    if (move.lengthSq() > 0.001) {
      move.normalize();
      const speed = input.rightDown || player.attack.phase !== 'idle' ? 3.2 : 5.6;
      player.vel.addScaledVector(move, speed * dt);
    }
  }
  player.pos.addScaledVector(player.vel, dt);
  player.vel.multiplyScalar(0.82);
  keepInsideArena(player.pos);

  if (input.rightDown && player.attack.phase === 'idle') {
    player.block.active = true;
    player.block.dir = input.guardDir;
    player.stamina = clamp(player.stamina - dt * 2.8, 0, 100);
  } else if (!input.rightDown) {
    player.block.active = false;
  }
  if (player.block.perfectWindow > 0) player.block.perfectWindow -= dt;
  if (player.comboTimer > 0) player.comboTimer -= dt; else player.combo.length = 0;
  if (player.riposte > 0) player.riposte -= dt;

  updatePlayerAttack(dt);
  const busy = player.attack.phase !== 'idle' || player.block.active || player.stagger > 0;
  player.stamina = clamp(player.stamina + dt * (busy ? 5.2 : 17), 0, 100);
  updateCamera(dt);
  updateFirstPersonWeapon(dt);
}

function updatePlayerAttack(dt) {
  const a = player.attack;
  if (a.phase === 'idle') return;
  a.timer += dt;
  if (a.phase === 'windup') {
    a.charge = clamp(a.timer / 0.7, 0, 1.2);
    if (a.timer > 1.15) {
      // dlouhé držení unavuje a varuje soupeře
      player.stamina = clamp(player.stamina - dt * 8, 0, 100);
    }
  } else if (a.phase === 'release') {
    const activeStart = a.dir === DIR.THRUST ? 0.08 : 0.14;
    const activeEnd = a.dir === DIR.THRUST ? 0.26 : 0.38;
    if (!a.hitDone && a.timer > activeStart && a.timer < activeEnd) {
      tryPlayerHit();
    }
    const releaseLen = a.dir === DIR.THRUST ? 0.34 : 0.47;
    if (a.timer >= releaseLen) { a.phase = 'recovery'; a.timer = 0; }
  } else if (a.phase === 'recovery') {
    const recovery = a.dir === DIR.THRUST ? 0.38 : 0.56 + a.feints * 0.06;
    if (a.timer >= recovery) { a.phase = 'idle'; a.timer = 0; a.feints = 0; }
  }
}

function tryPlayerHit() {
  const dist = distXZ(player.pos, enemy.pos);
  const reach = player.attack.dir === DIR.THRUST ? 2.7 : 2.25;
  const toEnemy = new THREE.Vector3().subVectors(enemy.pos, player.pos).normalize();
  const facing = directionVectorFromYaw(player.yaw).dot(toEnemy);
  if (dist > reach || facing < 0.58 || !enemy.alive) return;

  player.attack.hitDone = true;
  let raw = player.attack.dir === DIR.THRUST ? 16 : 20;
  let stam = player.attack.dir === DIR.THRUST ? 22 : 29;
  raw *= clamp(player.attack.charge, 0.25, 1.18);
  stam *= clamp(player.attack.charge, 0.35, 1.25);
  if (player.riposte > 0) { raw *= 1.35; stam *= 1.25; logMsg('RIPOSTE BONUS', '#8fd3ff'); }
  if (player.stamina < 12) { raw *= 0.55; stam *= 0.70; logMsg('ÚTOK BEZ DECHU — MALÁ SÍLA', '#ffdd5a'); }

  // bonus za krok vpřed přesně při zásahu
  const forward = directionVectorFromYaw(player.yaw);
  const footwork = player.vel.dot(forward);
  if (footwork > 0.55) { raw *= 1.12; stam *= 1.18; logMsg('KROK DO RÁNY', '#8fd3ff'); }

  const comboSource = registerCombo(player.attack.dir);
  if (comboSource) { raw *= 1.22; stam *= 1.28; }

  enemy.takeHit(raw, stam, player.attack.dir, comboSource ? 'combo' : 'normal');
  timeScale = 0.32;
  setTimeout(() => { timeScale = 1; }, 80);
  cameraShake = Math.max(cameraShake, 0.022);
}

function registerCombo(dir) {
  player.combo.push(dir);
  player.combo = player.combo.slice(-4);
  player.comboTimer = 1.7;
  const seq = player.combo.join('-');
  const combos = {
    'left-right-top': 'KOMBO: ZMĚNA LINIE',
    'right-left-bottom': 'KOMBO: PROLOMENÍ SPODKEM',
    'top-left-right': 'KOMBO: TLAK NA GARD',
    'bottom-top-thrust': 'KOMBO: BOD PO OTEVŘENÍ'
  };
  for (const [pattern, name] of Object.entries(combos)) {
    if (seq.endsWith(pattern)) {
      logMsg(name, '#66d9ff');
      player.combo.length = 0;
      return name;
    }
  }
  return null;
}

function enemyAttackHitsPlayer(dir) {
  const correctBlock = player.block.active && sameDir(player.block.dir, dir) && player.stamina > 4;
  const perfect = correctBlock && player.block.perfectWindow > 0;

  if (perfect) {
    enemy.stagger = 0.82;
    enemy.attack.phase = 'recovery';
    enemy.attack.timer = 0;
    enemy.stamina = clamp(enemy.stamina - 18, 0, 100);
    if (enemy.stamina <= 8) enemy.health = clamp(enemy.health - 5, 0, 100);
    player.stamina = clamp(player.stamina - 8, 0, 100);
    player.riposte = 1.45;
    spawnSparks(player.pos.clone().add(directionVectorFromYaw(player.yaw).multiplyScalar(1.1)).add(new THREE.Vector3(0, 1.35, 0)), 0x77ccff, 22);
    logMsg('MISTRNÝ KRYT — SOUPEŘ ZTRATIL TEMPO', '#8fd3ff');
    if (enemy.health <= 0) enemy.die();
    return;
  }

  if (correctBlock) {
    player.stamina = clamp(player.stamina - 22, 0, 100);
    spawnSparks(player.pos.clone().add(directionVectorFromYaw(player.yaw).multiplyScalar(1.0)).add(new THREE.Vector3(0, 1.3, 0)), 0xffd36d, 14);
    logMsg('VYKRYTO, ALE STOJÍ TO DECH', '#d8d8d8');
    if (player.stamina <= 5) {
      player.stagger = 0.55;
      logMsg('TVŮJ GARD JE PROLOMEN', '#ffdd5a');
    }
    return;
  }

  let raw = 18;
  let stam = 26;
  if (player.stamina > 18) {
    player.stamina = clamp(player.stamina - stam, 0, 100);
    raw *= 0.25;
    logMsg('ZÁSAH VSAKOVANÝ DO VÝDRŽE', '#f0c65a');
  } else {
    raw *= 1.12;
    player.stamina = clamp(player.stamina - 8, 0, 100);
    logMsg('ČISTÝ ZÁSAH DO ZDRAVÍ', '#ff4040');
  }
  player.health = clamp(player.health - raw, 0, 100);
  player.stagger = clamp(raw / 38, 0.18, 0.65);
  cameraShake = Math.max(cameraShake, 0.045);
  bloodFlash = Math.max(bloodFlash, 0.55);
  if (player.health <= 0) killPlayer();
}

function tryClinch() {
  if (!enemy.alive || !player.alive) return;
  const dist = distXZ(player.pos, enemy.pos);
  if (dist > 1.18) { logMsg('MOC DALEKO NA KLINČ', '#999'); return; }
  if (player.stamina < 18) { logMsg('NEMÁŠ DECH NA KLINČ', '#ffdd5a'); return; }
  const win = player.stamina + Math.random() * 30 > enemy.stamina + Math.random() * 25;
  player.stamina = clamp(player.stamina - 16, 0, 100);
  if (win) {
    enemy.stamina = clamp(enemy.stamina - 26, 0, 100);
    enemy.stagger = 0.65;
    const push = new THREE.Vector3().subVectors(enemy.pos, player.pos).normalize();
    enemy.vel.addScaledVector(push, 3.2);
    logMsg('VYHRANÝ KLINČ — SOUPEŘ ODKRYTÝ', '#8fd3ff');
  } else {
    player.stagger = 0.48;
    player.vel.addScaledVector(new THREE.Vector3().subVectors(player.pos, enemy.pos).normalize(), 2.3);
    logMsg('PROHRANÝ KLINČ', '#ff705a');
  }
}

function fireCrossbow() {
  if (!crossbowLoaded || crossbowCooldown > 0 || !enemy.alive) {
    logMsg('KUŠE NENÍ PŘIPRAVENÁ', '#999');
    return;
  }
  crossbowLoaded = false;
  crossbowCooldown = 8.0;
  const dist = distXZ(player.pos, enemy.pos);
  const toEnemy = new THREE.Vector3().subVectors(enemy.pos, player.pos).normalize();
  const facing = directionVectorFromYaw(player.yaw).dot(toEnemy);
  player.stamina = clamp(player.stamina - 10, 0, 100);
  if (dist < 6.0 && facing > 0.82) {
    enemy.stamina = clamp(enemy.stamina - 38, 0, 100);
    enemy.health = clamp(enemy.health - (enemy.stamina < 25 ? 18 : 5), 0, 100);
    enemy.stagger = 0.8;
    spawnSparks(enemy.pos.clone().add(new THREE.Vector3(0, 1.45, 0)), 0x999999, 18);
    logMsg('VÝSTŘEL Z KUŠE — TVRDÝ IMPAKT', '#ffffff');
    if (enemy.health <= 0) enemy.die();
  } else {
    logMsg('VÝSTŘEL MINUL', '#bbbbbb');
  }
}

function killPlayer() {
  player.alive = false;
  showEnd('PORÁŽKA', false);
}

function showEnd(text, victory) {
  const end = document.getElementById('end-banner');
  const title = document.getElementById('end-title');
  if (!roundOver) {
    if (victory) score.player += 1;
    else score.enemy += 1;
    roundOver = true;
  }
  title.textContent = text;
  title.style.color = victory ? '#31d286' : '#d12b2b';
  end.style.display = 'flex';
}

function updateCamera(dt) {
  camera.position.copy(player.pos).add(new THREE.Vector3(0, 1.62, 0));
  const shake = cameraShake;
  if (shake > 0.001) {
    camera.position.x += (Math.random() - 0.5) * shake;
    camera.position.y += (Math.random() - 0.5) * shake;
    camera.position.z += (Math.random() - 0.5) * shake;
    cameraShake *= 0.86;
  }
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;
}

function updateFirstPersonWeapon(dt) {
  const vw = player.viewWeapon.group;
  const pose = getFirstPersonPose();
  const speed = player.attack.phase === 'idle' ? 11 : 13;
  vw.position.lerp(pose.pos, 1 - Math.exp(-dt * speed));
  vw.rotation.x = lerp(vw.rotation.x, pose.rot.x, 1 - Math.exp(-dt * speed));
  vw.rotation.y = lerp(vw.rotation.y, pose.rot.y, 1 - Math.exp(-dt * speed));
  vw.rotation.z = lerp(vw.rotation.z, pose.rot.z, 1 - Math.exp(-dt * speed));
}

function getFirstPersonPose() {
  const dir = player.attack.phase === 'idle' ? input.guardDir : player.attack.dir;
  const guard = {
    top:    { pos:new THREE.Vector3(0.35, -0.64, -0.98), rot:new THREE.Euler(-0.72, 0.02, -0.18) },
    right:  { pos:new THREE.Vector3(0.55, -0.62, -1.02), rot:new THREE.Euler(-0.92, 0.05, -0.86) },
    bottom: { pos:new THREE.Vector3(0.32, -0.78, -0.98), rot:new THREE.Euler(-1.36, 0.02, 0.05) },
    left:   { pos:new THREE.Vector3(0.08, -0.62, -1.02), rot:new THREE.Euler(-0.92, -0.05, 0.86) },
    thrust: { pos:new THREE.Vector3(0.34, -0.68, -1.18), rot:new THREE.Euler(-1.42, 0.0, 0.0) }
  };
  const p = { pos: guard[dir].pos.clone(), rot: guard[dir].rot.clone() };
  const a = player.attack;
  if (player.block.active) {
    p.pos.z -= 0.08;
    p.pos.y += 0.05;
    p.rot.x += 0.16;
    return p;
  }
  if (a.phase === 'windup') {
    const k = smoothstep(clamp(a.timer / 0.72, 0, 1));
    p.pos.z += 0.22 * k;
    p.pos.y += (dir === DIR.TOP ? 0.22 : dir === DIR.BOTTOM ? -0.10 : 0.04) * k;
    p.pos.x += (dir === DIR.LEFT ? -0.22 : dir === DIR.RIGHT ? 0.22 : 0) * k;
    p.rot.z += (dir === DIR.LEFT ? 0.36 : dir === DIR.RIGHT ? -0.36 : 0) * k;
  } else if (a.phase === 'release') {
    const len = dir === DIR.THRUST ? 0.34 : 0.47;
    const k = smoothstep(clamp(a.timer / len, 0, 1));
    if (dir === DIR.THRUST) {
      p.pos.z = lerp(-1.0, -2.08, Math.sin(k * Math.PI));
      p.rot.x = -1.55;
    } else if (dir === DIR.TOP) {
      p.pos.y = lerp(-0.35, -0.82, k);
      p.pos.z = lerp(-0.92, -1.42, Math.sin(k * Math.PI));
      p.rot.x = lerp(-0.35, -1.55, k);
    } else if (dir === DIR.BOTTOM) {
      p.pos.y = lerp(-0.90, -0.42, k);
      p.pos.z = lerp(-0.92, -1.38, Math.sin(k * Math.PI));
      p.rot.x = lerp(-1.55, -0.42, k);
    } else if (dir === DIR.LEFT || dir === DIR.RIGHT) {
      const startX = dir === DIR.LEFT ? -0.18 : 0.72;
      const endX = dir === DIR.LEFT ? 0.78 : -0.18;
      p.pos.x = lerp(startX, endX, k);
      p.pos.z = lerp(-0.90, -1.44, Math.sin(k * Math.PI));
      p.rot.z = lerp(dir === DIR.LEFT ? 1.20 : -1.20, dir === DIR.LEFT ? -0.95 : 0.95, k);
    }
  } else if (a.phase === 'recovery') {
    const k = Math.sin(clamp(a.timer / 0.55, 0, 1) * Math.PI);
    p.pos.y -= 0.06 * k;
    p.pos.z += 0.08 * k;
  }
  return p;
}

function keepInsideArena(pos) {
  const r = Math.sqrt(pos.x * pos.x + pos.z * pos.z);
  if (r > 7.65) {
    pos.x = pos.x / r * 7.65;
    pos.z = pos.z / r * 7.65;
  }
}

function updateHUD(dt) {
  const hp = Math.ceil(player.health), sp = Math.ceil(player.stamina);
  const eh = Math.ceil(enemy.health), es = Math.ceil(enemy.stamina);
  document.getElementById('pHealth').style.width = `${hp}%`;
  document.getElementById('pStamina').style.width = `${sp}%`;
  document.getElementById('eHealth').style.width = `${eh}%`;
  document.getElementById('eStamina').style.width = `${es}%`;
  document.getElementById('pHealthTxt').textContent = `${hp} / 100`;
  document.getElementById('pStaminaTxt').textContent = `${sp}`;
  document.getElementById('eHealthTxt').textContent = `${eh} / 100`;
  document.getElementById('eStaminaTxt').textContent = `${es}`;

  let state = 'PŘIPRAVEN';
  if (player.attack.phase === 'windup') state = `NÁPŘAH ${DIR_LABEL[player.attack.dir]}${player.attack.feints ? ' / FEINT' : ''}`;
  else if (player.attack.phase === 'release') state = `ÚTOK ${DIR_LABEL[player.attack.dir]}`;
  else if (player.attack.phase === 'recovery') state = 'NÁVRAT PO ÚTOKU';
  else if (player.block.active) state = `BLOK ${DIR_LABEL[player.block.dir]}`;
  else if (crossbowCooldown > 0) state = `KUŠE SE NABÍJÍ ${crossbowCooldown.toFixed(1)} s`;
  document.getElementById('combatState').textContent = state;
  document.getElementById('hintLine').textContent = enemy.alive ? `Soupeř: ${enemy.attack.phase === 'idle' ? (enemy.blocking ? 'blokuje ' + DIR_LABEL[enemy.guardDir] : 'hledá tempo') : 'útočí ' + DIR_LABEL[enemy.attack.dir]}` : 'stiskni R';
  const scoreEl = document.getElementById('scoreLine');
  if (scoreEl) scoreEl.textContent = `SKÓRE ${score.player} : ${score.enemy}`;
  const comboEl = document.getElementById('comboLine');
  if (comboEl) {
    const comboText = player.combo.length ? player.combo.map(d => DIR_LABEL[d]).join(' → ') : 'žádné';
    comboEl.innerHTML = `<span class="key">KOMBO</span> ${comboText}`;
  }

  for (const [dir, id] of Object.entries(DIR_UI)) {
    const el = document.getElementById(id);
    el.classList.toggle('active', input.guardDir === dir || player.attack.dir === dir && player.attack.phase !== 'idle');
    el.classList.toggle('block', player.block.active && player.block.dir === dir);
    el.classList.toggle('parry', player.block.active && player.block.dir === dir && player.block.perfectWindow > 0);
  }

  if (bloodFlash > 0) {
    bloodFlash = Math.max(0, bloodFlash - dt * 1.8);
    document.getElementById('blood-flash').style.opacity = bloodFlash;
  } else {
    document.getElementById('blood-flash').style.opacity = 0;
  }
}

function logMsg(text, color = '#eee') {
  const box = document.getElementById('floating-log');
  const div = document.createElement('div');
  div.className = 'log-msg';
  div.style.color = color;
  div.textContent = text;
  box.appendChild(div);
  setTimeout(() => div.remove(), 1200);
}

function spawnSparks(position, color, count = 10) {
  const geo = new THREE.BoxGeometry(0.035, 0.035, 0.035);
  const mat = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mat);
    m.position.copy(position);
    scene.add(m);
    particles.push({ mesh:m, life:0.35 + Math.random() * 0.35, vel:new THREE.Vector3((Math.random()-0.5)*4, Math.random()*3+1, (Math.random()-0.5)*4) });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    p.vel.y -= 7.5 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    if (p.life <= 0 || p.mesh.position.y < 0) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  }
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function loop(ts) {
  requestAnimationFrame(loop);
  if (!lastTime) lastTime = ts;
  let dt = Math.min((ts - lastTime) / 1000, 0.05);
  lastTime = ts;
  dt *= timeScale;

  torchLights.forEach(t => {
    const flick = Math.sin(ts * 0.01 + t.userData.seed) * Math.cos(ts * 0.007 + t.userData.seed);
    t.userData.l.intensity = 1.8 + flick * 0.55;
    t.userData.flame.scale.setScalar(1 + flick * 0.14);
  });

  if (gameRunning) {
    if (crossbowCooldown > 0) {
      crossbowCooldown = Math.max(0, crossbowCooldown - dt);
      if (crossbowCooldown <= 0) { crossbowLoaded = true; logMsg('KUŠE JE ZNOVU PŘIPRAVENÁ', '#ddd'); }
    }
    updatePlayer(dt);
    enemy.update(dt);
    resolveBodyCollision();
    updateParticles(dt);
    updateHUD(dt);
  }

  renderer.render(scene, camera);
}

function resolveBodyCollision() {
  if (!enemy.alive || !player.alive) return;
  const d = distXZ(player.pos, enemy.pos);
  const minD = 0.82;
  if (d > 0.0001 && d < minD) {
    const push = new THREE.Vector3().subVectors(player.pos, enemy.pos).normalize();
    const overlap = minD - d;
    player.pos.addScaledVector(push, overlap * 0.45);
    enemy.pos.addScaledVector(push, -overlap * 0.55);
    if (enemy.clinchTimer <= 0) {
      logMsg('KLINČ — STISKNI F PRO ODSTRČENÍ', '#ffdd5a');
      enemy.clinchTimer = 1.0;
    }
  }
  if (enemy.clinchTimer > 0) enemy.clinchTimer -= 0.016;
}

init();
