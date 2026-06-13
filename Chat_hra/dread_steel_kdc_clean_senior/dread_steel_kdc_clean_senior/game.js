/*
  DREAD & STEEL — CLEAN FIRST-PERSON DUEL
  Design goal: čitelný KCD-like souboj, ne chaotická fyzika.
  Core loop: guard direction → deliberate windup → short hit window → recovery.
*/

'use strict';

const DIRS = ['up', 'right', 'down', 'left', 'thrust'];
const DIR_LABEL = { up: 'shora', right: 'zprava', down: 'zdola', left: 'zleva', thrust: 'bod' };
const DIR_TO_ROSE = { up: 'rose-up', right: 'rose-right', down: 'rose-down', left: 'rose-left', thrust: 'rose-thrust' };
const ARENA_RADIUS = 7.1;
const PLAYER_EYE = 1.56;

const ATTACK = {
  windup: 0.34,
  swing: 0.22,
  recovery: 0.34,
  staminaCost: 10,
  feintCost: 5,
  baseDamage: 24,
  thrustDamage: 18,
  hitStart: 0.055,
  hitEnd: 0.175,
};

const ENEMY_ATTACK = {
  windup: 0.48,
  swing: 0.28,
  recovery: 0.55,
  hitStart: 0.08,
  hitEnd: 0.22,
  damage: 21,
};

// ==================== WEAPON SYSTEM ====================
const WEAPONS = {
  sword: {
    name: 'Meč',
    icon: '⚔️',
    damage: 24,
    thrustDamage: 18,
    staminaCost: 10,
    reach: 2.35,
    thrustReach: 2.55,
    windupMul: 1.0,
    swingMul: 1.0,
    recoveryMul: 1.0,
    color: '#d8d8d4',
    edgeColor: '#f2f2ee',
    blockPierce: 0,        // 0 = normální blok, 1 = plně ignoruje blok
    staminaDamageMul: 1.0, // násobič poškození staminy
    stats: 'Rychlý · Poškození 24 · Dosah 2.4m',
  },
  axe: {
    name: 'Sekera',
    icon: '🪓',
    damage: 32,
    thrustDamage: 12,
    staminaCost: 14,
    reach: 2.15,
    thrustReach: 2.35,
    windupMul: 1.2,
    swingMul: 1.15,
    recoveryMul: 1.25,
    color: '#c8c0b8',
    edgeColor: '#e8e0d8',
    blockPierce: 0.3,
    staminaDamageMul: 1.5,
    stats: 'Střední · Poškození 32 · Dosah 2.2m · Ničí výdrž',
  },
  mace: {
    name: 'Palcát',
    icon: '🔨',
    damage: 38,
    thrustDamage: 10,
    staminaCost: 18,
    reach: 1.95,
    thrustReach: 2.15,
    windupMul: 1.4,
    swingMul: 1.3,
    recoveryMul: 1.4,
    color: '#888888',
    edgeColor: '#aaaaaa',
    blockPierce: 0.6,
    staminaDamageMul: 1.8,
    stats: 'Pomalý · Poškození 38 · Dosah 2.0m · Drtí bloky',
  },
  spear: {
    name: 'Kopí',
    icon: '🔱',
    damage: 18,
    thrustDamage: 28,
    staminaCost: 8,
    reach: 2.55,
    thrustReach: 2.85,
    windupMul: 0.85,
    swingMul: 0.8,
    recoveryMul: 0.9,
    color: '#c0b898',
    edgeColor: '#d8d0b0',
    blockPierce: 0,
    staminaDamageMul: 0.7,
    stats: 'Rychlý · Poškození 18 · Dosah 2.6m · Silný bod',
  },
};

let selectedWeapon = 'sword'; // výchozí

function selectWeapon(type) {
  selectedWeapon = type;
  // Update button visuals
  document.querySelectorAll('.wpn-btn').forEach(b => {
    b.classList.remove('active');
    b.style.borderColor = 'rgba(255,255,255,0.15)';
    b.style.background = 'rgba(255,255,255,0.03)';
    b.style.color = '#999';
    b.style.boxShadow = 'none';
  });
  const btn = document.getElementById('wpn' + type.charAt(0).toUpperCase() + type.slice(1));
  if (btn) {
    btn.classList.add('active');
    btn.style.borderColor = 'var(--gold2)';
    btn.style.background = 'rgba(214,168,79,0.2)';
    btn.style.color = 'white';
    btn.style.boxShadow = '0 0 20px rgba(214,168,79,0.3)';
  }
  // Update stats text
  const statsEl = document.getElementById('weaponStats');
  if (statsEl && WEAPONS[type]) {
    statsEl.textContent = WEAPONS[type].icon + ' ' + WEAPONS[type].stats;
  }
  AudioSynth.playUIClick();
}

// Expose to global scope
window.selectWeapon = selectWeapon;


const dom = {};
let scene, camera, renderer, clock;
let player, enemy;
let weaponModel;
let weaponTrail = [];
let particles = [];
let torches = [];
let gameRunning = false;
let pointerLocked = false;
let score = { p: 0, e: 0 };
let yaw = 0;
let pitch = 0;
let activeDir = 'right';
let blockHeld = false;
let blockDir = 'right';
let parryTimer = 0;
let riposteTimer = 0;
let clinchTimer = 0;
let crossbowLoaded = true;
let crossbowCooldown = 0;
let comboCount = 0;
let comboTimer = 0;
let cameraShake = 0;
let bloodFlashTimer = 0;

// --- Ddual Prototype Custom Combat Globals ---
let bolts = [];
let recoilPos = new THREE.Vector3();
let recoilRot = new THREE.Vector3();
let clinchMashCount = 0;
let clinchAIPower = 0;
let swayX = 0;
let swayY = 0;
let clinchProgress = 50;
let perfectBlockActive = false;
let columns = [];
let touchControlsActive = false;
let leftTouchId = null;
let rightTouchId = null;
let dragTouchId = null;
let lastDragX = 0;
let lastDragY = 0;
let bloodGroundDecals = [];
let screenShakeEl = null;

const COMBOS = [
  {
    sequence: ['up', 'right', 'left'],
    name: 'Změna linie',
    color: '#3ae7ff',
    damageMultiplier: 1.5,
    staggerEnemy: 0.8
  },
  {
    sequence: ['left', 'right', 'thrust'],
    name: 'Drtivý bod',
    color: '#ffd700',
    damageMultiplier: 1.6,
    staggerEnemy: 0.95
  }
];

// ==================== PROCEDURAL AUDIO SYNTHESIZER v2 ====================
const AudioSynth = {
  ctx: null,
  masterGain: null,
  ambientNodes: [],
  stepTimer: 0,
  stepSide: 0, // 0 = left, 1 = right
  
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.error("AudioContext not supported", e);
    }
  },

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  // ==================== AMBIENT ====================
  startAmbient() {
    this.init();
    if (!this.ctx || this.ambientNodes.length > 0) return;
    
    // Wind drone
    const windGain = this.ctx.createGain();
    windGain.gain.value = 0.03;
    windGain.connect(this.masterGain);
    
    const windOsc = this.ctx.createOscillator();
    windOsc.type = 'sawtooth';
    windOsc.frequency.value = 55;
    
    const windFilter = this.ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.value = 180;
    windFilter.Q.value = 0.5;
    
    windOsc.connect(windFilter);
    windFilter.connect(windGain);
    windOsc.start();
    this.ambientNodes.push({ osc: windOsc, gain: windGain, filter: windFilter, type: 'wind' });

    // Torch crackle (filtered noise)
    const torchGain = this.ctx.createGain();
    torchGain.gain.value = 0.04;
    torchGain.connect(this.masterGain);
    this.ambientNodes.push({ gain: torchGain, type: 'torch' });

    // Distant metal clanks (random impulse)
    this._scheduleMetalClank();
  },

  stopAmbient() {
    this.ambientNodes.forEach(n => {
      try { n.osc?.stop(); } catch(e) {}
      try { n.gain?.disconnect(); } catch(e) {}
    });
    this.ambientNodes = [];
    if (this._metalTimeout) clearTimeout(this._metalTimeout);
  },

  _scheduleMetalClank() {
    if (!this.ctx || this.ambientNodes.length === 0) return;
    const delay = 4 + Math.random() * 8;
    this._metalTimeout = setTimeout(() => {
      if (this.ambientNodes.length === 0) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(200 + Math.random() * 300, now);
      osc.frequency.exponentialRampToValueAtTime(80, now + 0.3);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.02, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.4);
      this._scheduleMetalClank();
    }, delay * 1000);
  },

  updateAmbient(dt) {
    if (!this.ctx || this.ambientNodes.length === 0) return;
    const now = this.ctx.currentTime;
    
    this.ambientNodes.forEach(n => {
      if (n.type === 'wind') {
        const mod = Math.sin(now * 0.3) * 0.3 + Math.sin(now * 0.7) * 0.2 + Math.sin(now * 1.3) * 0.15;
        n.gain.gain.setTargetAtTime(0.025 + mod * 0.015, now, 0.5);
        n.filter.frequency.setTargetAtTime(160 + mod * 50, now, 0.5);
      }
      if (n.type === 'torch') {
        const crackle = Math.random() * 0.02;
        n.gain.gain.setTargetAtTime(0.035 + crackle, now, 0.1);
      }
    });

    // Generate torch crackle noise
    if (Math.random() < 0.3) {
      this._playTorchCrackle();
    }
  },

  _playTorchCrackle() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.04);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i/bufferSize, 2);
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 2000 + Math.random() * 2000;
    filter.Q.value = 8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.015, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);
  },

  // ==================== FOOTSTEPS ====================
  playFootstep(speed, surface = 'stone') {
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const vol = Math.min(0.08, speed * 0.012);
    
    // Stone step: short filtered noise + low thud
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.06);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i/bufferSize, 3);
      data[i] = (Math.random() * 2 - 1) * env;
    }
    
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = surface === 'stone' ? 400 : surface === 'metal' ? 600 : 250;
    filter.frequency.value = baseFreq + Math.random() * 200;
    filter.Q.value = 1.5;
    
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    
    noise.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    noise.start(now);

    // Low thud
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 40 + Math.random() * 20;
    const oscGain = this.ctx.createGain();
    oscGain.gain.setValueAtTime(vol * 0.6, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  },

  // ==================== SWING / WEAPON ====================
  playSwing(speed, weaponType = 'sword') {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    // Different whoosh characteristics per weapon
    const configs = {
      sword: { baseFreq: 180, q: 3.0, vol: 0.18 },
      axe: { baseFreq: 140, q: 2.5, vol: 0.22 },
      mace: { baseFreq: 110, q: 2.0, vol: 0.25 },
      spear: { baseFreq: 200, q: 3.5, vol: 0.15 },
    };
    const cfg = configs[weaponType] || configs.sword;
    
    const bufferSize = Math.floor(ctx.sampleRate * 0.4);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = cfg.q;
    filter.frequency.setValueAtTime(cfg.baseFreq, now);
    filter.frequency.exponentialRampToValueAtTime(cfg.baseFreq * 1.8, now + 0.22);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(Math.min(cfg.vol, speed * 0.015), now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
  },

  playClash(intensity, weaponType = 'sword') {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    const configs = {
      sword: { freqs: [300, 440, 580, 900, 1300, 1800, 2500], vol: 0.28 },
      axe: { freqs: [250, 380, 500, 750, 1100, 1500, 2000], vol: 0.32 },
      mace: { freqs: [180, 280, 400, 600, 850, 1200, 1600], vol: 0.35 },
      spear: { freqs: [350, 500, 650, 1000, 1400, 2000, 2800], vol: 0.22 },
    };
    const cfg = configs[weaponType] || configs.sword;
    
    const duration = 0.16 + intensity * 0.16;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(intensity * cfg.vol, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    masterGain.connect(this.masterGain);
    
    cfg.freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.95, now + duration);
      const oscGain = ctx.createGain();
      const decay = duration * (1.0 - (idx / cfg.freqs.length) * 0.6);
      oscGain.gain.setValueAtTime(0.05, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + decay);
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + duration);
    });
    
    // Impact click
    const noiseSize = Math.floor(ctx.sampleRate * 0.015);
    const noiseBuffer = ctx.createBuffer(1, noiseSize, ctx.sampleRate);
    const nd = noiseBuffer.getChannelData(0);
    for(let i = 0; i < noiseSize; i++) nd[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(intensity * 0.25, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.012);
    noise.connect(noiseGain);
    noiseGain.connect(masterGain);
    noise.start(now);
  },

  playHit(intensity, weaponType = 'sword') {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    const configs = {
      sword: { lowFreq: 85, vol: 0.4, crunchFreq: 250 },
      axe: { lowFreq: 65, vol: 0.5, crunchFreq: 200 },
      mace: { lowFreq: 45, vol: 0.6, crunchFreq: 150 },
      spear: { lowFreq: 100, vol: 0.35, crunchFreq: 300 },
    };
    const cfg = configs[weaponType] || configs.sword;
    
    const duration = 0.2;
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(intensity * cfg.vol, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    masterGain.connect(this.masterGain);
    
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(cfg.lowFreq, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + 0.12);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.7, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(oscGain);
    oscGain.connect(masterGain);
    osc.start(now);
    osc.stop(now + duration);
    
    // Crunch noise
    const bufferSize = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(cfg.crunchFreq, now);
    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.35, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(masterGain);
    noise.start(now);
    noise.stop(now + duration);
  },

  playBlock(intensity, weaponType = 'sword') {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    const configs = {
      sword: { freqs: [140, 200, 310, 440], vol: 0.3, duration: 0.12 },
      axe: { freqs: [120, 180, 280, 380], vol: 0.35, duration: 0.14 },
      mace: { freqs: [100, 150, 240, 320], vol: 0.4, duration: 0.16 },
      spear: { freqs: [160, 230, 350, 480], vol: 0.25, duration: 0.11 },
    };
    const cfg = configs[weaponType] || configs.sword;
    
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(intensity * cfg.vol, now);
    masterGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.duration);
    masterGain.connect(this.masterGain);
    
    cfg.freqs.forEach(f => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now);
      const oscGain = ctx.createGain();
      oscGain.gain.setValueAtTime(0.12, now);
      oscGain.gain.exponentialRampToValueAtTime(0.001, now + cfg.duration);
      osc.connect(oscGain);
      oscGain.connect(masterGain);
      osc.start(now);
      osc.stop(now + cfg.duration);
    });
  },

  playGrunt(pitchScale, isEnemy = false) {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    const baseFreq = isEnemy ? 75 : 85;
    osc1.frequency.setValueAtTime(baseFreq * pitchScale, now);
    osc1.frequency.linearRampToValueAtTime((baseFreq - 20) * pitchScale, now + 0.16);
    
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime((baseFreq + 3) * pitchScale, now);
    osc2.frequency.linearRampToValueAtTime((baseFreq - 25) * pitchScale, now + 0.16);
    
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isEnemy ? 180 : 200, now);
    filter.Q.value = 1.6;
    
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    
    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.2);
    osc2.stop(now + 0.2);
  },

  playCrossbowFire() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    // String snap
    const bufferSize = Math.floor(ctx.sampleRate * 0.15);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for(let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, now);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.35, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(now);
    
    // Snap oscillator
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(130, now);
    osc.frequency.exponentialRampToValueAtTime(35, now + 0.08);
    const oscGain = ctx.createGain();
    oscGain.gain.setValueAtTime(0.4, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(oscGain);
    oscGain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  },

  playReload() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const clicks = [0.1, 0.4, 0.7];
    clicks.forEach(delay => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(320, now + delay);
      osc.frequency.exponentialRampToValueAtTime(100, now + delay + 0.04);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.08, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now + delay);
      osc.stop(now + delay + 0.05);
    });
  },

  // ==================== FANFÁRY ====================
  playVictory() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    // Triumphant chord progression: C-E-G-C (power chord)
    const notes = [
      { freq: 523, delay: 0, dur: 0.6 },     // C5
      { freq: 659, delay: 0.12, dur: 0.5 },   // E5
      { freq: 784, delay: 0.24, dur: 0.5 },   // G5
      { freq: 1047, delay: 0.36, dur: 0.8 },  // C6
    ];
    
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + n.delay);
      g.gain.linearRampToValueAtTime(0.1, now + n.delay + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur);
    });
  },

  playDefeat() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    
    // Sad descending notes
    const notes = [
      { freq: 392, delay: 0, dur: 0.5 },
      { freq: 349, delay: 0.15, dur: 0.5 },
      { freq: 330, delay: 0.3, dur: 0.5 },
      { freq: 262, delay: 0.45, dur: 0.8 },
    ];
    
    notes.forEach(n => {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.delay);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + n.delay);
      g.gain.linearRampToValueAtTime(0.08, now + n.delay + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.dur);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now + n.delay);
      osc.stop(now + n.delay + n.dur);
    });
  },

  // ==================== UI SOUNDS ====================
  playUIClick() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(800, now);
    osc.frequency.exponentialRampToValueAtTime(600, now + 0.06);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.08);
  },

  playUIHover() {
    this.init();
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(500, now);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.03, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }
};

const input = { w: false, a: false, s: false, d: false, shift: false };

function $(id) { return document.getElementById(id); }

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function smooth01(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
function vec3(x, y, z) { return new THREE.Vector3(x, y, z); }

function init() {
  Object.assign(dom, {
    lobby: $('lobby'),
    topHud: $('topHud'),
    bottomHud: $('bottomHud'),
    reticle: $('reticle'),
    directionRose: $('directionRose'),
    pHealth: $('pHealth'),
    pHealthTxt: $('pHealthTxt'),
    pStamina: $('pStamina'),
    pStaminaTxt: $('pStaminaTxt'),
    eHealth: $('eHealth'),
    eHealthTxt: $('eHealthTxt'),
    eStamina: $('eStamina'),
    eStaminaTxt: $('eStaminaTxt'),
    scoreLine: $('scoreLine'),
    combatState: $('combatState'),
    enemyIntent: $('enemyIntent'),
    floatingLog: $('floatingLog'),
    bloodFlash: $('bloodFlash'),
    endBanner: $('endBanner'),
    endTitle: $('endTitle'),
    endSub: $('endSub'),
    comboLine: $('comboLine'),
    startButton: $('startButton'),
    menuBtn: $('menuBtn'),
    toggleTouchBtn: $('toggleTouchBtn'),
    mobileControls: $('mobileControls'),
    joystickLeft: $('joystickLeft'),
    joystickLeftStick: $('joystickLeftStick'),
    joystickRight: $('joystickRight'),
    joystickRightStick: $('joystickRightStick'),
    btnAttack: $('btnAttack'),
    btnThrust: $('btnThrust'),
    btnBlock: $('btnBlock'),
    btnClinch: $('btnClinch'),
    btnCrossbow: $('btnCrossbow'),
  });

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x090914);
  scene.fog = new THREE.FogExp2(0x090914, 0.018);

  camera = new THREE.PerspectiveCamera(82, window.innerWidth / window.innerHeight, 0.05, 100);
  camera.rotation.order = 'YXZ';
  scene.add(camera);

  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  $('canvas-container').appendChild(renderer.domElement);

  clock = new THREE.Clock();
  buildLighting();
  buildArena();
  createFirstPersonWeapon();

  player = new Player();
  enemy = new Enemy(vec3(0, 0, -3.6));
  scene.add(enemy.group);
  scene.add(enemy.weaponGroup);

  bindEvents();
  resetRound(false);
  initScreenShake();
  requestAnimationFrame(animate);
}

function buildLighting() {
  // Key light — warm golden
  const key = new THREE.DirectionalLight(0xffeedd, 2.5);
  key.position.set(4, 10, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1536, 1536);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 40;
  key.shadow.camera.left = -12;
  key.shadow.camera.right = 12;
  key.shadow.camera.top = 12;
  key.shadow.camera.bottom = -12;
  key.shadow.bias = -0.00045;
  scene.add(key);

  // Fill light — cool blue
  const fill = new THREE.DirectionalLight(0xaaccff, 1.2);
  fill.position.set(-3, 6, -2);
  scene.add(fill);

  // Rim light — gold accent
  const rim = new THREE.DirectionalLight(0xffcc88, 1.8);
  rim.position.set(0, 3, -8);
  scene.add(rim);

  // Ambient — warm
  scene.add(new THREE.AmbientLight(0xfff5e8, 0.5));

  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2;
    const fire = new THREE.PointLight(0xff6a20, 1.6, 10);
    fire.position.set(Math.cos(a) * 6.8, 2.35, Math.sin(a) * 6.8);
    fire.userData.seed = Math.random() * 1000;
    scene.add(fire);
    torches.push(fire);
  }
}

function buildArena() {
  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(7.5, 7.5, 0.32, 72),
    new THREE.MeshStandardMaterial({ color: 0x1d1d25, roughness: 0.86, metalness: 0.04 })
  );
  floor.position.y = -0.16;
  floor.receiveShadow = true;
  scene.add(floor);

  const ringMat = new THREE.MeshStandardMaterial({ color: 0x111119, roughness: 0.9 });
  const columnGeo = new THREE.CylinderGeometry(0.22, 0.28, 3.2, 8);
  columns = [];
  for (let i = 0; i < 20; i++) {
    const a = i / 20 * Math.PI * 2;
    const col = new THREE.Mesh(columnGeo, ringMat.clone());
    col.position.set(Math.cos(a) * 7.55, 1.46, Math.sin(a) * 7.55);
    col.castShadow = true;
    col.receiveShadow = true;
    scene.add(col);
    columns.push(col);
  }

  const linesMat = new THREE.MeshBasicMaterial({ color: 0x2f2a22, transparent: true, opacity: 0.55 });
  for (let r = 1.5; r <= 6.0; r += 1.5) {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.01, r + 0.01, 96), linesMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.012;
    scene.add(ring);
  }
}

function createFirstPersonWeapon(type = 'sword') {
  if (weaponModel && camera) {
    camera.remove(weaponModel);
  }
  
  weaponModel = new THREE.Group();
  weaponModel.name = 'first_person_weapon';
  
  const cfg = WEAPONS[type] || WEAPONS.sword;
  const steel = new THREE.MeshStandardMaterial({ color: parseInt(cfg.color.replace('#',''), 16), roughness: 0.22, metalness: 0.9 });
  const edge = new THREE.MeshStandardMaterial({ color: parseInt(cfg.edgeColor.replace('#',''), 16), roughness: 0.18, metalness: 0.95 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc89b45, roughness: 0.32, metalness: 0.72 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x4a2d1d, roughness: 0.72 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.4, metalness: 0.85 });

  if (type === 'sword') {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.78, 0.014), steel);
    blade.position.y = 0.42;
    blade.castShadow = true;
    weaponModel.add(blade);
    
    const ridge = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.73, 0.018), edge);
    ridge.position.y = 0.43;
    weaponModel.add(ridge);
    
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.035, 0.045), brass);
    guard.position.y = 0.03;
    guard.castShadow = true;
    weaponModel.add(guard);
    
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.23, 10), wood);
    handle.position.y = -0.095;
    handle.castShadow = true;
    weaponModel.add(handle);
    
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.035, 10, 8), brass);
    pommel.position.y = -0.24;
    pommel.castShadow = true;
    weaponModel.add(pommel);
    
  } else if (type === 'axe') {
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.85, 8), wood);
    haft.position.y = 0.25;
    haft.castShadow = true;
    weaponModel.add(haft);
    
    const head = new THREE.Group();
    head.position.y = 0.55;
    
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.035), iron);
    blade.position.set(0.1, 0, 0);
    blade.castShadow = true;
    head.add(blade);
    
    const edgeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), edge);
    edgeMesh.position.set(0.21, 0, 0);
    edgeMesh.rotation.y = 0.15;
    head.add(edgeMesh);
    
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.1, 0.04), iron);
    back.position.set(-0.08, 0, 0);
    head.add(back);
    
    weaponModel.add(head);
    
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.04, 8), iron);
    cap.position.y = -0.18;
    weaponModel.add(cap);
    
  } else if (type === 'mace') {
    const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.55, 8), wood);
    haft.position.y = 0.12;
    haft.castShadow = true;
    weaponModel.add(haft);
    
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), iron);
    head.position.y = 0.48;
    head.scale.set(1, 0.85, 1);
    head.castShadow = true;
    weaponModel.add(head);
    
    // Flanges
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.06), iron);
      flange.position.set(Math.cos(angle) * 0.07, 0.48, Math.sin(angle) * 0.07);
      flange.rotation.y = angle;
      flange.castShadow = true;
      weaponModel.add(flange);
    }
    
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.02, 0.18, 8), wood);
    grip.position.y = -0.18;
    weaponModel.add(grip);
    
    const pommel = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 8), iron);
    pommel.position.y = -0.3;
    weaponModel.add(pommel);
    
  } else if (type === 'spear') {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 1.2, 8), wood);
    shaft.position.y = 0.4;
    shaft.castShadow = true;
    weaponModel.add(shaft);
    
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.2, 8), iron);
    tip.position.y = 1.05;
    tip.castShadow = true;
    weaponModel.add(tip);
    
    const crossguard = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.015, 0.03), brass);
    crossguard.position.y = 0.95;
    weaponModel.add(crossguard);
    
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.018, 0.03, 8), iron);
    cap.position.y = -0.22;
    weaponModel.add(cap);
    
    // Leather wrap
    const wrap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.021, 0.25, 8), wood);
    wrap.position.y = 0.0;
    weaponModel.add(wrap);
  }

  weaponModel.position.set(0.34, -0.22, -0.62);
  weaponModel.rotation.set(-0.24, -0.12, -0.34);
  camera.add(weaponModel);
}

class Player {
  constructor() {
    this.pos = vec3(0, 0, 0);
    this.vel = vec3(0, 0, 0);
    this.hp = 100;
    this.stamina = 100;
    this.alive = true;
    this.stagger = 0;
    this.attackState = 'idle';
    this.attackTimer = 0;
    this.attackDir = 'right';
    this.lastDir = 'right';
    this.feinted = false;
    this.hasHitThisSwing = false;
    this.keys = input;
    this.comboHistory = [];
    this.comboGlow = 0;
    this.activeCombo = null;
  }

  reset() {
    this.pos.set(0, 0, 0);
    this.vel.set(0, 0, 0);
    this.hp = 100;
    this.stamina = 100;
    this.alive = true;
    this.stagger = 0;
    this.attackState = 'idle';
    this.attackTimer = 0;
    this.attackDir = 'right';
    this.lastDir = 'right';
    this.feinted = false;
    this.hasHitThisSwing = false;
    this.comboHistory = [];
    this.comboGlow = 0;
    this.activeCombo = null;
  }

  startAttack(dir) {
    if (!this.alive || this.stagger > 0 || this.attackState !== 'idle' || blockHeld || clinchTimer > 0) return false;
    
    const cfg = WEAPONS[selectedWeapon];
    if (this.stamina < cfg.staminaCost * 0.8) {
      addLog('Nedostatek výdrže', '#ffb347');
      return false;
    }
    this.attackState = 'windup';
    this.attackTimer = 0;
    this.attackDir = dir;
    this.lastDir = dir;
    this.feinted = false;
    this.hasHitThisSwing = false;
    this.stamina = Math.max(0, this.stamina - cfg.staminaCost);
    
    // Track attack direction history for combos
    this.comboHistory = this.comboHistory || [];
    this.comboHistory.push(dir);
    this.comboHistory = this.comboHistory.slice(-3); // check last 3 attacks
    
    // Check if the history matches any combo
    this.activeCombo = null;
    if (this.comboHistory.length >= 3) {
      for (const combo of COMBOS) {
        let match = true;
        for (let i = 0; i < 3; i++) {
          if (this.comboHistory[this.comboHistory.length - 3 + i] !== combo.sequence[i]) {
            match = false;
            break;
          }
        }
        if (match) {
          this.activeCombo = combo;
          break;
        }
      }
    }
    
    AudioSynth.init();
    return true;
  }

  update(dt) {
    if (!this.alive) return;
    this.stagger = Math.max(0, this.stagger - dt);

    const isBusy = this.attackState !== 'idle' || blockHeld;
    const isSprinting = this.keys.shift && this.keys.w && this.stamina > 5 && !isBusy;

    if (this.stagger <= 0 && clinchTimer <= 0) {
      const forward = getFlatForward();
      const right = getFlatRight();
      const move = vec3(0, 0, 0);
      if (this.keys.w) move.add(forward);
      if (this.keys.s) move.sub(forward);
      if (this.keys.d) move.add(right);
      if (this.keys.a) move.sub(right);
      if (move.lengthSq() > 0.0001) {
        move.normalize();
        const maxAccel = isSprinting ? 36 : 24;
        this.vel.addScaledVector(move, maxAccel * dt);
        if (isSprinting) {
          this.stamina = Math.max(0, this.stamina - 15 * dt);
        } else {
          this.stamina = Math.max(0, this.stamina - 1.6 * dt);
        }
      }
    }

    const speedLimit = isSprinting ? 9.0 : (isBusy ? 5.5 : 7.5);
    const flatSpeed = Math.hypot(this.vel.x, this.vel.z);
    if (flatSpeed > 3.5) spawnDustParticle(this);
    if (flatSpeed > speedLimit) {
      this.vel.x = this.vel.x / flatSpeed * speedLimit;
      this.vel.z = this.vel.z / flatSpeed * speedLimit;
    }

    // FOOTSTEPS
    if (flatSpeed > 0.5 && this.stagger <= 0 && clinchTimer <= 0) {
      AudioSynth.stepTimer += dt * flatSpeed * 2.5;
      if (AudioSynth.stepTimer >= 1.0) {
        AudioSynth.stepTimer -= 1.0;
        AudioSynth.stepSide = 1 - AudioSynth.stepSide;
        AudioSynth.playFootstep(flatSpeed, 'stone');
      }
    } else {
      AudioSynth.stepTimer = 0;
    }

    this.vel.x *= Math.pow(0.0009, dt);
    this.vel.z *= Math.pow(0.0009, dt);
    this.pos.addScaledVector(this.vel, dt);
    clampToArena(this.pos, this.vel);

    this.updateAttack(dt);
    const regen = this.attackState === 'idle' && !blockHeld && clinchTimer <= 0 && !isSprinting ? 18 : 8;
    this.stamina = Math.min(100, this.stamina + regen * dt);
  }

  updateAttack(dt) {
    if (this.stagger > 0) {
      this.attackState = 'idle';
      this.attackTimer = 0;
      this.activeCombo = null;
      return;
    }

    const cfg = WEAPONS[selectedWeapon];

    if (this.attackState === 'windup') {
      this.attackTimer += dt;
      // Feint: a deliberate direction change during windup, not during the hit window.
      const maxWindup = (this.activeCombo ? ATTACK.windup * 0.8 : ATTACK.windup) * cfg.windupMul;
      if (activeDir !== this.attackDir && this.attackTimer > 0.06 && this.attackTimer < maxWindup * 0.82 && this.stamina >= ATTACK.feintCost) {
        this.attackDir = activeDir;
        this.feinted = true;
        this.stamina = Math.max(0, this.stamina - ATTACK.feintCost);
        addLog('FEINT → ' + DIR_LABEL[this.attackDir], '#9ee7ff');
      }
      if (this.attackTimer >= maxWindup) {
        this.attackState = 'swing';
        this.attackTimer = 0;
        AudioSynth.playSwing(this.activeCombo ? 11.5 : 8.5, selectedWeapon); // whoosh sound when starting swing!
      }
    } else if (this.attackState === 'swing') {
      this.attackTimer += dt;
      checkPlayerHit();
      const maxSwing = (this.activeCombo ? ATTACK.swing * 0.8 : ATTACK.swing) * cfg.swingMul;
      if (this.attackTimer >= maxSwing) {
        this.attackState = 'recovery';
        this.attackTimer = 0;
        this.activeCombo = null;
      }
    } else if (this.attackState === 'recovery') {
      this.attackTimer += dt;
      if (this.attackTimer >= ATTACK.recovery * cfg.recoveryMul) {
        this.attackState = 'idle';
        this.attackTimer = 0;
      }
    }
  }

  applyDamage(amount, hitPoint, wasBlocked = false) {
    if (!this.alive) return;
    if (wasBlocked) {
      this.stamina = Math.max(0, this.stamina - amount);
      addLog('BLOK', '#ffcf6a');
      AudioSynth.playBlock(0.65, selectedWeapon);
      
      // Weapon recoil on blocking an attack
      recoilPos.set(0.08, -0.12, 0.28);
      recoilRot.set(-0.28, -0.15, 0.15);
      return;
    }

    this.stamina = Math.max(0, this.stamina - amount * 0.45);
    const hpDamage = Math.max(0, amount - this.stamina * 0.12);

    if (hpDamage <= 0.5) {
      addLog('Zbroj ránu pohltila', '#ffcf6a');
      spawnHitEffect(hitPoint, 0xffd16f, 8);
      AudioSynth.playBlock(0.42, selectedWeapon);
      return;
    }

    this.hp = Math.max(0, this.hp - hpDamage);
    this.stagger = Math.min(0.55, 0.22 + hpDamage / 90);
    cameraShake = Math.max(cameraShake, 0.07 + hpDamage / 450);
    flashBlood(0.34);
    addLog('ZÁSAH -' + Math.ceil(hpDamage), '#ff4a3d');
    spawnHitEffect(hitPoint, 0xff2424, 12);
    AudioSynth.playHit(0.72, selectedWeapon);
    AudioSynth.playGrunt(1.0);

    if (this.hp <= 0) {
      this.alive = false;
      score.e++;
      showEnd(false);
    }
  }
}

class Enemy {
  constructor(pos) {
    this.pos = pos.clone();
    this.vel = vec3(0, 0, 0);
    this.rotY = Math.PI;
    this.displayRotY = Math.PI;
    this.hp = 100;
    this.stamina = 100;
    this.alive = true;
    this.radius = 0.45;
    this.stagger = 0;
    this.attackState = 'idle';
    this.attackTimer = 0;
    this.attackDir = 'up';
    this.attackCooldown = 0.9;
    this.hasHitThisSwing = false;
    this.blocking = false;
    this.blockDir = 'up';
    this.blockTimer = 0;
    this.aiDecisionTimer = 0;
    this.strafeSign = 1;
    this.weaponPos = vec3(0, 0, 0);
    this.weaponTip = vec3(0, 0, 0);
    this.group = new THREE.Group();
    this.weaponGroup = new THREE.Group();
    this.buildVisual();
    this.buildWeapon();
  }

  reset() {
    this.pos.set(0, 0, -3.6);
    this.vel.set(0, 0, 0);
    this.rotY = Math.PI;
    this.displayRotY = Math.PI;
    this.hp = 100;
    this.stamina = 100;
    this.alive = true;
    this.stagger = 0;
    this.attackState = 'idle';
    this.attackTimer = 0;
    this.attackDir = 'up';
    this.attackCooldown = 1.1;
    this.hasHitThisSwing = false;
    this.blocking = false;
    this.blockDir = 'up';
    this.blockTimer = 0;
    this.aiDecisionTimer = 0;
    this.strafeSign = 1;
    this.group.rotation.set(0, this.displayRotY, 0);
    this.group.position.copy(this.pos);
    this.weaponGroup.visible = true;
  }

  buildVisual() {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xb64037, roughness: 0.55, metalness: 0.1 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x252535, roughness: 0.72, metalness: 0.24 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x6d6d76, roughness: 0.35, metalness: 0.8 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.82, 0.33), bodyMat);
    torso.position.y = 1.18;
    torso.castShadow = true;
    this.group.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), bodyMat);
    head.position.y = 1.76;
    head.castShadow = true;
    this.group.add(head);

    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), ironMat);
    helmet.position.y = 1.8;
    helmet.scale.set(1.05, 0.65, 1.02);
    helmet.castShadow = true;
    this.group.add(helmet);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.06, 0.04), darkMat);
    visor.position.set(0, 1.76, 0.14);
    this.group.add(visor);

    for (const x of [-0.17, 0.17]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.06, 0.72, 9), darkMat);
      leg.position.set(x, 0.46, 0);
      leg.castShadow = true;
      this.group.add(leg);
    }

    this.leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.7, 8), bodyMat);
    this.rightArm = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.7, 8), bodyMat);
    this.leftArm.castShadow = true;
    this.rightArm.castShadow = true;
    this.group.add(this.leftArm, this.rightArm);
  }

  buildWeapon(type = 'sword') {
    // Clear old
    while(this.weaponGroup.children.length > 0) {
      this.weaponGroup.remove(this.weaponGroup.children[0]);
    }
    
    const steel = new THREE.MeshStandardMaterial({ color: 0xd2d2cf, roughness: 0.22, metalness: 0.92 });
    const brass = new THREE.MeshStandardMaterial({ color: 0xb98731, roughness: 0.34, metalness: 0.75 });
    const wood = new THREE.MeshStandardMaterial({ color: 0x3f2418, roughness: 0.72 });
    const iron = new THREE.MeshStandardMaterial({ color: 0x555555, roughness: 0.4, metalness: 0.85 });

    if (type === 'axe') {
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.75, 8), wood);
      haft.position.y = 0.22;
      this.weaponGroup.add(haft);
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.14, 0.03), iron);
      head.position.set(0.09, 0.48, 0);
      this.weaponGroup.add(head);
    } else if (type === 'mace') {
      const haft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.022, 0.5, 8), wood);
      haft.position.y = 0.1;
      this.weaponGroup.add(haft);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 8), iron);
      head.position.y = 0.4;
      this.weaponGroup.add(head);
    } else if (type === 'spear') {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.0, 8), wood);
      shaft.position.y = 0.35;
      this.weaponGroup.add(shaft);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.16, 8), iron);
      tip.position.y = 0.9;
      this.weaponGroup.add(tip);
    } else {
      // Sword (default)
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.82, 0.014), steel);
      blade.position.y = 0.44;
      blade.castShadow = true;
      this.weaponGroup.add(blade);
      const guard = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.035, 0.045), brass);
      guard.position.y = 0.03;
      guard.castShadow = true;
      this.weaponGroup.add(guard);
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.23, 9), wood);
      handle.position.y = -0.10;
      handle.castShadow = true;
      this.weaponGroup.add(handle);
    }
  }

  getForward() {
    return vec3(Math.sin(this.rotY), 0, Math.cos(this.rotY));
  }

  getRight() {
    return vec3(Math.cos(this.rotY), 0, -Math.sin(this.rotY));
  }

  local(x, y, z) {
    return this.pos.clone().addScaledVector(this.getRight(), x).add(vec3(0, y, 0)).addScaledVector(this.getForward(), z);
  }

  update(dt) {
    if (!this.alive) { updateRagdollDeath(this, dt); return; }
    this.stagger = Math.max(0, this.stagger - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.blockTimer = Math.max(0, this.blockTimer - dt);
    if (this.blockTimer <= 0) this.blocking = false;

    const toPlayer = player.pos.clone().sub(this.pos);
    const flatDist = Math.hypot(toPlayer.x, toPlayer.z);
    this.rotY = Math.atan2(toPlayer.x, toPlayer.z);

    // Smooth rotation interpolation
    let diff = this.rotY - this.displayRotY;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.displayRotY += diff * (1 - Math.exp(-10 * dt));

    this.updateAI(dt, flatDist);
    this.integrateMovement(dt);
    this.updateAttack(dt);
    this.updateWeaponVisual(dt);

    this.stamina = Math.min(100, this.stamina + (this.attackState === 'idle' && !this.blocking ? 13 : 6) * dt);
    this.group.position.copy(this.pos);
    this.group.rotation.set(0, this.displayRotY, 0);
  }

  integrateMovement(dt) {
    if (this.stagger > 0 || clinchTimer > 0 || this.attackState !== 'idle') {
      this.vel.multiplyScalar(Math.pow(0.0005, dt));
    }
    this.pos.addScaledVector(this.vel, dt);
    this.vel.x *= Math.pow(0.0012, dt);
    this.vel.z *= Math.pow(0.0012, dt);
    clampToArena(this.pos, this.vel);
  }

  updateAI(dt, distance) {
    this.aiDecisionTimer -= dt;
    if (this.aiDecisionTimer <= 0) {
      this.aiDecisionTimer = 0.3 + Math.random() * 0.4;
      if (Math.random() < 0.48) this.strafeSign *= -1;
    }

    // Reactively block only in clear windows, not every frame.
    if (player.attackState === 'windup' && distance < 2.6 && this.attackState === 'idle' && !this.blocking) {
      const reactionChance = player.feinted ? 0.22 : 0.58;
      if (Math.random() < reactionChance * dt * 4.2) {
        this.blocking = true;
        this.blockDir = player.attackDir;
        this.blockTimer = 0.56;
        addLog('Soupeř čte tvůj nápřah', '#8fcfff');
      }
    }

    if (this.stagger > 0 || this.attackState !== 'idle' || this.blocking) return;

    const forward = this.getForward();
    const right = this.getRight();
    const desired = vec3(0, 0, 0);

    if (distance > 2.5) {
      desired.add(forward);
    } else if (distance < 1.35) {
      desired.addScaledVector(forward, -1.1);
    } else {
      desired.addScaledVector(right, this.strafeSign * 0.78);
      // Tiny footwork pulse forward before attacking.
      if (this.attackCooldown < 0.18) desired.addScaledVector(forward, 0.35);
    }

    if (desired.lengthSq() > 0.001) {
      desired.normalize();
      this.vel.addScaledVector(desired, 13.5 * dt);
    }

    if (distance < 2.5 && distance > 1.15 && this.attackCooldown <= 0 && this.stamina > 12) {
      if (Math.random() < 0.75) {
        const options = distance < 1.55 ? ['up', 'left', 'right', 'thrust'] : ['up', 'down', 'left', 'right'];
        const dir = options[Math.floor(Math.random() * options.length)];
        this.startAttack(dir);
        this.attackCooldown = 0.6 + Math.random() * 0.5;
      }
    }
  }

  startAttack(dir) {
    if (this.attackState !== 'idle' || this.stagger > 0) return false;
    const cfg = WEAPONS[this.weaponType || 'sword'];
    if (this.stamina < cfg.staminaCost * 0.8) return false;
    this.attackState = 'windup';
    this.attackTimer = 0;
    this.attackDir = dir;
    this.hasHitThisSwing = false;
    this.stamina = Math.max(0, this.stamina - cfg.staminaCost);
    return true;
  }

  updateAttack(dt) {
    if (this.stagger > 0) {
      this.attackState = 'idle';
      this.attackTimer = 0;
      perfectBlockActive = false;
      updatePerfectShieldUI();
      return;
    }

    const cfg = WEAPONS[this.weaponType || 'sword'];
    const maxWindup = ENEMY_ATTACK.windup * cfg.windupMul;
    const maxSwing = ENEMY_ATTACK.swing * cfg.swingMul;
    const maxRecovery = ENEMY_ATTACK.recovery * cfg.recoveryMul;

    if (this.attackState === 'windup') {
      this.attackTimer += dt;
      if (this.attackTimer >= 0.05 * cfg.windupMul && this.attackTimer <= 0.38 * cfg.windupMul) {
        perfectBlockActive = true;
      } else {
        perfectBlockActive = false;
      }
      updatePerfectShieldUI();

      if (this.attackTimer >= maxWindup) {
        this.attackState = 'swing';
        this.attackTimer = 0;
        AudioSynth.playSwing(8.5, this.weaponType || 'sword');
      }
    } else if (this.attackState === 'swing') {
      this.attackTimer += dt;
      perfectBlockActive = false;
      updatePerfectShieldUI();
      checkEnemyHit();
      if (this.attackTimer >= maxSwing) {
        this.attackState = 'recovery';
        this.attackTimer = 0;
      }
    } else if (this.attackState === 'recovery') {
      this.attackTimer += dt;
      perfectBlockActive = false;
      updatePerfectShieldUI();
      if (this.attackTimer >= maxRecovery) {
        this.attackState = 'idle';
        this.attackTimer = 0;
      }
    } else {
      perfectBlockActive = false;
      updatePerfectShieldUI();
    }
  }

  attackVector(dir) {
    const f = this.getForward();
    const r = this.getRight();
    switch (dir) {
      case 'up': return f.clone().multiplyScalar(0.75).add(vec3(0, 0.58, 0)).normalize();
      case 'down': return f.clone().multiplyScalar(0.82).add(vec3(0, -0.38, 0)).normalize();
      case 'left': return f.clone().multiplyScalar(0.42).addScaledVector(r, -0.92).add(vec3(0, 0.08, 0)).normalize();
      case 'right': return f.clone().multiplyScalar(0.42).addScaledVector(r, 0.92).add(vec3(0, 0.08, 0)).normalize();
      case 'thrust': return f.clone().add(vec3(0, 0.05, 0)).normalize();
      default: return f.clone();
    }
  }

  updateWeaponVisual(dt) {
    let hilt;
    const f = this.getForward();
    const r = this.getRight();
    const up = vec3(0, 1, 0);
    const activeDir = (this.attackState !== 'idle') ? this.attackDir : (this.blocking ? this.blockDir : this.blockDir || 'up');
    const dir = this.attackVector(activeDir);

    if (this.blocking) {
      hilt = this.local(0.18, 1.08, 0.42).addScaledVector(up, 0.18);
    } else if (this.attackState === 'windup') {
      const p = smooth01(this.attackTimer / ENEMY_ATTACK.windup);
      const side = this.attackDir === 'left' ? -0.62 : this.attackDir === 'right' ? 0.62 : 0.18;
      const height = this.attackDir === 'up' ? 1.48 : this.attackDir === 'down' ? 0.82 : 1.15;
      hilt = this.local(lerp(0.2, side, p), height, lerp(0.35, 0.08, p));
    } else if (this.attackState === 'swing') {
      const p = smooth01(this.attackTimer / ENEMY_ATTACK.swing);
      hilt = this.local(0.14, lerp(1.25, 1.05, p), lerp(0.1, 1.05, p));
      if (this.attackDir === 'left') hilt.addScaledVector(r, lerp(-0.5, 0.45, p));
      if (this.attackDir === 'right') hilt.addScaledVector(r, lerp(0.5, -0.45, p));
      if (this.attackDir === 'down') hilt.y = lerp(1.5, 0.9, p);
      if (this.attackDir === 'up') hilt.y = lerp(0.82, 1.42, p);
      if (this.attackDir === 'thrust') hilt.addScaledVector(f, lerp(0.1, 0.75, p));
    } else {
      // Idle pose based on guard direction (activeDir)
      const side = activeDir === 'left' ? -0.35 : activeDir === 'right' ? 0.35 : 0.22;
      const height = activeDir === 'up' ? 1.25 : activeDir === 'down' ? 0.88 : 1.08;
      hilt = this.local(side, height, 0.48);
    }

    this.weaponPos.lerp(hilt, 1 - Math.pow(0.0001, dt));
    const cfg = WEAPONS[this.weaponType || 'sword'];
    this.weaponTip.copy(this.weaponPos).addScaledVector(dir, cfg.reach * 0.37);
    this.weaponGroup.position.copy(this.weaponPos);
    this.weaponGroup.quaternion.setFromUnitVectors(vec3(0, 1, 0), dir);

    // Schematic arms point toward the weapon, so the enemy reads as holding it.
    this.poseArm(this.rightArm, this.local(0.27, 1.52, 0.04), this.weaponPos.clone().addScaledVector(dir, -0.06));
    this.poseArm(this.leftArm, this.local(-0.27, 1.52, 0.04), this.weaponPos.clone().addScaledVector(dir, 0.13));
  }

  poseArm(mesh, start, end) {
    // Arm meshes are children of enemy.group, therefore their coordinates must be local.
    // Without this inverse rotation the limbs appear to drift/rotate twice after a while.
    const invAxis = vec3(0, 1, 0);
    const startLocal = start.clone().sub(this.pos).applyAxisAngle(invAxis, -this.rotY);
    const endLocal = end.clone().sub(this.pos).applyAxisAngle(invAxis, -this.rotY);
    const mid = startLocal.clone().add(endLocal).multiplyScalar(0.5);
    mesh.position.copy(mid);
    const d = endLocal.clone().sub(startLocal).normalize();
    mesh.quaternion.setFromUnitVectors(vec3(0, 1, 0), d);
  }

  applyDamage(amount, hitPoint, wasBlocked = false) {
    if (!this.alive) return;
    if (wasBlocked) {
      this.stamina = Math.max(0, this.stamina - amount);
      this.blockTimer = 0.22;
      addLog('ZABLOKOVÁNO', '#ffcf6a');
      return;
    }

    const staminaAbsorb = this.stamina > 0 ? Math.min(this.stamina, amount * 0.62) : 0;
    this.stamina = Math.max(0, this.stamina - staminaAbsorb);
    const hpDamage = Math.max(0, amount - staminaAbsorb * 0.9);

    if (hpDamage <= 0.5) {
      addLog('Soupeřova zbroj ránu ustála', '#ffcf6a');
      spawnHitEffect(hitPoint, 0xffbf4e, 8);
      return;
    }

    this.hp = Math.max(0, this.hp - hpDamage);
    this.stagger = Math.min(0.70, 0.22 + hpDamage / 70);
    const push = this.pos.clone().sub(player.pos).setY(0).normalize();
    this.vel.addScaledVector(push, hpDamage * 0.07);
    spawnHitEffect(hitPoint, 0xff3030, 14);
    addLog('ZÁSAH -' + Math.ceil(hpDamage), '#ff4a3d');

    if (this.hp <= 0) {
      this.alive = false;
      this.weaponGroup.visible = false;
      applyRagdollDeath(this);
      score.p++;
      showEnd(true);
    }
  }
}

function bindEvents() {
  dom.startButton.addEventListener('click', () => {
    AudioSynth.playUIClick();
    startGame();
  });
  dom.startButton.addEventListener('mouseenter', () => AudioSynth.playUIHover());
  renderer.domElement.addEventListener('click', () => {
    if (gameRunning && !touchControlsActive) renderer.domElement.requestPointerLock();
  });
  document.addEventListener('pointerlockchange', () => {
    pointerLocked = document.pointerLockElement === renderer.domElement;
    if (!pointerLocked && gameRunning && !touchControlsActive) {
      returnToLobby();
    }
  });
  document.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('mousemove', onMouseMove);
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);
  window.addEventListener('resize', onResize);

  dom.toggleTouchBtn.addEventListener('click', () => {
    touchControlsActive = !touchControlsActive;
    dom.toggleTouchBtn.innerText = 'Dotykové ovládání: ' + (touchControlsActive ? 'ZAP' : 'VYP');
    dom.toggleTouchBtn.style.borderColor = touchControlsActive ? 'var(--gold)' : 'rgba(214,168,79,0.3)';
  });

  bindTouchControls();
}

function startGame() {
  dom.lobby.classList.add('hidden');
  dom.topHud.classList.remove('hidden');
  dom.menuBtn.classList.remove('hidden');
  dom.bottomHud.classList.remove('hidden');
  dom.reticle.classList.remove('hidden');
  dom.directionRose.classList.remove('hidden');
  dom.comboLine.classList.remove('hidden');

  if (touchControlsActive) {
    dom.mobileControls.classList.remove('hidden');
  }

  // Rebuild weapon for selected type
  createFirstPersonWeapon(selectedWeapon);
  enemy.weaponType = selectedWeapon;
  enemy.buildWeapon(selectedWeapon);

  AudioSynth.resume();
  AudioSynth.startAmbient();
  gameRunning = true;
  resetRound(false);

  if (!touchControlsActive) {
    renderer.domElement.requestPointerLock();
  }
}

function returnToLobby() {
  gameRunning = false;
  AudioSynth.stopAmbient();
  document.exitPointerLock();
  dom.lobby.classList.remove('hidden');
  dom.topHud.classList.add('hidden');
  dom.bottomHud.classList.add('hidden');
  dom.reticle.classList.add('hidden');
  dom.directionRose.classList.add('hidden');
  dom.comboLine.classList.add('hidden');
  dom.endBanner.classList.add('hidden');
  dom.menuBtn.classList.add('hidden');
  dom.mobileControls.classList.add('hidden');
}
window.returnToLobby = returnToLobby;

function resetRound(clearScore = false) {
  if (clearScore) score = { p: 0, e: 0 };
  player.reset();
  enemy.reset();
  yaw = 0;
  pitch = 0;
  activeDir = 'right';
  blockHeld = false;
  blockDir = 'right';
  parryTimer = 0;
  riposteTimer = 0;
  clinchTimer = 0;
  crossbowLoaded = true;
  crossbowCooldown = 0;
  comboCount = 0;
  comboTimer = 0;
  cameraShake = 0;
  bloodFlashTimer = 0;
  perfectBlockActive = false;
  updatePerfectShieldUI();
  dom.endBanner.classList.add('hidden');
  dom.floatingLog.innerHTML = '';
  clearAllVisuals();
  updateRoseUI();
  updateHUD();
}

function onMouseMove(e) {
  if (!pointerLocked || !gameRunning || !player.alive) return;

  yaw -= e.movementX * 0.0021;
  pitch -= e.movementY * 0.0018;
  pitch = clamp(pitch, -1.05, 1.05);

  swayX += e.movementX * 0.0003;
  swayY += e.movementY * 0.00035;

  const dx = e.movementX;
  const dy = e.movementY;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX + absY > 7) {
    if (absY > absX * 1.28) activeDir = dy < 0 ? 'up' : 'down';
    else if (absX > absY * 1.08) activeDir = dx > 0 ? 'right' : 'left';
    if (blockHeld) blockDir = activeDir;
    updateRoseUI();
  }
}

function onMouseDown(e) {
  if (!gameRunning || !pointerLocked || !player.alive) return;
  if (e.button === 0) {
    if (clinchTimer > 0) {
      clinchProgress = Math.min(100, clinchProgress + 6);
      clinchMashCount++;
      AudioSynth.playBlock(0.4);
      if (Math.random() < 0.3) AudioSynth.playGrunt(1.1);
    } else {
      player.startAttack(activeDir);
    }
  } else if (e.button === 2) {
    if (perfectBlockActive) {
      triggerPerfectBlock();
      return;
    }
    if (player.attackState === 'idle' && player.stagger <= 0 && clinchTimer <= 0) {
      blockHeld = true;
      blockDir = activeDir;
      parryTimer = 0.18;
      updateRoseUI();
    }
  }
}

function onMouseUp(e) {
  if (e.button === 2) {
    blockHeld = false;
    parryTimer = 0;
    updateRoseUI();
  }
}

function onKeyDown(e) {
  const k = e.key.toLowerCase();
  if ((k === 'escape' || k === 'esc') && gameRunning) {
    returnToLobby();
    return;
  }
  if (k === 'r' && gameRunning) {
    resetRound(false);
    return;
  }
  if (!gameRunning || !player.alive) return;
  if (k === 'w') input.w = true;
  if (k === 'a') input.a = true;
  if (k === 's') input.s = true;
  if (k === 'd') input.d = true;
  if (k === 'shift') input.shift = true;
  if (k === 'e') {
    activeDir = 'thrust';
    updateRoseUI();
    player.startAttack('thrust');
  }
  if (k === 'f') {
    if (clinchTimer > 0) {
      clinchProgress = Math.min(100, clinchProgress + 6);
      clinchMashCount++;
      AudioSynth.playBlock(0.4);
      if (Math.random() < 0.3) AudioSynth.playGrunt(1.1);
    } else {
      startClinch();
    }
  }
  if (k === 'q') fireCrossbow();
}

function onKeyUp(e) {
  const k = e.key.toLowerCase();
  if (k === 'w') input.w = false;
  if (k === 'a') input.a = false;
  if (k === 's') input.s = false;
  if (k === 'd') input.d = false;
  if (k === 'shift') input.shift = false;
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function getFlatForward() {
  return vec3(-Math.sin(yaw), 0, -Math.cos(yaw)).normalize();
}

function getFlatRight() {
  return vec3(Math.cos(yaw), 0, -Math.sin(yaw)).normalize();
}

function cameraForward() {
  const f = vec3(0, 0, -1);
  f.applyEuler(camera.rotation);
  return f.normalize();
}

function clampToArena(pos, vel) {
  const d = Math.hypot(pos.x, pos.z);
  if (d > ARENA_RADIUS) {
    pos.x = pos.x / d * ARENA_RADIUS;
    pos.z = pos.z / d * ARENA_RADIUS;
    vel.x *= -0.15;
    vel.z *= -0.15;
  }
}

function resolveBodyCollision() {
  if (!enemy.alive || !player.alive || clinchTimer > 0) return;
  const toEnemy = enemy.pos.clone().sub(player.pos);
  toEnemy.y = 0;
  const d = toEnemy.length();
  const minDist = 1.05;
  if (d < minDist) {
    const overlap = minDist - d;
    const pushDir = d > 0.001 ? toEnemy.normalize() : vec3(0, 0, -1);
    
    player.pos.addScaledVector(pushDir, -overlap * 0.45);
    enemy.pos.addScaledVector(pushDir, overlap * 0.55);
    
    const playerVelDot = player.vel.dot(pushDir);
    if (playerVelDot > 0) player.vel.addScaledVector(pushDir, -playerVelDot);
    const enemyVelDot = enemy.vel.dot(pushDir);
    if (enemyVelDot < 0) enemy.vel.addScaledVector(pushDir, -enemyVelDot);
  }
}

function directionMatches(block, incoming) {
  if (block === incoming) return true;
  if (incoming === 'thrust' && (block === 'up' || block === 'down')) return true;
  return false;
}

function checkPlayerHit() {
  if (player.hasHitThisSwing || player.attackState !== 'swing' || !enemy.alive) return;
  
  const maxSwing = player.activeCombo ? ATTACK.swing * 0.8 : ATTACK.swing;
  if (player.attackTimer < ATTACK.hitStart || player.attackTimer > maxSwing * 0.8) return;

  const toEnemy = enemy.pos.clone().add(vec3(0, 1.18, 0)).sub(camera.position);
  const distance = toEnemy.length();
  const aimDot = cameraForward().dot(toEnemy.clone().normalize());
  
  const cfg = WEAPONS[selectedWeapon];
  const maxReach = player.attackDir === 'thrust' ? cfg.thrustReach : cfg.reach;
  const inRange = distance < maxReach;
  const inCone = aimDot > (player.attackDir === 'thrust' ? 0.86 : 0.72);

  if (!inRange || !inCone) return;
  player.hasHitThisSwing = true;

  const tip = getWeaponTipWorld();
  const staminaFactor = clamp(player.stamina / 55, 0.45, 1.15);
  const riposteBonus = riposteTimer > 0 ? 1.28 : 1.0;
  const comboBonus = comboCount >= 2 ? 1.12 : 1.0;
  const feintBonus = player.feinted ? 1.10 : 1.0;
  let damage = (player.attackDir === 'thrust' ? cfg.thrustDamage : cfg.damage) * staminaFactor * riposteBonus * comboBonus * feintBonus;

  if (player.activeCombo) {
    // Unblockable combo finisher
    const cColor = player.activeCombo.color;
    const cName = player.activeCombo.name.toUpperCase();
    const finalDamage = damage * player.activeCombo.damageMultiplier;
    
    enemy.applyDamage(finalDamage, tip, false);
    AudioSynth.playHit(0.85, selectedWeapon);
    enemy.stagger = player.activeCombo.staggerEnemy;
    
    addLog(`KOMBO: ${cName}!`, cColor);
    comboCount += 1;
    comboTimer = 1.4;
    riposteTimer = 0;
    addWeaponTrailBurst();
    cameraShake = Math.max(cameraShake, 0.05);
    addHitMarker();
    triggerScreenShake(finalDamage / 30);
    
    player.attackState = 'recovery';
    player.attackTimer = 0;
    player.activeCombo = null;
    return;
  }

  if (enemy.blocking && directionMatches(enemy.blockDir, player.attackDir) && enemy.stamina > 5) {
    const blockedDamage = damage * (1 - cfg.blockPierce);
    enemy.applyDamage(15 + blockedDamage * 0.25, tip, true);
    if (cfg.blockPierce > 0) {
      enemy.stamina = Math.max(0, enemy.stamina - damage * cfg.blockPierce * 0.5);
      addLog('PALCÁT DRTÍ BLOK!', '#ff8c42');
    }
    AudioSynth.playBlock(0.65, selectedWeapon);
    spawnHitEffect(tip, 0xffd16f, 10);
    player.attackState = 'recovery';
    player.attackTimer = 0;
    player.stamina = Math.max(0, player.stamina - 5);
    cameraShake = Math.max(cameraShake, 0.025);
    
    // Recoil the player's weapon when blocked by the enemy
    recoilPos.set(-0.12, -0.08, 0.18);
    recoilRot.set(0.28, 0.15, -0.15);
    return;
  }

  enemy.applyDamage(damage, tip, false);
  AudioSynth.playHit(0.72, selectedWeapon);
  comboCount += 1;
  comboTimer = 1.2;
  riposteTimer = 0;
  addWeaponTrailBurst();
  cameraShake = Math.max(cameraShake, 0.035);
  addHitMarker();
  spawnBloodDecal(enemy.pos);
  triggerScreenShake(damage / 30);

  // Commit after hit: no blender-like repeated taps, there is always recovery.
  player.attackState = 'recovery';
  player.attackTimer = 0;
}

function checkEnemyHit() {
  if (enemy.hasHitThisSwing || enemy.attackState !== 'swing' || !player.alive) return;
  
  const cfg = WEAPONS[enemy.weaponType || 'sword'];
  const maxSwing = ENEMY_ATTACK.swing * cfg.swingMul;
  const hitStart = ENEMY_ATTACK.hitStart * cfg.swingMul;
  const hitEnd = ENEMY_ATTACK.hitEnd * cfg.swingMul;
  if (enemy.attackTimer < hitStart || enemy.attackTimer > hitEnd) return;

  const toPlayer = player.pos.clone().add(vec3(0, 1.1, 0)).sub(enemy.pos.clone().add(vec3(0, 1.0, 0)));
  const distance = toPlayer.length();
  const facingDot = enemy.getForward().dot(toPlayer.clone().setY(0).normalize());
  
  const maxReach = enemy.attackDir === 'thrust' ? cfg.thrustReach : cfg.reach;
  if (distance > maxReach || facingDot < 0.55) return;

  enemy.hasHitThisSwing = true;
  const hit = enemy.weaponTip.clone();

  if (blockHeld && directionMatches(blockDir, enemy.attackDir) && player.stamina > 5) {
    if (parryTimer > 0) {
      enemy.stagger = 0.75;
      enemy.attackState = 'recovery';
      enemy.attackTimer = 0;
      enemy.stamina = Math.max(0, enemy.stamina - 28);
      player.stamina = Math.max(0, player.stamina - 5);
      riposteTimer = 0.75;
      addLog('PARRY! Riposta otevřená', '#68c9ff');
      spawnHitEffect(hit, 0x63caff, 14);
      cameraShake = Math.max(cameraShake, 0.025);
      AudioSynth.playClash(0.85, selectedWeapon);
      return;
    }
    const blockedDamage = (enemy.attackDir === 'thrust' ? cfg.thrustDamage : cfg.damage) * (1 - cfg.blockPierce);
    const staminaDamage = 13 + blockedDamage * 0.25;
    player.applyDamage(staminaDamage, hit, true);
    
    if (cfg.blockPierce > 0) {
      player.stamina = Math.max(0, player.stamina - (enemy.attackDir === 'thrust' ? cfg.thrustDamage : cfg.damage) * cfg.blockPierce * 0.5);
      addLog('SOUPEŘŮV PALCÁT DRTÍ BLOK!', '#ff4a3d');
    }
    
    spawnHitEffect(hit, 0xffcf6a, 10);
    cameraShake = Math.max(cameraShake, 0.025);
    return;
  }

  const staminaFactor = clamp(enemy.stamina / 55, 0.55, 1.1);
  const damage = (enemy.attackDir === 'thrust' ? cfg.thrustDamage : cfg.damage) * staminaFactor;
  player.applyDamage(damage, hit, false);
  triggerScreenShake(0.03);
}

function startClinch() {
  if (clinchTimer > 0 || !enemy.alive || player.attackState !== 'idle') return;
  const dist = player.pos.distanceTo(enemy.pos);
  if (dist > 1.45) {
    addLog('Moc daleko na klinč', '#aaa');
    return;
  }

  clinchTimer = 1.6;
  clinchProgress = 50;
  clinchMashCount = 0;
  
  AudioSynth.playGrunt(1.0);
  AudioSynth.playBlock(0.8);
  updateClinchUI();
  addLog('KLINČ! Tlač [F] nebo [LMB]!', '#ffcf6a');
}

function resolveClinch(won) {
  clinchTimer = 0;
  updateClinchUI();

  const pushDir = enemy.pos.clone().sub(player.pos).setY(0).normalize();

  if (won) {
    enemy.stagger = 1.1;
    enemy.vel.addScaledVector(pushDir, 3.8);
    enemy.stamina = Math.max(0, enemy.stamina - 25);
    player.stamina = Math.min(100, player.stamina + 15);
    addLog('KLINČ VYHRÁN', '#4ade80');
    AudioSynth.playGrunt(0.85);
    AudioSynth.playClash(0.85);
    spawnHitEffect(enemy.pos.clone().add(vec3(0, 1.2, 0)), 0xffcf6a, 12);
  } else {
    player.stagger = 0.85;
    player.vel.addScaledVector(pushDir, -2.4);
    player.stamina = Math.max(0, player.stamina - 20);
    addLog('KLINČ PROHRÁN', '#ff4a3d');
    AudioSynth.playGrunt(1.25);
    AudioSynth.playBlock(0.8);
    cameraShake = Math.max(cameraShake, 0.08);
  }
}

function updateClinchUI() {
  let el = $('clinch-ui');
  if (clinchTimer > 0) {
    if (!el) {
      el = document.createElement('div');
      el.id = 'clinch-ui';
      el.style.position = 'fixed';
      el.style.left = '50%';
      el.style.top = '40%';
      el.style.transform = 'translate(-50%, -50%)';
      el.style.zIndex = '35';
      el.style.width = '240px';
      el.style.padding = '14px';
      el.style.background = 'rgba(10, 10, 15, 0.9)';
      el.style.border = '1px solid rgba(214, 168, 79, 0.4)';
      el.style.borderRadius = '12px';
      el.style.backdropFilter = 'blur(10px)';
      el.style.boxShadow = '0 15px 35px rgba(0,0,0,0.8)';
      el.style.textAlign = 'center';
      el.style.color = '#fff';
      el.style.fontFamily = "'Cinzel', serif";
      el.style.pointerEvents = 'none';

      el.innerHTML = `
        <div style="font-size: 14px; font-weight: bold; letter-spacing: 0.1em; margin-bottom: 8px; text-transform: uppercase; color: #ffcf6a;">Přetlačování!</div>
        <div style="font-size: 10px; font-family: 'Inter', sans-serif; color: #aaa; margin-bottom: 10px;">Mačkej [F] nebo klikej pro přetlačení</div>
        <div style="width: 100%; height: 16px; background: rgba(0,0,0,0.6); border: 1px solid rgba(255,255,255,0.1); border-radius: 6px; overflow: hidden; position: relative;">
          <div id="clinch-bar" style="height: 100%; width: 50%; background: linear-gradient(90deg, #ff4a3d, #ffcf6a, #4ade80); transition: width 0.05s ease-out;"></div>
          <div style="position: absolute; left: 50%; top: 0; bottom: 0; width: 2px; background: rgba(255,255,255,0.5); transform: translateX(-50%);"></div>
        </div>
      `;
      document.body.appendChild(el);
    }
    const bar = $('clinch-bar');
    if (bar) {
      bar.style.width = clinchProgress + '%';
    }
  } else {
    if (el) {
      el.remove();
    }
  }
}

function createBoltMesh() {
  const group = new THREE.Group();
  
  // shaft
  const shaftMat = new THREE.MeshStandardMaterial({ color: 0x5a3f32, roughness: 0.8 });
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.35, 5), shaftMat);
  group.add(shaft);
  
  // tip
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x444444, metalness: 0.9, roughness: 0.3 });
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.06, 5), steelMat);
  tip.position.y = 0.19; // tip at the front
  group.add(tip);
  
  // fletching
  const fletchMat = new THREE.MeshBasicMaterial({ color: 0xb32222 });
  const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.06, 0.02), fletchMat);
  f1.position.set(0, -0.14, 0.01);
  group.add(f1);
  
  const f2 = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.06, 0.002), fletchMat);
  f2.position.set(0.01, -0.14, 0);
  group.add(f2);
  
  return group;
}

function fireCrossbow() {
  if (!crossbowLoaded || crossbowCooldown > 0 || !enemy.alive) {
    addLog('Kuše není připravená', '#aaa');
    return;
  }
  crossbowLoaded = false;
  crossbowCooldown = 4.2;
  player.stamina = Math.max(0, player.stamina - 15);
  
  AudioSynth.playCrossbowFire();
  setTimeout(() => {
    if (gameRunning && player.alive) {
      AudioSynth.playReload();
      addLog('Kuše nabita', '#4ade80');
    }
  }, 3000);

  const boltMesh = createBoltMesh();
  scene.add(boltMesh);

  const f = cameraForward();
  const r = getFlatRight();
  const startPos = camera.position.clone().addScaledVector(f, 0.4).addScaledVector(r, 0.15).add(vec3(0, -0.1, 0));
  boltMesh.position.copy(startPos);

  bolts.push({
    mesh: boltMesh,
    pos: startPos,
    vel: f.clone().multiplyScalar(40),
    active: true
  });

  addLog('VÝSTŘEL Z KUŠE', '#ff8b2c');
  cameraShake = Math.max(cameraShake, 0.05);
}

function updateBolts(dt) {
  for (let i = bolts.length - 1; i >= 0; i--) {
    const b = bolts[i];
    if (!b.active) continue;

    b.pos.addScaledVector(b.vel, dt);
    b.mesh.position.copy(b.pos);
    const dir = b.vel.clone().normalize();
    b.mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);

    if (Math.random() < 0.8) {
      const trailMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.008, 4, 3),
        new THREE.MeshBasicMaterial({ color: 0xddddff, transparent: true, opacity: 0.45 })
      );
      trailMesh.position.copy(b.pos);
      scene.add(trailMesh);
      particles.push({
        mesh: trailMesh,
        life: 0.15,
        vel: vec3(0, 0, 0)
      });
    }

    if (enemy.alive) {
      let dx = b.pos.x - enemy.pos.x;
      let dz = b.pos.z - enemy.pos.z;
      let dist2D = Math.hypot(dx, dz);
      let inHeight = (b.pos.y >= 0.2 && b.pos.y <= 2.0);
      if (dist2D < 0.38 && inHeight) {
        b.active = false;
        const damage = 35 + Math.random() * 12;
        enemy.applyDamage(damage, b.pos.clone(), false);
        AudioSynth.playHit(0.85);
        
        enemy.group.updateMatrixWorld(true);
        enemy.group.attach(b.mesh);
        
        spawnHitEffect(b.pos, 0xff2424, 10);
        continue;
      }
    }

    if (b.pos.y <= 0.05) {
      b.active = false;
      b.pos.y = 0.01;
      b.mesh.position.copy(b.pos);
      AudioSynth.playBlock(0.5);
      spawnHitEffect(b.pos, 0xffcf6a, 4);
      continue;
    }

    let hitCol = false;
    for (let c = 0; c < 20; c++) {
      const a = c / 20 * Math.PI * 2;
      const cx = Math.cos(a) * 7.55;
      const cz = Math.sin(a) * 7.55;
      const distCol = Math.hypot(b.pos.x - cx, b.pos.z - cz);
      if (distCol < 0.32 && b.pos.y < 3.2) {
        b.active = false;
        hitCol = true;
        AudioSynth.playBlock(0.65);
        spawnHitEffect(b.pos, 0xffd16f, 6);
        break;
      }
    }
    if (hitCol) continue;

    if (b.pos.lengthSq() > 120) {
      scene.remove(b.mesh);
      bolts.splice(i, 1);
    }
  }
}

function getWeaponTipWorld() {
  const p = vec3(0, 0.82, 0);
  weaponModel.updateMatrixWorld(true);
  return p.applyMatrix4(weaponModel.matrixWorld);
}

function updateFirstPersonWeapon(dt) {
  swayX *= Math.pow(0.002, dt);
  swayY *= Math.pow(0.002, dt);
  recoilPos.lerp(new THREE.Vector3(0, 0, 0), dt * 12);
  recoilRot.lerp(new THREE.Vector3(0, 0, 0), dt * 12);

  let targetPos = vec3(0.34, -0.22, -0.62);
  let targetRot = vec3(-0.24, -0.12, -0.34);
  let speed = 10;

  if (player.attackState === 'windup') {
    const p = smooth01(player.attackTimer / (player.activeCombo ? ATTACK.windup * 0.8 : ATTACK.windup));
    speed = 11;
    if (player.attackDir === 'up') { targetPos.set(0.34, -0.03, -0.58); targetRot.set(-0.98, -0.08, -0.26); }
    if (player.attackDir === 'down') { targetPos.set(0.26, -0.45, -0.55); targetRot.set(0.30, -0.03, -0.32); }
    if (player.attackDir === 'left') { targetPos.set(-0.14, -0.18, -0.58); targetRot.set(-0.35, 0.58, -0.62); }
    if (player.attackDir === 'right') { targetPos.set(0.58, -0.16, -0.56); targetRot.set(-0.38, -0.58, -0.16); }
    if (player.attackDir === 'thrust') { targetPos.set(0.26, -0.20, -0.42); targetRot.set(-0.22, -0.03, -0.25); }
    targetPos.z += 0.08 * p;
  } else if (player.attackState === 'swing') {
    const p = smooth01(player.attackTimer / (player.activeCombo ? ATTACK.swing * 0.8 : ATTACK.swing));
    speed = 22;
    if (player.attackDir === 'up') { targetPos.set(0.30, 0.26, -0.86); targetRot.set(-1.58, -0.08, -0.04); }
    if (player.attackDir === 'down') { targetPos.set(0.24, -0.50, -0.86); targetRot.set(0.88, -0.02, -0.04); }
    if (player.attackDir === 'left') { targetPos.set(-0.38 + 0.18*p, -0.03, -0.82); targetRot.set(-0.36, 1.15, -0.20); }
    if (player.attackDir === 'right') { targetPos.set(0.68 - 0.18*p, -0.04, -0.82); targetRot.set(-0.38, -1.15, 0.08); }
    if (player.attackDir === 'thrust') { targetPos.set(0.24, -0.15, -1.08); targetRot.set(-0.12, -0.01, -0.16); }
    if (Math.random() < 0.75) addWeaponTrail();
  } else if (player.attackState === 'recovery') {
    speed = 9;
    const p = smooth01(player.attackTimer / ATTACK.recovery);
    targetPos.set(lerp(0.24, 0.34, p), lerp(-0.28, -0.22, p), lerp(-0.72, -0.62, p));
    targetRot.set(lerp(-0.15, -0.24, p), lerp(0.04, -0.12, p), lerp(-0.08, -0.34, p));
  } else if (blockHeld) {
    speed = parryTimer > 0 ? 16 : 12;
    if (blockDir === 'up') { targetPos.set(0.24, 0.06, -0.54); targetRot.set(-1.02, -0.02, -0.24); }
    if (blockDir === 'down') { targetPos.set(0.18, -0.38, -0.54); targetRot.set(0.56, -0.01, -0.30); }
    if (blockDir === 'left') { targetPos.set(0.02, -0.16, -0.52); targetRot.set(-0.34, 0.55, -0.55); }
    if (blockDir === 'right') { targetPos.set(0.47, -0.15, -0.52); targetRot.set(-0.34, -0.55, -0.18); }
    if (blockDir === 'thrust') { targetPos.set(0.25, -0.12, -0.54); targetRot.set(-0.28, 0, -0.28); }
  } else {
    if (activeDir === 'up') { targetPos.set(0.30, -0.08, -0.62); targetRot.set(-0.58, -0.05, -0.28); }
    if (activeDir === 'down') { targetPos.set(0.22, -0.34, -0.60); targetRot.set(0.12, -0.03, -0.34); }
    if (activeDir === 'left') { targetPos.set(0.12, -0.20, -0.61); targetRot.set(-0.30, 0.25, -0.47); }
    if (activeDir === 'right') { targetPos.set(0.42, -0.20, -0.61); targetRot.set(-0.30, -0.25, -0.30); }
    if (activeDir === 'thrust') { targetPos.set(0.27, -0.20, -0.68); targetRot.set(-0.22, 0, -0.26); }
  }

  // Combine targetPos/Rot with sway and recoil
  let finalPos = targetPos.clone();
  finalPos.x += swayX + recoilPos.x;
  finalPos.y += swayY + recoilPos.y;
  finalPos.z += recoilPos.z;

  let finalRot = targetRot.clone();
  finalRot.x += -swayY + recoilRot.x;
  finalRot.y += swayX + recoilRot.y;
  finalRot.z += recoilRot.z;

  const t = 1 - Math.pow(0.00001, dt * speed / 10);
  weaponModel.position.lerp(finalPos, t);
  weaponModel.rotation.x = lerp(weaponModel.rotation.x, finalRot.x, t);
  weaponModel.rotation.y = lerp(weaponModel.rotation.y, finalRot.y, t);
  weaponModel.rotation.z = lerp(weaponModel.rotation.z, finalRot.z, t);

  updateWeaponTrail(dt);
}

function addWeaponTrail() {
  const tip = getWeaponTipWorld();
  let color = 0xf9f6e8;
  if (player.activeCombo) {
    color = player.activeCombo.color === '#ffd700' ? 0xffd700 : 0x00f0ff;
  }
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.018, 6, 4),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: player.activeCombo ? 0.85 : 0.65 })
  );
  mesh.position.copy(tip);
  scene.add(mesh);
  weaponTrail.push({ mesh, life: player.activeCombo ? 0.35 : 0.22 });
}

function addWeaponTrailBurst() {
  for (let i = 0; i < 3; i++) addWeaponTrail();
}

function updateWeaponTrail(dt) {
  for (let i = weaponTrail.length - 1; i >= 0; i--) {
    const t = weaponTrail[i];
    t.life -= dt;
    t.mesh.material.opacity = Math.max(0, t.life * 3);
    t.mesh.scale.multiplyScalar(1 + dt * 1.5);
    if (t.life <= 0) {
      scene.remove(t.mesh);
      weaponTrail.splice(i, 1);
    }
  }
}

function spawnHitEffect(pos, color, count = 8) {
  const isRed = (color === 0xff2424 || color === 0xff3030 || color === 0xff2a2a);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(isRed ? 0.032 : 0.024, 5, 4),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85 })
    );
    mesh.position.copy(pos);
    scene.add(mesh);
    particles.push({
      mesh,
      life: 0.45 + Math.random() * 0.25,
      vel: vec3((Math.random() - 0.5) * 3.8, Math.random() * 2.9 + 1.0, (Math.random() - 0.5) * 3.8),
      isBlood: isRed,
      isDust: false,
    });
  }
  if (isRed) {
    addHitMarker();
    spawnBloodDecal(pos);
  }
}

function spawnBloodDecal(worldPos) {
  const size = 0.3 + Math.random() * 0.45;
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  // Dark red base
  ctx.fillStyle = '#4a0a0a';
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  // Random darker splotches
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = `rgba(${20 + Math.random() * 30}, 0, 0, ${0.5 + Math.random() * 0.5})`;
    ctx.beginPath();
    ctx.arc(16 + Math.random() * 32, 16 + Math.random() * 32, 4 + Math.random() * 10, 0, Math.PI * 2);
    ctx.fill();
  }
  const texture = new THREE.CanvasTexture(canvas);
  const mesh = new THREE.Mesh(
    new THREE.CircleGeometry(size, 16),
    new THREE.MeshBasicMaterial({ map: texture, transparent: true, opacity: 0.7, depthWrite: false })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(worldPos.x + (Math.random() - 0.5) * 0.4, 0.02, worldPos.z + (Math.random() - 0.5) * 0.4);
  scene.add(mesh);
  bloodGroundDecals.push(mesh);
  // Limit to 35
  while (bloodGroundDecals.length > 35) {
    const old = bloodGroundDecals.shift();
    scene.remove(old);
  }
}

function addHitMarker() {
  const el = document.createElement('div');
  el.className = 'hit-marker';
  el.innerHTML = '✕';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 350);
}

function showKillConfirm() {
  const el = document.createElement('div');
  el.className = 'kill-confirm';
  el.textContent = 'ZABIT!';
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

function initScreenShake() {
  screenShakeEl = document.createElement('div');
  screenShakeEl.className = 'screen-shake-overlay';
  document.body.appendChild(screenShakeEl);
}

function triggerScreenShake(intensity) {
  if (!screenShakeEl) return;
  screenShakeEl.classList.add('screen-shake');
  const dur = Math.min(intensity * 100, 500);
  setTimeout(() => {
    if (screenShakeEl) screenShakeEl.classList.remove('screen-shake');
  }, dur);
}

function spawnDustParticle(p) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.04, 5, 4),
    new THREE.MeshBasicMaterial({ color: 0xbbaa88, transparent: true, opacity: 0.35 })
  );
  mesh.position.set(
    p.pos.x + (Math.random() - 0.5) * 0.3,
    0.05,
    p.pos.z + (Math.random() - 0.5) * 0.3
  );
  scene.add(mesh);
  particles.push({
    mesh,
    life: 0.5 + Math.random() * 0.3,
    vel: vec3((Math.random() - 0.5) * 0.6, 0.8 + Math.random() * 0.5, (Math.random() - 0.5) * 0.6),
    isBlood: false,
    isDust: true,
  });
}

function applyRagdollDeath(e) {
  e._deathTimer = 0;
  e._deathDuration = 0.9;
  e._deathStartRot = e.group.rotation.x;
  e._deathStartY = e.group.position.y;
  const pushDir = e.pos.clone().sub(player.pos).setY(0).normalize();
  e._deathVel = pushDir.multiplyScalar(1.2);
  spawnBloodDecal(e.pos);
  showKillConfirm();
}

function updateRagdollDeath(e, dt) {
  if (e._deathTimer === undefined || e._deathTimer >= e._deathDuration) return;
  e._deathTimer += dt;
  const t = Math.min(e._deathTimer / e._deathDuration, 1.0);
  const eased = t * t * (3 - 2 * t); // smoothstep
  e.group.rotation.x = lerp(e._deathStartRot, Math.PI / 2, eased);
  e.group.position.y = lerp(e._deathStartY, 0.12, eased);
  // Horizontal drift
  if (e._deathVel) {
    e.pos.x += e._deathVel.x * dt * (1 - t);
    e.pos.z += e._deathVel.z * dt * (1 - t);
    e.group.position.x = e.pos.x;
    e.group.position.z = e.pos.z;
  }
}

function updateAllParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt;
    if (p.isDust) {
      // Dust: floats up, scales up, fades out
      p.vel.y -= 1.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.scale.multiplyScalar(1 + dt * 2.5);
      p.mesh.material.opacity = Math.max(0, p.life * 0.7);
    } else if (p.isBlood) {
      // Blood: heavier gravity
      p.vel.y -= 9.8 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.max(0, p.life * 1.7);
    } else {
      // Sparks: lighter gravity (original behavior)
      p.vel.y -= 7.5 * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      p.mesh.material.opacity = Math.max(0, p.life * 1.7);
    }
    if (p.life <= 0 || p.mesh.position.y < -0.05) {
      scene.remove(p.mesh);
      particles.splice(i, 1);
    }
  }
}

function clearAllVisuals() {
  for (const p of particles) scene.remove(p.mesh);
  for (const t of weaponTrail) scene.remove(t.mesh);
  for (const b of bolts) scene.remove(b.mesh);
  for (const d of bloodGroundDecals) scene.remove(d);
  particles = [];
  weaponTrail = [];
  bolts = [];
  bloodGroundDecals = [];
  // Remove any lingering DOM effects
  document.querySelectorAll('.hit-marker, .kill-confirm, .blood-splatter, .death-vignette').forEach(el => el.remove());
}

function addLog(text, color = '#fff') {
  const el = document.createElement('div');
  el.className = 'log-msg';
  el.textContent = text;
  el.style.color = color;
  dom.floatingLog.appendChild(el);
  window.setTimeout(() => el.remove(), 1050);
}

function flashBlood(amount = 0.25) {
  bloodFlashTimer = Math.max(bloodFlashTimer, amount);
  // Directional edge blood splatter for heavy hits
  if (amount > 0.2) {
    const el = document.createElement('div');
    el.className = 'blood-splatter ' + (Math.random() < 0.5 ? 'left' : 'right');
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1600);
  }
}


function showEnd(won) {
  dom.endBanner.classList.remove('hidden');
  dom.endTitle.textContent = won ? 'VÍTĚZSTVÍ' : 'PORÁŽKA';
  dom.endTitle.style.color = won ? '#4ade80' : '#d12b2b';
  dom.endSub.textContent = 'Stiskni R pro další souboj';
  perfectBlockActive = false;
  updatePerfectShieldUI();
  
  if (won) {
    AudioSynth.playVictory();
  } else {
    AudioSynth.playDefeat();
  }
}

function updateCamera(dt) {
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
  let camPos = player.pos.clone().add(vec3(0, PLAYER_EYE, 0));
  if (cameraShake > 0.0005) {
    camPos.x += (Math.random() - 0.5) * cameraShake;
    camPos.y += (Math.random() - 0.5) * cameraShake * 0.65;
    camPos.z += (Math.random() - 0.5) * cameraShake;
    cameraShake *= Math.pow(0.025, dt);
  }
  camera.position.copy(camPos);

  // Raycast to detect if columns block view to the enemy (occlusion transparency)
  if (columns.length > 0 && enemy && enemy.alive) {
    columns.forEach(col => {
      col.material.transparent = true;
      col.material.opacity = 1.0;
    });

    const enemyTarget = enemy.pos.clone().add(vec3(0, 1.25, 0));
    const rayDir = enemyTarget.clone().sub(camPos).normalize();
    const rayDist = camPos.distanceTo(enemyTarget);

    const raycaster = new THREE.Raycaster(camPos, rayDir);
    const intersects = raycaster.intersectObjects(columns);

    for (let hit of intersects) {
      if (hit.distance < rayDist) {
        hit.object.material.opacity = 0.22; // Make column transparent
      }
    }
  }
}

function updateRoseUI() {
  for (const dir of DIRS) {
    const el = $(DIR_TO_ROSE[dir]);
    el.classList.remove('active', 'block', 'parry', 'warning');
  }
  $(DIR_TO_ROSE[activeDir]).classList.add('active');
  if (blockHeld) {
    const b = $(DIR_TO_ROSE[blockDir]);
    b.classList.add(parryTimer > 0 ? 'parry' : 'block');
  }
  if (enemy.alive && (enemy.attackState === 'windup' || enemy.attackState === 'swing')) {
    $(DIR_TO_ROSE[enemy.attackDir]).classList.add('warning');
  }
}

function updateHUD() {
  dom.pHealth.style.width = Math.max(0, player.hp) + '%';
  dom.pHealthTxt.textContent = Math.ceil(player.hp) + ' / 100';
  dom.pStamina.style.width = Math.max(0, player.stamina) + '%';
  dom.pStaminaTxt.textContent = Math.ceil(player.stamina);

  dom.eHealth.style.width = Math.max(0, enemy.hp) + '%';
  dom.eHealthTxt.textContent = Math.ceil(enemy.hp) + ' / 100';
  dom.eStamina.style.width = Math.max(0, enemy.stamina) + '%';
  dom.eStaminaTxt.textContent = Math.ceil(enemy.stamina);
  dom.scoreLine.textContent = 'SKÓRE ' + score.p + ' : ' + score.e;

  let state = '● STŘEH';
  if (clinchTimer > 0) state = '◆ KLINČ';
  else if (player.stagger > 0) state = '× OMÁMENÍ';
  else if (player.attackState === 'windup') state = '◉ NÁPŘAH ' + DIR_LABEL[player.attackDir].toUpperCase();
  else if (player.attackState === 'swing') state = '⚔ ÚTOK ' + DIR_LABEL[player.attackDir].toUpperCase();
  else if (player.attackState === 'recovery') state = '↻ NÁVRAT ZBRANĚ';
  else if (blockHeld) state = parryTimer > 0 ? '✦ PARRY OKNO' : '▣ BLOK ' + DIR_LABEL[blockDir].toUpperCase();
  else if (riposteTimer > 0) state = '✦ RIPOSTA PŘIPRAVENA';
  dom.combatState.textContent = state;

  dom.enemyIntent.classList.remove('danger', 'blocking');
  if (!enemy.alive) dom.enemyIntent.textContent = 'Soupeř padl';
  else if (enemy.stagger > 0) dom.enemyIntent.textContent = 'Soupeř je rozhozený';
  else if (enemy.blocking) { dom.enemyIntent.textContent = 'Soupeř blokuje: ' + DIR_LABEL[enemy.blockDir]; dom.enemyIntent.classList.add('blocking'); }
  else if (enemy.attackState === 'windup') { dom.enemyIntent.textContent = 'Soupeř napřahuje: ' + DIR_LABEL[enemy.attackDir]; dom.enemyIntent.classList.add('danger'); }
  else if (enemy.attackState === 'swing') { dom.enemyIntent.textContent = 'Soupeř útočí!'; dom.enemyIntent.classList.add('danger'); }
  else if (enemy.attackState === 'recovery') dom.enemyIntent.textContent = 'Soupeř se vrací do střehu';
  else dom.enemyIntent.textContent = 'Soupeř hledá vzdálenost';

  const cValEl = $('comboVal');
  if (cValEl) {
    if (comboTimer > 0 && comboCount > 0) {
      cValEl.textContent = comboCount + '×';
      cValEl.style.color = 'var(--gold2)';
    } else {
      cValEl.textContent = 'žádné';
      cValEl.style.color = '#888';
    }
  }
}

function updateTimers(dt) {
  parryTimer = Math.max(0, parryTimer - dt);
  riposteTimer = Math.max(0, riposteTimer - dt);
  
  if (clinchTimer > 0) {
    clinchTimer -= dt;
    const aiPush = (16 + (enemy.stamina / 100) * 18) * dt;
    clinchProgress = Math.max(0, clinchProgress - aiPush);
    updateClinchUI();

    if (clinchProgress <= 0) {
      resolveClinch(false);
    } else if (clinchProgress >= 100) {
      resolveClinch(true);
    } else if (clinchTimer <= 0) {
      resolveClinch(clinchProgress >= 50);
    }
  }

  crossbowCooldown = Math.max(0, crossbowCooldown - dt);
  if (crossbowCooldown <= 0) crossbowLoaded = true;
  comboTimer = Math.max(0, comboTimer - dt);
  if (comboTimer <= 0) comboCount = 0;
  if (bloodFlashTimer > 0) {
    bloodFlashTimer = Math.max(0, bloodFlashTimer - dt);
    dom.bloodFlash.style.opacity = (bloodFlashTimer * 1.7).toFixed(3);
  } else {
    dom.bloodFlash.style.opacity = '0';
  }
}

function animate() {
  requestAnimationFrame(animate);
  let dt = Math.min(clock.getDelta(), 0.05);
  if (gameRunning) {
    AudioSynth.updateAmbient(dt);
    torches.forEach((t) => {
      t.intensity = 1.55 + Math.sin(performance.now() * 0.006 + t.userData.seed) * 0.25 + Math.random() * 0.08;
    });
    updateTimers(dt);
    
    if (clinchTimer > 0) {
      let pushDir = enemy.pos.clone().sub(player.pos).setY(0).normalize();
      enemy.pos.copy(player.pos).addScaledVector(pushDir, 1.05);
      enemy.vel.set(0, 0, 0);
    }

    player.update(dt);
    enemy.update(dt);
    resolveBodyCollision();
    updateCamera(dt);
    updateFirstPersonWeapon(dt);
    updateAllParticles(dt);
    updateBolts(dt);
    updateRoseUI();
    updateHUD();
  }
  renderer.render(scene, camera);
}

function triggerPerfectBlock() {
  perfectBlockActive = false;
  updatePerfectShieldUI();

  // Play loud metallic clash
  AudioSynth.playClash(1.0);
  
  // Stamina cost for deflecting
  player.stamina = Math.max(0, player.stamina - 12);
  
  // Text feedback
  addLog('DOKONALÝ BLOK!', '#4ade80');
  
  // Camera shake
  cameraShake = Math.max(cameraShake, 0.04);

  // Stagger enemy and push back
  enemy.stagger = 0.75;
  enemy.attackState = 'recovery';
  enemy.attackTimer = 0;
  enemy.stamina = Math.max(0, enemy.stamina - 15);
  
  const pushDir = enemy.pos.clone().sub(player.pos).setY(0).normalize();
  enemy.vel.addScaledVector(pushDir, 2.8);

  // Riposte timer opened!
  riposteTimer = 0.8;
  
  // Visual effects
  spawnHitEffect(enemy.weaponTip.clone(), 0x63caff, 12);

  // Visual spring recoil
  recoilPos.set(0.08, -0.06, 0.16);
  recoilRot.set(0.25, -0.12, 0.14);
}

function updatePerfectShieldUI() {
  const shieldEl = $('perfect-shield');
  if (shieldEl) {
    if (perfectBlockActive && gameRunning && player.alive) {
      shieldEl.classList.remove('hidden');
    } else {
      shieldEl.classList.add('hidden');
    }
  }
}

function bindTouchControls() {
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    touchControlsActive = true;
    dom.toggleTouchBtn.innerText = 'Dotykové ovládání: ZAP';
    dom.toggleTouchBtn.style.borderColor = 'var(--gold)';
  }

  const leftJoy = { x: 0, y: 0, startX: 0, startY: 0 };
  const rightJoy = { x: 0, y: 0, startX: 0, startY: 0 };
  const baseRadius = 55;

  window.addEventListener('touchstart', (e) => {
    if (!gameRunning || !touchControlsActive || !player.alive) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];
      const isLeft = touch.clientX < window.innerWidth / 2;
      const target = touch.target;

      const isActionButton = target.classList.contains('action-btn') || target.closest('.action-buttons-container');
      const isMenuBtn = target.id === 'menuBtn';

      if (isMenuBtn) continue;

      if (isLeft) {
        if (leftTouchId === null) {
          leftTouchId = touch.identifier;
          const rect = dom.joystickLeft.getBoundingClientRect();
          leftJoy.startX = rect.left + rect.width / 2;
          leftJoy.startY = rect.top + rect.height / 2;
        }
      } else {
        if (!isActionButton) {
          const rect = dom.joystickRight.getBoundingClientRect();
          const dx = touch.clientX - (rect.left + rect.width / 2);
          const dy = touch.clientY - (rect.top + rect.height / 2);

          if (Math.hypot(dx, dy) < rect.width * 0.8 && rightTouchId === null) {
            rightTouchId = touch.identifier;
            rightJoy.startX = rect.left + rect.width / 2;
            rightJoy.startY = rect.top + rect.height / 2;
          } else if (dragTouchId === null) {
            dragTouchId = touch.identifier;
            lastDragX = touch.clientX;
            lastDragY = touch.clientY;
          }
        }
      }
    }
  });

  window.addEventListener('touchmove', (e) => {
    if (!gameRunning || !touchControlsActive || !player.alive) return;

    for (let i = 0; i < e.touches.length; i++) {
      const touch = e.touches[i];

      if (touch.identifier === leftTouchId) {
        const dx = touch.clientX - leftJoy.startX;
        const dy = touch.clientY - leftJoy.startY;
        const dist = Math.hypot(dx, dy);
        const limit = Math.min(dist, baseRadius);
        const angle = Math.atan2(dy, dx);

        const stickX = Math.cos(angle) * limit;
        const stickY = Math.sin(angle) * limit;

        dom.joystickLeftStick.style.transform = `translate(calc(-50% + ${stickX}px), calc(-50% + ${stickY}px))`;

        const nx = stickX / baseRadius;
        const ny = stickY / baseRadius;

        input.w = ny < -0.35;
        input.s = ny > 0.35;
        input.d = nx > 0.35;
        input.a = nx < -0.35;
      }
      else if (touch.identifier === rightTouchId) {
        const dx = touch.clientX - rightJoy.startX;
        const dy = touch.clientY - rightJoy.startY;
        const dist = Math.hypot(dx, dy);
        const limit = Math.min(dist, baseRadius);
        const angle = Math.atan2(dy, dx);

        const stickX = Math.cos(angle) * limit;
        const stickY = Math.sin(angle) * limit;

        dom.joystickRightStick.style.transform = `translate(calc(-50% + ${stickX}px), calc(-50% + ${stickY}px))`;

        const nx = stickX / baseRadius;
        const ny = stickY / baseRadius;

        if (Math.hypot(nx, ny) > 0.35) {
          if (Math.abs(ny) > Math.abs(nx)) {
            activeDir = ny < 0 ? 'up' : 'down';
          } else {
            activeDir = nx > 0 ? 'right' : 'left';
          }
          if (blockHeld) blockDir = activeDir;
          updateRoseUI();
        }
      }
      else if (touch.identifier === dragTouchId) {
        const dx = touch.clientX - lastDragX;
        const dy = touch.clientY - lastDragY;
        lastDragX = touch.clientX;
        lastDragY = touch.clientY;

        yaw -= dx * 0.007;
        pitch -= dy * 0.006;
        pitch = clamp(pitch, -1.05, 1.05);
      }
    }
  });

  window.addEventListener('touchend', (e) => {
    if (!gameRunning || !touchControlsActive) return;

    for (let i = 0; i < e.changedTouches.length; i++) {
      const touch = e.changedTouches[i];

      if (touch.identifier === leftTouchId) {
        leftTouchId = null;
        dom.joystickLeftStick.style.transform = 'translate(-50%, -50%)';
        input.w = false;
        input.s = false;
        input.a = false;
        input.d = false;
      }
      else if (touch.identifier === rightTouchId) {
        rightTouchId = null;
        dom.joystickRightStick.style.transform = 'translate(-50%, -50%)';
      }
      else if (touch.identifier === dragTouchId) {
        dragTouchId = null;
      }
    }
  });

  dom.btnAttack.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning || !player.alive) return;

    if (clinchTimer > 0) {
      clinchProgress = Math.min(100, clinchProgress + 6);
      clinchMashCount++;
      AudioSynth.playBlock(0.4);
      if (Math.random() < 0.3) AudioSynth.playGrunt(1.1);
    } else {
      player.startAttack(activeDir);
    }
  });

  dom.btnThrust.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning || !player.alive) return;
    activeDir = 'thrust';
    updateRoseUI();
    player.startAttack('thrust');
  });

  dom.btnBlock.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning || !player.alive) return;
    if (perfectBlockActive) {
      triggerPerfectBlock();
    } else {
      blockHeld = true;
      blockDir = activeDir;
    }
  });

  dom.btnBlock.addEventListener('touchend', (e) => {
    e.preventDefault();
    blockHeld = false;
  });

  dom.btnClinch.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning || !player.alive) return;
    if (clinchTimer > 0) {
      clinchProgress = Math.min(100, clinchProgress + 6);
      clinchMashCount++;
      AudioSynth.playBlock(0.4);
      if (Math.random() < 0.3) AudioSynth.playGrunt(1.1);
    } else {
      startClinch();
    }
  });

  dom.btnCrossbow.addEventListener('touchstart', (e) => {
    e.preventDefault();
    if (!gameRunning || !player.alive) return;
    fireCrossbow();
  });
}

window.addEventListener('load', init);
