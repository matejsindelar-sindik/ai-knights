import * as THREE from 'three';
import './style.css';

// ==================== PROCEDURAL AUDIO SYNTHESIZER ====================
const AudioSynth = {
    ctx: null,
    init() {
        if (this.ctx) return;
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.error("AudioContext not supported", e);
        }
    },
    playSwing(speed) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        
        const bufferSize = ctx.sampleRate * 0.45;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = 2.5;
        
        const baseFreq = 160 + speed * 18;
        filter.frequency.setValueAtTime(baseFreq, now);
        filter.frequency.exponentialRampToValueAtTime(baseFreq * 2.1, now + 0.3);
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(Math.min(0.24, speed * 0.018), now + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
        
        noise.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        noise.start(now);
        noise.stop(now + 0.45);
    },
    playClash(intensity) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        
        const frequencies = [280, 390, 560, 880, 1250, 1700, 2400, 3300];
        const duration = 0.18 + intensity * 0.18;
        
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(intensity * 0.32, now);
        masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        masterGain.connect(ctx.destination);
        
        frequencies.forEach((f, idx) => {
            const osc = ctx.createOscillator();
            osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
            osc.frequency.setValueAtTime(f, now);
            osc.frequency.linearRampToValueAtTime(f * 0.94, now + duration);
            
            const oscGain = ctx.createGain();
            const decay = duration * (1.0 - (idx / frequencies.length) * 0.65);
            oscGain.gain.setValueAtTime(0.06, now);
            oscGain.gain.exponentialRampToValueAtTime(0.001, now + decay);
            
            osc.connect(oscGain);
            oscGain.connect(masterGain);
            
            osc.start(now);
            osc.stop(now + duration);
        });
        
        const noiseSize = ctx.sampleRate * 0.025;
        const noiseBuffer = ctx.createBuffer(1, noiseSize, ctx.sampleRate);
        const nd = noiseBuffer.getChannelData(0);
        for(let i=0; i<noiseSize; i++) nd[i] = Math.random() * 2 - 1;
        const noise = ctx.createBufferSource();
        noise.buffer = noiseBuffer;
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(intensity * 0.28, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.02);
        noise.connect(noiseGain);
        noiseGain.connect(masterGain);
        noise.start(now);
    },
    playHit(intensity) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        
        const duration = 0.24;
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(intensity * 0.45, now);
        masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        masterGain.connect(ctx.destination);
        
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(90, now);
        osc.frequency.exponentialRampToValueAtTime(32, now + 0.15);
        
        const oscGain = ctx.createGain();
        oscGain.gain.setValueAtTime(0.75, now);
        oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
        osc.connect(oscGain);
        oscGain.connect(masterGain);
        osc.start(now);
        osc.stop(now + duration);
        
        const bufferSize = ctx.sampleRate * 0.15;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }
        const noise = ctx.createBufferSource();
        noise.buffer = buffer;
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(260, now);
        
        const noiseGain = ctx.createGain();
        noiseGain.gain.setValueAtTime(0.42, now);
        noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        
        noise.connect(filter);
        filter.connect(noiseGain);
        noiseGain.connect(masterGain);
        noise.start(now);
        noise.stop(now + duration);
    },
    playBlock(intensity) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        
        const frequencies = [150, 210, 330, 460, 710];
        const duration = 0.14;
        
        const masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(intensity * 0.35, now);
        masterGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
        masterGain.connect(ctx.destination);
        
        frequencies.forEach(f => {
            const osc = ctx.createOscillator();
            osc.type = 'triangle';
            osc.frequency.setValueAtTime(f, now);
            
            const oscGain = ctx.createGain();
            oscGain.gain.setValueAtTime(0.15, now);
            oscGain.gain.exponentialRampToValueAtTime(0.001, now + duration);
            
            osc.connect(oscGain);
            oscGain.connect(masterGain);
            
            osc.start(now);
            osc.stop(now + duration);
        });
    },
    playGrunt(pitchScale) {
        this.init();
        if (!this.ctx) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        
        const osc1 = ctx.createOscillator();
        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(90 * pitchScale, now);
        osc1.frequency.linearRampToValueAtTime(68 * pitchScale, now + 0.18);
        
        const osc2 = ctx.createOscillator();
        osc2.type = 'triangle';
        osc2.frequency.setValueAtTime(94 * pitchScale, now);
        osc2.frequency.linearRampToValueAtTime(62 * pitchScale, now + 0.18);
        
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(200, now);
        filter.Q.value = 1.8;
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.14, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        
        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.22);
        osc2.stop(now + 0.22);
    }
};

const WEAPON_CONFIGS = {
    sword: {
        mass: 2.2,
        length: 1.0,
        color: 0xcccccc,
        baseDamage: 25,
        alignmentForce: 140,
        drag: 0.12,
        icon: '⚔️'
    },
    axe: {
        mass: 3.8,
        length: 1.15,
        color: 0x999999,
        baseDamage: 38,
        alignmentForce: 95,
        drag: 0.18,
        icon: '🪓'
    },
    hammer: {
        mass: 6.5,
        length: 1.1,
        color: 0x666666,
        baseDamage: 55,
        alignmentForce: 60,
        drag: 0.25,
        icon: '🔨'
    }
};


// ==================== GAME GLOBALS & STATE ====================
let scene, camera, renderer;
let gameState = 'menu';
let lastTime = 0;
let localPlayer = null;
const fighters = new Map(); // id -> Fighter instance
let lobbyPlayers = []; // Connected players in lobby
let activeWeapon = 'sword';
let timeScale = 1.0;
let particles = [];
let bloodDecals = [];
let columns = [];
let torches = [];
const score = { player: 0, ai: 0 };

let mouseX = 0, mouseY = 0;
let mouseDeltaX = 0, mouseDeltaY = 0;
let isRightMouseDown = false;
let cameraShake = 0;
const keyState = {};

// ==================== NETWORKING (NetworkManager) ====================
const isLocal = /^(localhost|127\.0\.0\.1|::1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[0-1])\.\d+\.\d+|.*\.local)$/.test(location.hostname);
const SIGNALING_SERVER_URL = isLocal
    ? `ws://${location.hostname}:8080`
    : 'wss://dread-steel.onrender.com';

const NetworkManager = {
    isHost: false,
    isMultiplayer: false,
    roomCode: '',
    ws: null,
    peers: {},        // clientId -> RTCPeerConnection
    dataChannels: {},  // clientId -> RTCDataChannel
    myClientId: '',
    myPlayerColor: 0x4488cc,

    iceConfig: {
        iceServers: [
            { urls: 'stun:stun.l.google.com:19302' },
            { urls: 'stun:stun1.l.google.com:19302' },
            { urls: 'stun:stun2.l.google.com:19302' }
        ]
    },

    connect() {
        return new Promise((resolve, reject) => {
            if (this.ws && this.ws.readyState === 1) {
                resolve();
                return;
            }
            this.ws = new WebSocket(SIGNALING_SERVER_URL);
            this.ws.onopen = () => resolve();
            this.ws.onerror = (err) => reject(err);
            this.ws.onmessage = (e) => this.handleSignalingMessage(JSON.parse(e.data));
            this.ws.onclose = () => {
                console.log('[Network] Signaling server disconnected.');
                showNotification('Připojení k serveru ztraceno!');
                if (gameState !== 'menu') this.disconnect();
            };
        });
    },

    async createRoom() {
        try {
            await this.connect();
            this.isHost = true;
            this.isMultiplayer = true;
            this.ws.send(JSON.stringify({ type: 'create', weaponType: activeWeapon }));
        } catch (e) {
            showNotification('Chyba při připojování k serveru!');
        }
    },

    async joinRoom(code) {
        if (!code || code.length !== 5) {
            showNotification('Zadej platný 5-místný kód!');
            return;
        }
        try {
            await this.connect();
            this.isHost = false;
            this.isMultiplayer = true;
            this.ws.send(JSON.stringify({ type: 'join', code, weaponType: activeWeapon }));
        } catch (e) {
            showNotification('Chyba při připojování k serveru!');
        }
    },

    startGame() {
        if (this.isHost && this.ws) {
            this.ws.send(JSON.stringify({ type: 'start-game' }));
        }
    },

    sendInput(input) {
        const payload = JSON.stringify({ type: 'input', input });
        const dc = this.dataChannels['host'];
        if (dc && dc.readyState === 'open') {
            dc.send(payload);
        }
    },

    broadcast(data) {
        const payload = JSON.stringify(data);
        Object.values(this.dataChannels).forEach(dc => {
            if (dc.readyState === 'open') {
                dc.send(payload);
            }
        });
    },

    disconnect() {
        this.isMultiplayer = false;
        this.isHost = false;
        this.roomCode = '';
        
        Object.values(this.peers).forEach(pc => pc.close());
        this.peers = {};
        this.dataChannels = {};
        
        if (this.ws) {
            this.ws.close();
            this.ws = null;
        }
        
        cleanupGame();
        gameState = 'menu';
        updateUIScreens();
    },

    handleSignalingMessage(msg) {
        switch (msg.type) {
            case 'created':
                this.roomCode = msg.code;
                document.getElementById('display-room-code').textContent = msg.code;
                showScreen('waiting-screen');
                document.getElementById('btn-start-multiplayer').classList.remove('hidden');
                document.getElementById('waiting-status').textContent = 'Čekání na přihlášení ostatních...';
                break;
            case 'joined':
                this.roomCode = msg.roomCode;
                this.myClientId = msg.clientId;
                this.myPlayerColor = msg.color;
                document.getElementById('display-room-code').textContent = msg.roomCode;
                showScreen('waiting-screen');
                document.getElementById('btn-start-multiplayer').classList.add('hidden');
                document.getElementById('waiting-status').textContent = 'Čekání na zahájení souboje hostitelem...';
                break;
            case 'player-list':
                lobbyPlayers = msg.players;
                this.renderLobbyPlayers();
                break;
            case 'client-joined':
                this.initiateConnection(msg.clientId);
                break;
            case 'client-disconnected':
                this.closeConnection(msg.clientId);
                showNotification(`Hráč odpojen`);
                break;
            case 'host-disconnected':
                showNotification('Hostitel zrušil místnost!');
                this.disconnect();
                break;
            case 'signal':
                this.handleSignal(msg.senderId, msg.signal);
                break;
            case 'game-started':
                startMultiplayerGame();
                break;
            case 'error':
                showNotification(msg.message);
                this.disconnect();
                break;
        }
    },

    renderLobbyPlayers() {
        const listContainer = document.getElementById('lobby-player-list');
        const countContainer = document.getElementById('player-count');
        if (listContainer && countContainer) {
            listContainer.innerHTML = '';
            countContainer.textContent = `${lobbyPlayers.length}/6`;
            
            lobbyPlayers.forEach(p => {
                const item = document.createElement('div');
                item.className = 'player-item';
                
                const dot = document.createElement('span');
                dot.className = p.id === 'host' ? 'status-dot host-dot' : 'status-dot client-dot';
                dot.style.backgroundColor = '#' + new THREE.Color(p.color).getHexString();
                dot.style.boxShadow = `0 0 8px #${new THREE.Color(p.color).getHexString()}`;
                
                const text = document.createElement('span');
                const wIcon = WEAPON_CONFIGS[p.weaponType]?.icon || '⚔️';
                text.textContent = ` ${p.name} - ${wIcon} ${p.id === this.myClientId ? ' (Vy)' : ''}`;
                
                item.appendChild(dot);
                item.appendChild(text);
                listContainer.appendChild(item);
            });
        }
    },

    async initiateConnection(clientId) {
        console.log(`[Network] Initiating connection with client: ${clientId}`);
        const pc = new RTCPeerConnection(this.iceConfig);
        this.peers[clientId] = pc;
        pc.iceQueue = [];

        const dc = pc.createDataChannel('gameChannel', { ordered: false });
        this.setupDataChannel(clientId, dc);

        pc.onicecandidate = (event) => {
            if (event.candidate && this.ws) {
                this.ws.send(JSON.stringify({
                    type: 'signal',
                    targetId: clientId,
                    signal: { candidate: event.candidate }
                }));
            }
        };

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        if (this.ws) {
            this.ws.send(JSON.stringify({
                type: 'signal',
                targetId: clientId,
                signal: { sdp: offer }
            }));
        }
    },

    async handleSignal(senderId, signal) {
        let pc = this.peers[senderId];
        
        if (!pc) {
            pc = new RTCPeerConnection(this.iceConfig);
            this.peers[senderId] = pc;
            pc.iceQueue = [];

            pc.onicecandidate = (event) => {
                if (event.candidate && this.ws) {
                    this.ws.send(JSON.stringify({
                        type: 'signal',
                        targetId: senderId,
                        signal: { candidate: event.candidate }
                    }));
                }
            };

            pc.ondatachannel = (event) => {
                this.setupDataChannel(senderId, event.channel);
            };
        }

        if (signal.sdp) {
            await pc.setRemoteDescription(new RTCSessionDescription(signal.sdp));
            if (pc.remoteDescription.type === 'offer') {
                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);
                if (this.ws) {
                    this.ws.send(JSON.stringify({
                        type: 'signal',
                        targetId: senderId,
                        signal: { sdp: answer }
                    }));
                }
            }
            if (pc.iceQueue) {
                for (const candidate of pc.iceQueue) {
                    try {
                        await pc.addIceCandidate(candidate);
                    } catch (e) {
                        console.error("[Network] Error adding queued ICE candidate", e);
                    }
                }
                pc.iceQueue = null;
            }
        } else if (signal.candidate) {
            const candidate = new RTCIceCandidate(signal.candidate);
            if (pc.remoteDescription && pc.remoteDescription.type) {
                try {
                    await pc.addIceCandidate(candidate);
                } catch (e) {
                    console.error("[Network] Error adding ICE candidate", e);
                }
            } else {
                pc.iceQueue.push(candidate);
            }
        }
    },

    setupDataChannel(clientId, dc) {
        this.dataChannels[clientId] = dc;

        dc.onopen = () => {
            console.log(`[Network] WebRTC Data Channel with ${clientId} is OPEN`);
        };

        dc.onmessage = (event) => {
            const data = JSON.parse(event.data);
            if (data.type === 'input') {
                const f = fighters.get(clientId);
                if (f) {
                    f.keys = data.input.keys;
                    
                    const sens = 0.0022;
                    f.handOffset.x += data.input.mouseDeltaX * sens;
                    f.handOffset.y -= data.input.mouseDeltaY * sens;
                    
                    const armLimit = 1.25;
                    const shoulderLoc = new THREE.Vector3(0.28, 1.52, 0.05);
                    const reachDist = f.handOffset.distanceTo(shoulderLoc);
                    if (reachDist > armLimit) {
                        const dir = new THREE.Vector3().subVectors(f.handOffset, shoulderLoc).normalize();
                        f.handOffset.copy(shoulderLoc).addScaledVector(dir, armLimit);
                    }
                    
                    f.isRightMouseDown = data.input.isRightMouseDown;
                }
            } else if (data.type === 'state') {
                this.onStateReceived(data);
            } else if (data.type === 'notification') {
                showNotification(data.text);
            } else if (data.type === 'clash') {
                AudioSynth.playClash(data.intensity);
                spawnSparks(new THREE.Vector3(data.pos.x, data.pos.y, data.pos.z), 0xffd700, 8);
            } else if (data.type === 'hit') {
                AudioSynth.playHit(data.intensity);
                AudioSynth.playGrunt(1.0 + (Math.random() - 0.5) * 0.25);
                const pos = new THREE.Vector3(data.pos.x, data.pos.y, data.pos.z);
                spawnSparks(pos, 0x880000, 15);
                addBloodDecal(pos);
                if (data.isPlayerHit) {
                    cameraShake = data.intensity * 0.05;
                }
                spawnText(pos.clone().add({x: 0, y: 2.1, z: 0}), `-${Math.ceil(data.amount)} HP`, 0xff3333);
            }
        };

        dc.onclose = () => {
            console.log(`[Network] WebRTC Data Channel with ${clientId} CLOSED`);
            this.closeConnection(clientId);
        };
    },

    onStateReceived(data) {
        if (this.isHost || !this.isMultiplayer) return;
        
        const activeIds = new Set();
        data.players.forEach(pState => {
            activeIds.add(pState.id);
            let f = fighters.get(pState.id);
            if (!f) {
                const lobbyInfo = lobbyPlayers.find(lp => lp.id === pState.id);
                const color = lobbyInfo ? lobbyInfo.color : 0xffffff;
                f = spawnFighter(
                    pState.id, 
                    pState.pos, 
                    color, 
                    new THREE.Color(color).multiplyScalar(0.6).getHex(), 
                    pState.id === this.myClientId, 
                    pState.weaponType, 
                    true // client mock is true
                );
                if (pState.id === this.myClientId) {
                    localPlayer = f;
                }
                showNotification(`Hráč vstoupil do arény`);
            }
            f.updateFromState(pState);
        });

        // Destroy disconnected
        for (const id of fighters.keys()) {
            if (!activeIds.has(id)) {
                fighters.get(id).destroy();
                fighters.delete(id);
            }
        }
    },

    closeConnection(clientId) {
        const pc = this.peers[clientId];
        if (pc) {
            pc.close();
            delete this.peers[clientId];
        }
        delete this.dataChannels[clientId];

        const f = fighters.get(clientId);
        if (f) {
            f.destroy();
            fighters.delete(clientId);
        }
    }
};

// ==================== NOTIFICATION SYSTEM ====================
function showNotification(text) {
    const container = document.getElementById('game-notifications');
    if (!container) return;
    const notif = document.createElement('div');
    notif.className = 'notification';
    notif.textContent = text;
    container.appendChild(notif);
    setTimeout(() => notif.remove(), 2000);
}

// ==================== SCREEN SWITCHER ====================
function showScreen(screenId) {
    const screens = ['lobby-screen', 'waiting-screen', 'game-hud'];
    screens.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            if (id === screenId) el.classList.remove('hidden');
            else el.classList.add('hidden');
        }
    });
}

function updateUIScreens() {
    if (gameState === 'menu') {
        showScreen('lobby-screen');
        document.exitPointerLock();
    } else if (gameState === 'lobby') {
        showScreen('lobby-screen');
        document.exitPointerLock();
    } else if (gameState === 'playing') {
        showScreen('game-hud');
    }
}

// ==================== FIGHTER CLASS (Verlet Solver) ====================
class Fighter {
    constructor({ id, isPlayer, color, accentColor, position, weaponType, isClientMock = false }) {
        this.id = id;
        this.isPlayer = isPlayer;
        this.isClientMock = isClientMock;
        this.alive = true;
        this.health = 100;
        this.maxHealth = 100;
        this.stamina = 100;
        this.score = 0;
        this.weaponType = weaponType;
        
        this.pos = new THREE.Vector3(position.x, position.y, position.z);
        this.vel = new THREE.Vector3();
        this.radius = 0.55;
        this.mass = 80; 
        this.angle = isPlayer ? Math.PI : 0;
        this.targetAngle = this.angle;
        this.isAI = (this.id === 'ai');

        this.stunned = 0; 
        this.blocking = false;
        this.recovery = 0;          
        this.hitCooldown = 0;       
        this.swingTravel = 0;       
        this.windupReady = false;   
        this.prevTip = null;
        this.desiredHandOffset = new THREE.Vector3(0.28, 1.18, 0.48);
        this.handOffset = this.desiredHandOffset.clone();

        this.group = new THREE.Group();
        this.buildVisuals(color, accentColor);
        this.setupWeaponPhysics();

        this.leftFootPos = new THREE.Vector3(-0.15, 0, 0).add(this.pos);
        this.rightFootPos = new THREE.Vector3(0.15, 0, 0).add(this.pos);
        this.stepProgress = 0;
        this.activeStepLeg = 'left';
        this.lastPos = this.pos.clone();
        this.lastAngle = this.angle;

        this.keys = { w: false, a: false, s: false, d: false };
        this.aiTarget = null;
    }

    buildVisuals(colorHex, accentHex) {
        const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.6, metalness: 0.1 });
        const jointMat = new THREE.MeshStandardMaterial({ color: 0x33333c, roughness: 0.5, metalness: 0.3 });
        const ironMat = new THREE.MeshStandardMaterial({ color: 0x888899, roughness: 0.3, metalness: 0.8 });

        this.head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 16, 12), mat);
        this.head.position.y = 1.85;
        this.head.castShadow = true;
        this.group.add(this.head);

        this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.35), mat);
        this.torso.position.y = 1.35;
        this.torso.castShadow = true;
        this.group.add(this.torso);

        this.shoulderR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), jointMat);
        this.shoulderR.position.set(0.35, 1.6, 0);
        this.group.add(this.shoulderR);

        this.shoulderL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), jointMat);
        this.shoulderL.position.set(-0.35, 1.6, 0);
        this.group.add(this.shoulderL);

        this.upperArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.45), mat);
        this.lowerArmR = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.4), mat);
        this.upperArmR.castShadow = true;
        this.lowerArmR.castShadow = true;
        this.group.add(this.upperArmR);
        this.group.add(this.lowerArmR);

        this.upperArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.45), mat);
        this.lowerArmL = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.4), mat);
        this.upperArmL.castShadow = true;
        this.lowerArmL.castShadow = true;
        this.group.add(this.upperArmL);
        this.group.add(this.lowerArmL);

        this.weaponGroup = new THREE.Group();
        this.buildWeaponMesh(ironMat, jointMat);
        scene.add(this.weaponGroup);

        this.upperLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.5), mat);
        this.lowerLegL = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.45), mat);
        this.upperLegL.castShadow = true;
        this.lowerLegL.castShadow = true;
        this.group.add(this.upperLegL);
        this.group.add(this.lowerLegL);

        this.upperLegR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.5), mat);
        this.lowerLegR = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.45), mat);
        this.upperLegR.castShadow = true;
        this.lowerLegR.castShadow = true;
        this.group.add(this.upperLegR);
        this.group.add(this.lowerLegR);
    }

    buildWeaponMesh(ironMat, brassMat) {
        const cfg = WEAPON_CONFIGS[this.weaponType];
        const handleGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.42, 8);
        const handleMat = new THREE.MeshStandardMaterial({ color: 0x422a1d, roughness: 0.8 });
        const handle = new THREE.Mesh(handleGeo, handleMat);
        handle.position.y = 0.15;
        handle.castShadow = true;
        this.weaponGroup.add(handle);

        if (this.weaponType === 'sword') {
            const guard = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 0.04), brassMat);
            guard.position.y = 0.34;
            guard.castShadow = true;
            this.weaponGroup.add(guard);

            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, cfg.length - 0.34, 0.015), ironMat);
            blade.position.y = 0.34 + (cfg.length - 0.34)/2;
            blade.castShadow = true;
            this.weaponGroup.add(blade);
        } 
        else if (this.weaponType === 'axe') {
            handle.scale.y = 2.0;
            handle.position.y = 0.2;

            const headGroup = new THREE.Group();
            headGroup.position.y = 0.7;

            const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.03), ironMat);
            blade.position.x = 0.12;
            blade.castShadow = true;
            headGroup.add(blade);

            const sharp = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.24, 0.01), ironMat);
            sharp.position.x = 0.21;
            sharp.rotation.y = 0.1;
            headGroup.add(sharp);

            this.weaponGroup.add(headGroup);
        } 
        else if (this.weaponType === 'hammer') {
            handle.scale.y = 2.2;
            handle.position.y = 0.25;

            const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 0.16), ironMat);
            head.position.y = 0.8;
            head.castShadow = true;
            this.weaponGroup.add(head);
        }
    }

    setupWeaponPhysics() {
        const cfg = WEAPON_CONFIGS[this.weaponType];
        
        this.handOffset = new THREE.Vector3(0.28, 1.18, 0.48);
        this.desiredHandOffset = this.handOffset.clone();
        
        const handLocal = this.handOffset.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);
        this.handPos = this.pos.clone().add(handLocal);
        this.handTarget = this.handPos.clone();

        this.hilt = this.handPos.clone(); 
        const startDir = new THREE.Vector3(0.0, 1.22, 0.82).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle).normalize();
        this.tip = this.hilt.clone().addScaledVector(startDir, cfg.length); 

        this.hiltVel = new THREE.Vector3();
        this.tipVel = new THREE.Vector3();

        this.bladeLength = cfg.length;
        this.recovery = 0;
        this.hitCooldown = 0;
        this.swingTravel = 0;
        this.windupReady = false;
        this.prevTip = this.tip.clone();
    }

    solveArmIK(isRight, targetHand) {
        const shoulderPos = new THREE.Vector3(isRight ? 0.32 : -0.32, 1.55, 0.08);
        const targetLocal = targetHand.clone().sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.angle);

        const upperArmLen = 0.42;
        const lowerArmLen = 0.38;

        const toTarget = new THREE.Vector3().subVectors(targetLocal, shoulderPos);
        const rawDist = toTarget.length();
        const targetDist = Math.min(Math.max(rawDist, 0.001), upperArmLen + lowerArmLen - 0.01);
        const dir = toTarget.clone().normalize();

        const bendDir = new THREE.Vector3(isRight ? 0.85 : -0.85, -0.35, 0.35).normalize();
        let bendAxis = new THREE.Vector3().crossVectors(dir, bendDir).normalize();
        if (bendAxis.lengthSq() < 0.001) bendAxis.set(0, 1, 0);

        const cosAlpha = (upperArmLen * upperArmLen + targetDist * targetDist - lowerArmLen * lowerArmLen) / (2 * upperArmLen * targetDist);
        const alpha = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));

        const elbowDir = dir.clone().applyAxisAngle(bendAxis, alpha);
        const elbowPos = shoulderPos.clone().add(elbowDir.multiplyScalar(upperArmLen));

        const upperMesh = isRight ? this.upperArmR : this.upperArmL;
        const lowerMesh = isRight ? this.lowerArmR : this.lowerArmL;

        const upperCenter = new THREE.Vector3().addVectors(shoulderPos, elbowPos).multiplyScalar(0.5);
        upperMesh.position.copy(upperCenter);
        upperMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(elbowPos, shoulderPos).normalize());

        const lowerCenter = new THREE.Vector3().addVectors(elbowPos, targetLocal).multiplyScalar(0.5);
        lowerMesh.position.copy(lowerCenter);
        lowerMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(targetLocal, elbowPos).normalize());
    }

    solveLegIK(isLeft, targetFoot) {
        const hipPos = new THREE.Vector3(isLeft ? -0.15 : 0.15, 0.95, 0);
        const targetLocal = targetFoot.clone().sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), -this.angle);

        const upperLegLen = 0.48;
        const lowerLegLen = 0.44;

        const toTarget = new THREE.Vector3().subVectors(targetLocal, hipPos);
        const rawDist = toTarget.length();
        const targetDist = Math.min(Math.max(rawDist, 0.001), upperLegLen + lowerLegLen - 0.01);
        const dir = toTarget.clone().normalize();

        const bendDir = new THREE.Vector3(0, -0.25, 1).normalize();
        let bendAxis = new THREE.Vector3().crossVectors(dir, bendDir).normalize();
        if (bendAxis.lengthSq() < 0.001) bendAxis.set(1, 0, 0);

        const cosAlpha = (upperLegLen * upperLegLen + targetDist * targetDist - lowerLegLen * lowerLegLen) / (2 * upperLegLen * targetDist);
        const alpha = Math.acos(Math.max(-1, Math.min(1, cosAlpha)));

        const kneeDir = dir.clone().applyAxisAngle(bendAxis, alpha);
        const kneePos = hipPos.clone().add(kneeDir.multiplyScalar(upperLegLen));

        const upperMesh = isLeft ? this.upperLegL : this.upperLegR;
        const lowerMesh = isLeft ? this.lowerLegL : this.lowerLegR;

        const upperCenter = new THREE.Vector3().addVectors(hipPos, kneePos).multiplyScalar(0.5);
        upperMesh.position.copy(upperCenter);
        upperMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(kneePos, hipPos).normalize());

        const lowerCenter = new THREE.Vector3().addVectors(kneePos, targetLocal).multiplyScalar(0.5);
        lowerMesh.position.copy(lowerCenter);
        lowerMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3().subVectors(targetLocal, kneePos).normalize());
    }

    updateLegWalking(dt) {
        if (!this.lastPos) {
            this.lastPos = this.pos.clone();
            this.lastAngle = this.angle;
        }

        // Translate and rotate foot positions to track body movements
        const deltaPos = new THREE.Vector3().subVectors(this.pos, this.lastPos);
        this.leftFootPos.add(deltaPos);
        this.rightFootPos.add(deltaPos);

        if (this.angle !== this.lastAngle) {
            const deltaAngle = this.angle - this.lastAngle;
            this.leftFootPos.sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaAngle).add(this.pos);
            this.rightFootPos.sub(this.pos).applyAxisAngle(new THREE.Vector3(0, 1, 0), deltaAngle).add(this.pos);
        }

        this.lastPos.copy(this.pos);
        this.lastAngle = this.angle;

        const speed = new THREE.Vector3(this.vel.x, 0, this.vel.z).length();
        const forward = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);
        const right = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);

        const baseFootL = this.pos.clone().addScaledVector(right, -0.16);
        const baseFootR = this.pos.clone().addScaledVector(right, 0.16);

        if (speed > 0.1 && this.stunned <= 0) {
            this.stepProgress += dt * speed * 3.5;
            
            if (this.stepProgress >= 1.0) {
                this.stepProgress = 0;
                this.activeStepLeg = this.activeStepLeg === 'left' ? 'right' : 'left';
            }

            const swingHeight = 0.16 * Math.sin(this.stepProgress * Math.PI);
            const strideLength = 0.4;
            const movementDir = this.vel.clone().normalize();

            if (this.activeStepLeg === 'left') {
                this.leftFootPos.copy(baseFootL).addScaledVector(movementDir, (this.stepProgress - 0.5) * strideLength);
                this.leftFootPos.y = swingHeight;
                this.rightFootPos.copy(baseFootR).addScaledVector(movementDir, -(this.stepProgress - 0.5) * 0.5 * strideLength);
                this.rightFootPos.y = 0;
            } else {
                this.rightFootPos.copy(baseFootR).addScaledVector(movementDir, (this.stepProgress - 0.5) * strideLength);
                this.rightFootPos.y = swingHeight;
                this.leftFootPos.copy(baseFootL).addScaledVector(movementDir, -(this.stepProgress - 0.5) * 0.5 * strideLength);
                this.leftFootPos.y = 0;
            }

            const bob = Math.sin(this.stepProgress * Math.PI * 2) * 0.04;
            this.torso.position.y = 1.35 + bob;
            this.head.position.y = 1.85 + bob;
            
            const tilt = Math.cos(this.stepProgress * Math.PI) * 0.04;
            this.torso.rotation.z = tilt;
        } else {
            this.leftFootPos.lerp(baseFootL, dt * 8);
            this.rightFootPos.lerp(baseFootR, dt * 8);
            this.leftFootPos.y = 0;
            this.rightFootPos.y = 0;

            this.torso.position.y = THREE.MathUtils.lerp(this.torso.position.y, 1.35, dt * 8);
            this.head.position.y = THREE.MathUtils.lerp(this.head.position.y, 1.85, dt * 8);
            this.torso.rotation.z = THREE.MathUtils.lerp(this.torso.rotation.z, 0, dt * 8);
        }

        this.solveLegIK(true, this.leftFootPos);
        this.solveLegIK(false, this.rightFootPos);
    }

    setAITarget(target) { this.aiTarget = target; }

    applyDamage(amount, hitPoint, attacker) {
        if (!this.alive) return;
        if (this.isClientMock) return;

        this.health = Math.max(0, this.health - amount);
        this.stunned = amount > 25 ? 0.45 : 0.25;

        // Knockback
        const pushDir = new THREE.Vector3().subVectors(this.pos, hitPoint);
        pushDir.y = 0;
        pushDir.normalize();
        this.vel.addScaledVector(pushDir, amount * 0.15);

        // Visual effects locally on host
        spawnSparks(hitPoint, 0x880000, 15);
        addBloodDecal(hitPoint);
        
        if (this.isPlayer && !NetworkManager.isMultiplayer) {
            cameraShake = amount * 0.015;
        }

        // Damage text locally
        spawnText(this.pos.clone().add({x:0, y:2.1, z:0}), `-${Math.ceil(amount)} HP`, 0xff3333);

        // Sound locally on Host/Local
        AudioSynth.playHit(amount * 0.012);
        AudioSynth.playGrunt(1.0 + (Math.random() - 0.5) * 0.25);

        // Broadcast to clients in multiplayer
        if (NetworkManager.isMultiplayer && NetworkManager.isHost) {
            NetworkManager.broadcast({
                type: 'hit',
                pos: { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z },
                amount: amount,
                intensity: amount * 0.012,
                isPlayerHit: false // Client receives this and flags camera shake if it applies to them
            });
        }

        if (this.health <= 0) {
            this.alive = false;
            this.onDeath();
        }
    }

    onDeath() {
        this.group.rotation.x = Math.PI / 2;
        this.group.position.y = 0.15;
        this.weaponGroup.position.y = 0.1;
        this.weaponGroup.rotation.x = Math.PI / 2;
        
        if (!NetworkManager.isMultiplayer) {
            if (this.isPlayer) {
                score.ai++;
                showCombatBanner("PORÁŽKA");
            } else {
                score.player++;
                showCombatBanner("VÍTĚZSTVÍ");
            }
        } else if (NetworkManager.isHost) {
            // Count score
            // If they died in multiplayer, notify and respawn after 3 seconds
            let victimName = `Hráč (${this.id.substring(0, 3)})`;
            if (this.id === 'host') victimName = 'Player 1 (Host)';
            else {
                const lp = lobbyPlayers.find(l => l.id === this.id);
                if (lp) victimName = lp.name;
            }
            const msg = `${victimName} byl poražen!`;
            NetworkManager.broadcast({ type: 'notification', text: msg });
            showNotification(msg);

            setTimeout(() => {
                if (gameState === 'playing' && this.id) {
                    const spawnX = Math.random() * 8 - 4;
                    const spawnZ = Math.random() * 8 - 4;
                    this.respawn(new THREE.Vector3(spawnX, 0, spawnZ));
                    
                    const respawnMsg = `${victimName} se oživil!`;
                    NetworkManager.broadcast({ type: 'notification', text: respawnMsg });
                    showNotification(respawnMsg);
                }
            }, 3000);
        }
    }

    respawn(pos) {
        this.health = this.maxHealth;
        this.stamina = 100;
        this.alive = true;
        this.stunned = 0;
        this.pos.copy(pos);
        this.vel.set(0, 0, 0);
        this.setupWeaponPhysics();
        
        this.group.rotation.x = 0;
        this.group.position.y = 0;
        this.weaponGroup.position.y = 0;
        this.weaponGroup.rotation.x = 0;
    }

    destroy() {
        scene.remove(this.group);
        scene.remove(this.weaponGroup);
    }

    updateFromState(state) {
        if (!this.isClientMock) return;
        this.pos.set(state.pos.x, state.pos.y, state.pos.z);
        this.vel.set(state.vel.x, state.vel.y, state.vel.z);
        this.angle = state.angle;
        this.health = state.health;
        this.stamina = state.stamina;
        this.score = state.score;
        this.alive = state.alive;
        this.blocking = state.blocking;
        this.stunned = state.stunned;

        this.hilt.set(state.hilt.x, state.hilt.y, state.hilt.z);
        this.tip.set(state.tip.x, state.tip.y, state.tip.z);
        this.handPos.set(state.handPos.x, state.handPos.y, state.handPos.z);
        this.handOffset.set(state.handOffset.x, state.handOffset.y, state.handOffset.z);

        if (!this.alive && this.group.rotation.x !== Math.PI / 2) {
            this.group.rotation.x = Math.PI / 2;
            this.group.position.y = 0.15;
            this.weaponGroup.position.y = 0.1;
            this.weaponGroup.rotation.x = Math.PI / 2;
        } else if (this.alive && this.group.rotation.x !== 0) {
            this.group.rotation.x = 0;
            this.group.position.y = 0;
            this.weaponGroup.position.y = 0;
            this.weaponGroup.rotation.x = 0;
        }
    }

    updatePhysics(dt, opponent) {
        if (!this.alive || this.isClientMock) return;

        const cfg = WEAPON_CONFIGS[this.weaponType];

        // Damping stun
        if (this.stunned > 0) {
            this.stunned -= dt;
            this.vel.multiplyScalar(0.9);
        }

        // Movements (WASD)
        if (this.stunned <= 0) {
            const moveForce = 28.0;
            let fx = 0, fz = 0;

            const forwardVec = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);
            const rightVec = new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);

            if (this.keys.w) { fx += forwardVec.x; fz += forwardVec.z; }
            if (this.keys.s) { fx -= forwardVec.x; fz -= forwardVec.z; }
            if (this.keys.a) { fx -= rightVec.x; fz -= rightVec.z; }
            if (this.keys.d) { fx += rightVec.x; fz += rightVec.z; }

            if (fx !== 0 || fz !== 0) {
                const len = Math.sqrt(fx*fx + fz*fz);
                this.vel.x += (fx / len) * moveForce * dt;
                this.vel.z += (fz / len) * moveForce * dt;
            }
        }

        this.vel.x *= 0.88;
        this.vel.z *= 0.88;

        this.pos.x += this.vel.x * dt;
        this.pos.z += this.vel.z * dt;

        // Keep inside arena
        const distFromCenter = Math.sqrt(this.pos.x * this.pos.x + this.pos.z * this.pos.z);
        if (distFromCenter > 8.4) {
            const normX = this.pos.x / distFromCenter;
            const normZ = this.pos.z / distFromCenter;
            this.pos.set(normX * 8.4, this.pos.y, normZ * 8.4);
            this.vel.set(0, 0, 0);
        }

        // Rotation lock to target opponent
        if (opponent && opponent.alive) {
            const dx = opponent.pos.x - this.pos.x;
            const dz = opponent.pos.z - this.pos.z;
            this.angle = Math.atan2(dx, dz);
        }

        // Muscle force pull
        const handLocal = new THREE.Vector3();
        if (!this.isAI) {
            this.blocking = false;
            
            if (this.isPlayer) {
                // Apply mouse movements for the local player
                const sens = 0.0022;
                this.handOffset.x += mouseDeltaX * sens;
                this.handOffset.y -= mouseDeltaY * sens;
                
                // Limit arm reach (anatomical limit)
                const armLimit = 1.25;
                const shoulderLoc = new THREE.Vector3(0.28, 1.52, 0.05);
                const reachDist = this.handOffset.distanceTo(shoulderLoc);
                if (reachDist > armLimit) {
                    const dir = new THREE.Vector3().subVectors(this.handOffset, shoulderLoc).normalize();
                    this.handOffset.copy(shoulderLoc).addScaledVector(dir, armLimit);
                }
            }

            const elasticForce = 3.5;
            const defaultHandLoc = new THREE.Vector3(0.28, 1.15, 0.50);
            this.handOffset.lerp(defaultHandLoc, dt * elasticForce);

            handLocal.copy(this.handOffset);
            handLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);
            this.handPos.copy(this.pos).add(handLocal);
        } else {
            // AI: Autonomní chování
            this.updateAI(dt, opponent);
            handLocal.copy(this.handOffset);
            handLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle);
            this.handPos.copy(this.pos).add(handLocal);
        }

        // Verlet chain sword integration
        const hiltSpringForce = 350.0;
        const hiltDamping = 0.88;
        const toHand = new THREE.Vector3().subVectors(this.handPos, this.hilt);
        
        this.hiltVel.addScaledVector(toHand, hiltSpringForce * dt);
        this.hiltVel.multiplyScalar(hiltDamping);
        this.hilt.addScaledVector(this.hiltVel, dt);

        // Aligning sword force
        const attackDir = new THREE.Vector3(0, 1.22, 0.82);
        attackDir.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.angle).normalize();

        const tipSpringForce = cfg.alignmentForce;
        const tipDamping = 1.0 - cfg.drag;
        
        const gForce = -4.5;
        this.tipVel.y += gForce * dt;

        const targetTipPos = this.hilt.clone().addScaledVector(attackDir, this.bladeLength);
        const toTargetTip = new THREE.Vector3().subVectors(targetTipPos, this.tip);

        this.tipVel.addScaledVector(toTargetTip, tipSpringForce * dt);
        this.tipVel.multiplyScalar(tipDamping);
        this.tip.addScaledVector(this.tipVel, dt);

        // Length constraint correction
        const currentBladeVec = new THREE.Vector3().subVectors(this.tip, this.hilt);
        const currentLen = currentBladeVec.length();
        if (currentLen > 0.001) {
            const delta = currentLen - this.bladeLength;
            const correction = currentBladeVec.normalize().multiplyScalar(delta * 0.5);
            this.hilt.add(correction);
            this.tip.sub(correction);
        }

        // Trigger local swing sounds
        const swordSpeed = this.tipVel.length();
        if (swordSpeed > 5.2) {
            if (!this.lastSwingSoundTime) this.lastSwingSoundTime = 0;
            const now = performance.now();
            if (now - this.lastSwingSoundTime > 350) {
                if (this.isPlayer && !NetworkManager.isMultiplayer) {
                    AudioSynth.playSwing(swordSpeed);
                }
                this.lastSwingSoundTime = now;
            }
        }
    }

    updateVisuals(dt) {
        this.group.position.copy(this.pos);
        this.group.rotation.y = this.angle;

        this.solveArmIK(true, this.hilt);

        // Grip left hand higher up handle
        const weaponAxisForGrip = new THREE.Vector3().subVectors(this.tip, this.hilt).normalize();
        const leftGrip = this.hilt.clone().addScaledVector(weaponAxisForGrip, 0.22);
        this.solveArmIK(false, leftGrip);

        this.weaponGroup.position.copy(this.hilt);
        this.weaponGroup.quaternion.setFromUnitVectors(
            new THREE.Vector3(0, 1, 0), 
            new THREE.Vector3().subVectors(this.tip, this.hilt).normalize()
        );

        // Animate legs walking
        this.updateLegWalking(dt);
    }

    updateAI(dt, opponent) {
        if (!opponent || !opponent.alive) return;

        if (!this.aiTimer) this.aiTimer = 0;
        if (!this.handOffset) this.handOffset = new THREE.Vector3(0.28, 1.18, 0.48);
        if (!this.aiState) this.aiState = 'spacing'; 

        this.aiTimer -= dt;
        const dist = this.pos.distanceTo(opponent.pos);

        if (this.aiTimer <= 0) {
            this.aiTimer = 0.4 + Math.random() * 0.4;
            const roll = Math.random();

            if (dist > 2.5) {
                this.aiState = 'closing';
            } else if (dist < 1.4) {
                this.aiState = roll < 0.4 ? 'attacking' : 'retreating';
            } else {
                if (roll < 0.45) this.aiState = 'attacking';
                else this.aiState = 'spacing';
            }
        }

        this.keys.w = false;
        this.keys.s = false;
        this.keys.a = false;
        this.keys.d = false;

        const strafeVal = Math.sin(Date.now() * 0.001) > 0;
        if (this.aiState === 'closing') {
            this.keys.w = true;
        } else if (this.aiState === 'retreating') {
            this.keys.s = true;
        } else if (this.aiState === 'spacing') {
            if (strafeVal) this.keys.a = true;
            else this.keys.d = true;
        }

        this.blocking = false;

        if (this.aiState === 'attacking') {
            const swingSpeed = 14.0;
            if (!this.swingPhase) this.swingPhase = 0;
            this.swingPhase += dt * swingSpeed;

            this.handOffset.x = 0.45 + Math.sin(this.swingPhase) * 0.95;
            this.handOffset.y = 1.0 + Math.cos(this.swingPhase * 0.5) * 0.4;
            this.handOffset.z = 0.4 + Math.sin(this.swingPhase * 0.8) * 0.3;

            if (this.swingPhase > Math.PI * 1.5) {
                this.swingPhase = 0;
                this.aiState = 'spacing';
            }
        } else {
            this.handOffset.lerp(new THREE.Vector3(0.28, 1.18, 0.48), dt * 4);
        }
    }
}

// ==================== PHYSICS & CLASH COLLISION DETECTIONS ====================
function checkCombatCollisions() {
    for (const [idA, f1] of fighters.entries()) {
        if (f1.isClientMock || !f1.alive) continue;
        
        for (const [idB, f2] of fighters.entries()) {
            if (f1 === f2 || !f2.alive) continue;
            
            // Check sword vs body (Host checks)
            checkSwordToBody(f1, f2);
            
            // Check sword vs sword clashing (Host checks, only once per pair)
            if (idA < idB) {
                checkSwordToSword(f1, f2);
            }
        }
    }
}

function checkSwordToBody(attacker, victim) {
    const p1Point = attacker.hilt;
    const p2Point = attacker.tip;
    const cPos = victim.pos.clone();
    cPos.y = 1.35; // torso height midpoint

    const lineVec = new THREE.Vector3().subVectors(p2Point, p1Point);
    const lineLenSq = lineVec.lengthSq();
    
    let t = 0;
    if (lineLenSq > 0.0001) {
        t = new THREE.Vector3().subVectors(cPos, p1Point).dot(lineVec) / lineLenSq;
        t = Math.max(0, Math.min(1, t));
    }

    const closestPoint = p1Point.clone().addScaledVector(lineVec, t);
    const dist = closestPoint.distanceTo(cPos);

    if (dist < victim.radius) {
        const contactVel = new THREE.Vector3().lerpVectors(attacker.hiltVel, attacker.tipVel, t);
        const impactSpeed = contactVel.length();

        if (impactSpeed > 3.0) {
            const cfg = WEAPON_CONFIGS[attacker.weaponType];
            const speedRatio = Math.min(impactSpeed / 12.0, 1.8);
            let dmg = cfg.baseDamage * speedRatio;

            // Footwork bonus
            const attackMoveDir = attacker.vel.clone().normalize();
            const toVictim = new THREE.Vector3().subVectors(victim.pos, attacker.pos).normalize();
            const footwork = attackMoveDir.dot(toVictim);
            if (footwork > 0.4) {
                dmg *= 1.35;
                spawnText(attacker.pos.clone().add({x: 0, y: 1.8, z: 0}), "KROK VPŘED (+35%)", 0x44ccff);
            }

            victim.applyDamage(dmg, closestPoint, attacker);

            // Reflect weapon tip bounce
            const bounce = contactVel.clone().normalize().multiplyScalar(-3.0);
            attacker.hiltVel.add(bounce);
            attacker.tipVel.add(bounce);

            triggerSlowMo();
        }
    }
}

function checkSwordToSword(f1, f2) {
    const s1_p1 = f1.hilt;
    const s1_p2 = f1.tip;
    const s2_p1 = f2.hilt;
    const s2_p2 = f2.tip;

    const p13 = new THREE.Vector3().subVectors(s1_p1, s2_p1);
    const d1343 = p13.dot(new THREE.Vector3().subVectors(s2_p2, s2_p1));
    const d4321 = new THREE.Vector3().subVectors(s2_p2, s2_p1).dot(new THREE.Vector3().subVectors(s1_p2, s1_p1));
    const d1321 = p13.dot(new THREE.Vector3().subVectors(s1_p2, s1_p1));
    const d4343 = new THREE.Vector3().subVectors(s2_p2, s2_p1).dot(new THREE.Vector3().subVectors(s2_p2, s2_p1));
    const d2121 = new THREE.Vector3().subVectors(s1_p2, s1_p1).dot(new THREE.Vector3().subVectors(s1_p2, s1_p1));

    const denom = d2121 * d4343 - d4321 * d4321;
    if (Math.abs(denom) < 0.0001) return; 

    const numer = d1343 * d4321 - d1321 * d4343;
    const mua = Math.max(0, Math.min(1, numer / denom));
    const mub = Math.max(0, Math.min(1, (d1343 + mua * d4321) / d4343));

    const pA = s1_p1.clone().addScaledVector(new THREE.Vector3().subVectors(s1_p2, s1_p1), mua);
    const pB = s2_p1.clone().addScaledVector(new THREE.Vector3().subVectors(s2_p2, s2_p1), mub);

    const dist = pA.distanceTo(pB);
    const thickness = 0.09;

    if (dist < thickness) {
        const speed1 = f1.tipVel.length();
        const speed2 = f2.tipVel.length();

        if (speed1 > 1.5 || speed2 > 1.5) {
            const clashPoint = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
            const repelDir = new THREE.Vector3().subVectors(pA, pB).normalize();
            const repelForce = 6.5 + (speed1 + speed2) * 0.35;

            f1.tipVel.addScaledVector(repelDir, repelForce * (1.0 / WEAPON_CONFIGS[f1.weaponType].mass));
            f2.tipVel.addScaledVector(repelDir, -repelForce * (1.0 / WEAPON_CONFIGS[f2.weaponType].mass));

            f1.hiltVel.addScaledVector(repelDir, repelForce * 0.2);
            f2.hiltVel.addScaledVector(repelDir, -repelForce * 0.2);

            // Play locally on Host/Local
            AudioSynth.playClash(0.7);
            spawnSparks(clashPoint, 0xffd700, 8);

            // Broadcast sound/effect in multiplayer
            if (NetworkManager.isMultiplayer && NetworkManager.isHost) {
                NetworkManager.broadcast({
                    type: 'clash',
                    pos: { x: clashPoint.x, y: clashPoint.y, z: clashPoint.z },
                    intensity: 0.7
                });
            }
        }
    }
}

// ==================== VISUAL EFFECTS & SPARK PARTICLES ====================
function spawnSparks(position, colorHex, count = 10) {
    const geo = new THREE.BoxGeometry(0.03, 0.03, 0.03);
    const mat = new THREE.MeshBasicMaterial({ color: colorHex });

    for (let i = 0; i < count; i++) {
        const mesh = new THREE.Mesh(geo, mat);
        mesh.position.copy(position);

        const vel = new THREE.Vector3(
            (Math.random() - 0.5) * 6,
            Math.random() * 5 + 1.5,
            (Math.random() - 0.5) * 6
        );

        scene.add(mesh);
        particles.push({
            mesh,
            vel,
            life: 0.6 + Math.random() * 0.4
        });
    }
}

function addBloodDecal(position) {
    const radius = 0.2 + Math.random() * 0.35;
    const geo = new THREE.CylinderGeometry(radius, radius, 0.01, 8);
    const mat = new THREE.MeshStandardMaterial({ 
        color: 0x5a0000, 
        roughness: 0.9,
        metalness: 0.0 
    });
    const decal = new THREE.Mesh(geo, mat);
    
    decal.position.set(
        position.x + (Math.random() - 0.5) * 0.3,
        0.015,
        position.z + (Math.random() - 0.5) * 0.3
    );
    decal.rotation.y = Math.random() * Math.PI;
    scene.add(decal);
    bloodDecals.push(decal);

    if (bloodDecals.length > 60) {
        const old = bloodDecals.shift();
        scene.remove(old);
    }
}

let activeTexts = [];
function spawnText(position, message, colorHex) {
    const div = document.createElement('div');
    div.style.position = 'absolute';
    div.style.color = `#${colorHex.toString(16)}`;
    div.style.fontFamily = 'Cinzel, serif';
    div.style.fontWeight = '900';
    div.style.fontSize = '18px';
    div.style.textShadow = '2px 2px 4px #000';
    div.style.pointerEvents = 'none';
    div.textContent = message;
    document.body.appendChild(div);

    activeTexts.push({
        element: div,
        pos: position.clone(),
        life: 1.0,
        velY: 1.5
    });
}

function updateFloatingTexts(dt) {
    const tempV = new THREE.Vector3();
    activeTexts.forEach((t, index) => {
        t.life -= dt;
        t.pos.y += t.velY * dt;

        tempV.copy(t.pos).project(camera);

        if (t.life <= 0 || tempV.z > 1) {
            document.body.removeChild(t.element);
            activeTexts.splice(index, 1);
        } else {
            const x = (tempV.x * .5 + .5) * window.innerWidth;
            const y = (tempV.y * -.5 + .5) * window.innerHeight;
            t.element.style.left = `${x}px`;
            t.element.style.top = `${y}px`;
            t.element.style.opacity = t.life;
        }
    });
}

// ==================== CAMERA UPDATE ====================
function updateCamera(dt) {
    if (!localPlayer) return;

    // Camera targets the closest alive opponent
    let target = null;
    let minDist = Infinity;
    fighters.forEach((f, id) => {
        if (id !== localPlayer.id && f.alive) {
            const d = localPlayer.pos.distanceTo(f.pos);
            if (d < minDist) {
                minDist = d;
                target = f;
            }
        }
    });

    if (target) {
        const lookDir = new THREE.Vector3().subVectors(target.pos, localPlayer.pos).normalize();
        const camTarget = localPlayer.pos.clone()
            .addScaledVector(lookDir, -5.1)
            .add({ x: 0, y: 4.05, z: 0 });

        camera.position.lerp(camTarget, dt * 6.5);

        // Shake camera
        if (cameraShake > 0.001) {
            camera.position.x += (Math.random() - 0.5) * cameraShake;
            camera.position.y += (Math.random() - 0.5) * cameraShake;
            camera.position.z += (Math.random() - 0.5) * cameraShake;
            cameraShake *= 0.88;
        }

        const combatFocus = new THREE.Vector3().addVectors(localPlayer.pos, target.pos).multiplyScalar(0.5);
        combatFocus.y += 0.85;
        camera.lookAt(combatFocus);
        
        // Update target HUD name card
        const nameCard = document.getElementById('target-name');
        if (nameCard) {
            if (!NetworkManager.isMultiplayer) {
                nameCard.textContent = 'ŠAMPION ARÉNY';
            } else {
                const lp = lobbyPlayers.find(l => l.id === target.id);
                nameCard.textContent = lp ? lp.name.toUpperCase() : `OPONENT (${target.id.substring(0, 3)})`;
            }
        }
        
        // Update opponent's health bar
        document.getElementById('p2-health').style.width = `${Math.max(0, target.health)}%`;
        document.getElementById('p2-health-text').textContent = `${Math.ceil(target.health)} / 100`;
        document.getElementById('p2-stamina').style.width = `${Math.max(0, target.stamina)}%`;
    } else {
        // Fallback camera
        const camTarget = localPlayer.pos.clone().add({ x: 0, y: 4.05, z: -5.1 });
        camera.position.lerp(camTarget, dt * 6.5);
        camera.lookAt(localPlayer.pos.clone().add({ x: 0, y: 0.85, z: 0 }));

        const nameCard = document.getElementById('target-name');
        if (nameCard) nameCard.textContent = 'ČEKÁNÍ NA CÍL';
        document.getElementById('p2-health').style.width = '0%';
        document.getElementById('p2-health-text').textContent = '0 / 100';
        document.getElementById('p2-stamina').style.width = '0%';
    }
}

function triggerSlowMo() {
    if (NetworkManager.isMultiplayer) return; // No slow-mo in multiplayer matches
    timeScale = 0.18;
    setTimeout(() => {
        timeScale = 1.0;
    }, 140);
}

function showCombatBanner(text) {
    const banner = document.getElementById('combat-banner');
    const bannerText = document.getElementById('combat-banner-text');

    bannerText.textContent = text;
    if (text === "VÍTĚZSTVÍ") {
        bannerText.className = "text-6xl font-black tracking-widest text-emerald-500 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]";
    } else {
        bannerText.className = "text-6xl font-black tracking-widest text-red-600 drop-shadow-[0_4px_12px_rgba(0,0,0,0.9)]";
    }

    banner.classList.remove('hidden');
    setTimeout(() => {
        banner.classList.remove('opacity-0', 'scale-95');
        banner.classList.add('opacity-100', 'scale-100');
    }, 50);
}

function hideCombatBanner() {
    const banner = document.getElementById('combat-banner');
    if (!banner.classList.contains('hidden')) {
        banner.classList.add('opacity-0', 'scale-95');
        banner.classList.remove('opacity-100', 'scale-100');
        setTimeout(() => {
            banner.classList.add('hidden');
        }, 300);
    }
}

// ==================== ENGINE INITIALIZATION ====================
function initEngine() {
    const container = document.getElementById('canvas-container');
    
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x06060c);
    scene.fog = new THREE.FogExp2(0x06060c, 0.05);

    camera = new THREE.PerspectiveCamera(64, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 5.2, 7.2);

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    container.appendChild(renderer.domElement);

    const mainLight = new THREE.DirectionalLight(0xffeedd, 1.8);
    mainLight.position.set(5, 15, 3);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.width = 1024;
    mainLight.shadow.mapSize.height = 1024;
    mainLight.shadow.camera.near = 0.5;
    mainLight.shadow.camera.far = 40;
    mainLight.shadow.camera.left = -12;
    mainLight.shadow.camera.right = 12;
    mainLight.shadow.camera.top = 12;
    mainLight.shadow.camera.bottom = -12;
    mainLight.shadow.bias = -0.0005;
    scene.add(mainLight);

    const fillLight = new THREE.AmbientLight(0x22263a, 0.65);
    scene.add(fillLight);

    buildArena();
}

function buildArena() {
    const arenaRadius = 9;

    const floorGeo = new THREE.CylinderGeometry(arenaRadius, arenaRadius, 0.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({ 
        color: 0x1f1f28, 
        roughness: 0.85, 
        metalness: 0.1 
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = -0.25;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const columnGeo = new THREE.CylinderGeometry(0.35, 0.4, 4, 8);
    const columnMat = new THREE.MeshStandardMaterial({ color: 0x181822, roughness: 0.9 });

    columns = [];
    for (let i = 0; i < 16; i++) {
        const angle = (i / 16) * Math.PI * 2;
        const x = Math.cos(angle) * arenaRadius;
        const z = Math.sin(angle) * arenaRadius;

        const column = new THREE.Mesh(columnGeo, columnMat.clone());
        column.position.set(x, 1.8, z);
        column.castShadow = true;
        column.receiveShadow = true;
        scene.add(column);
        columns.push(column);

        if (i % 2 === 0) {
            addTorch(x, 2.5, z, angle + Math.PI);
        }
    }
}

function addTorch(x, y, z, angle) {
    const torchGroup = new THREE.Group();
    torchGroup.position.set(x, y, z);

    const holderGeo = new THREE.BoxGeometry(0.08, 0.4, 0.08);
    const holderMat = new THREE.MeshStandardMaterial({ color: 0x2d1a10, roughness: 0.7 });
    const holder = new THREE.Mesh(holderGeo, holderMat);
    holder.position.set(0, 0, 0);
    torchGroup.add(holder);

    const torchLight = new THREE.PointLight(0xff5500, 2.5, 12);
    torchLight.position.set(0, 0.25, 0);
    torchLight.castShadow = true;
    torchLight.shadow.bias = -0.002;
    torchGroup.add(torchLight);

    scene.add(torchGroup);

    torchGroup.userData = {
        light: torchLight,
        baseIntensity: 2.5,
        seed: Math.random() * 100
    };
    torches.push(torchGroup);
}

// ==================== GAME SPAWNING HELPERS ====================
function spawnFighter(id, pos, color, accentColor, isPlayer, weaponType, isClientMock = false) {
    const f = new Fighter({
        id,
        isPlayer,
        color,
        accentColor,
        position: pos,
        weaponType,
        isClientMock
    });
    scene.add(f.group);
    fighters.set(id, f);
    return f;
}

function cleanupGame() {
    fighters.forEach(f => f.destroy());
    fighters.clear();
    localPlayer = null;
    
    bloodDecals.forEach(b => scene.remove(b));
    bloodDecals = [];
    
    particles.forEach(p => scene.remove(p.mesh));
    particles = [];
}

function startLocalGame(resetScore = true) {
    cleanupGame();
    hideCombatBanner();
    
    NetworkManager.isMultiplayer = false;
    NetworkManager.isHost = false;

    // Spawn Player 1
    const p1 = spawnFighter('local', { x: -2.5, y: 0, z: 0 }, 0x4488cc, 0x224488, true, activeWeapon, false);
    // Spawn Bot
    const p2 = spawnFighter('ai', { x: 2.5, y: 0, z: 0 }, 0xcc4444, 0x882222, false, 'sword', false);
    p2.setAITarget(p1);

    localPlayer = p1;
    if (resetScore) {
        score.player = 0;
        score.ai = 0;
    }
    
    gameState = 'playing';
    updateUIScreens();
    showNotification('SOUBOJ ZAČAL!');
    AudioSynth.playClash(0.8);
}

function startMultiplayerGame() {
    cleanupGame();
    hideCombatBanner();
    gameRunning = true;
    
    if (NetworkManager.isHost) {
        lobbyPlayers.forEach((lp, idx) => {
            const angle = (idx / lobbyPlayers.length) * Math.PI * 2;
            const radius = 4.5;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            
            const isHostPlayer = (lp.id === 'host');
            const f = spawnFighter(
                lp.id, 
                { x, y: 0, z }, 
                lp.color, 
                new THREE.Color(lp.color).multiplyScalar(0.6).getHex(), 
                isHostPlayer, 
                lp.weaponType, 
                false // physics simulated on host
            );
            if (isHostPlayer) {
                localPlayer = f;
            }
        });
    } else {
        // Clients spawn mocks
        lobbyPlayers.forEach((lp, idx) => {
            const angle = (idx / lobbyPlayers.length) * Math.PI * 2;
            const radius = 4.5;
            const x = Math.cos(angle) * radius;
            const z = Math.sin(angle) * radius;
            
            const isSelf = (lp.id === NetworkManager.myClientId);
            const f = spawnFighter(
                lp.id, 
                { x, y: 0, z }, 
                lp.color, 
                new THREE.Color(lp.color).multiplyScalar(0.6).getHex(), 
                isSelf, 
                lp.weaponType, 
                true // mock simulated on client
            );
            if (isSelf) {
                localPlayer = f;
            }
        });
    }

    gameState = 'playing';
    updateUIScreens();
    showNotification('MULTIPLAYER SOUBOJ ZAČAL!');
    AudioSynth.playClash(0.8);
}

// ==================== HUD UPDATE ====================
function updateHUD() {
    if (gameState !== 'playing' || !localPlayer) return;

    // Self HUD
    document.getElementById('p1-health').style.width = `${Math.max(0, localPlayer.health)}%`;
    document.getElementById('p1-health-text').textContent = `${Math.ceil(localPlayer.health)} / 100`;
    document.getElementById('p1-stamina').style.width = `${Math.max(0, localPlayer.stamina)}%`;

    // Speedometer
    const swordSpeed = localPlayer.tipVel ? localPlayer.tipVel.length() : 0;
    const speedInd = document.getElementById('speed-indicator');
    if (speedInd) {
        speedInd.textContent = `${swordSpeed.toFixed(1)} m/s`;
        if (swordSpeed > 8.0) {
            speedInd.className = "text-lg font-bold text-red-500 tracking-wide";
        } else if (swordSpeed > 4.5) {
            speedInd.className = "text-lg font-bold text-yellow-500 tracking-wide";
        } else {
            speedInd.className = "text-lg font-bold text-zinc-400 tracking-wide";
        }
    }

    const netInd = document.getElementById('hud-network-indicator');
    const localScoreBox = document.getElementById('local-score-box');
    const scoreboardBox = document.getElementById('hud-scoreboard-box');

    if (!NetworkManager.isMultiplayer) {
        if (netInd) netInd.textContent = 'LOKÁLNÍ HRA';
        if (localScoreBox) {
            localScoreBox.classList.remove('hidden');
            localScoreBox.textContent = `${score.player} - ${score.ai}`;
        }
        if (scoreboardBox) scoreboardBox.classList.add('hidden');
    } else {
        if (netInd) {
            const openChannels = Object.values(NetworkManager.dataChannels).filter(d => d.readyState === 'open').length;
            const statusStr = openChannels > 0 ? 'PŘIPOJENO' : 'SPOJOVÁNÍ...';
            netInd.textContent = NetworkManager.isHost 
                ? `HOSTITEL: ${NetworkManager.roomCode} (${statusStr})` 
                : `KLIENT: ${NetworkManager.roomCode} (${statusStr})`;
        }
        if (localScoreBox) localScoreBox.classList.add('hidden');
        
        // Render Multiplayer Scoreboard
        if (scoreboardBox) {
            scoreboardBox.classList.remove('hidden');
            const scoreList = document.getElementById('hud-scoreboard-list');
            if (scoreList) {
                scoreList.innerHTML = '';
                // Sort players map
                const sorted = Array.from(fighters.entries()).sort((a, b) => b[1].score - a[1].score);
                sorted.forEach(([id, f]) => {
                    const row = document.createElement('div');
                    row.className = 'scoreboard-row';
                    
                    const nameTag = document.createElement('div');
                    nameTag.className = 'flex items-center';
                    if (!f.alive) nameTag.classList.add('score-dead');
                    
                    const cBox = document.createElement('div');
                    cBox.className = 'score-color-box';
                    cBox.style.backgroundColor = '#' + new THREE.Color(f.color).getHexString();
                    cBox.style.boxShadow = `0 0 4px #${new THREE.Color(f.color).getHexString()}`;
                    
                    const span = document.createElement('span');
                    const lp = lobbyPlayers.find(l => l.id === id);
                    let displayName = lp ? lp.name : `Hráč (${id.substring(0, 3)})`;
                    if (id === NetworkManager.myClientId) displayName += ' (Vy)';
                    span.textContent = displayName;
                    
                    nameTag.appendChild(cBox);
                    nameTag.appendChild(span);
                    
                    const val = document.createElement('div');
                    val.className = 'score-value font-bold text-yellow-500';
                    val.textContent = f.score;
                    
                    row.appendChild(nameTag);
                    row.appendChild(val);
                    scoreList.appendChild(row);
                });
            }
        }
    }
}

// ==================== MOUSE & KEYBOARD EVENT HANDLERS ====================
function handleMouseMove(e) {
    if (document.pointerLockElement === renderer.domElement && gameRunning) {
        mouseDeltaX = e.movementX;
        mouseDeltaY = e.movementY;
    }
}

function handleMouseDown(e) {
    if (e.button === 2) isRightMouseDown = true;
}

function handleMouseUp(e) {
    if (e.button === 2) isRightMouseDown = false;
}

function handleKeyDown(e) {
    const key = e.key.toLowerCase();
    
    if (localPlayer && localPlayer.alive) {
        if (key === 'w') { keyState['w'] = true; localPlayer.keys.w = true; }
        if (key === 's') { keyState['s'] = true; localPlayer.keys.s = true; }
        if (key === 'a') { keyState['a'] = true; localPlayer.keys.a = true; }
        if (key === 'd') { keyState['d'] = true; localPlayer.keys.d = true; }
    }

    if (key === 'r' && gameRunning && !NetworkManager.isMultiplayer) {
        resetRound();
    }
    
    if (e.key === 'Escape' && gameRunning) {
        if (NetworkManager.isMultiplayer) {
            NetworkManager.disconnect();
        } else {
            returnToLobby();
        }
    }
}

function handleKeyUp(e) {
    const key = e.key.toLowerCase();
    if (key === 'w') { keyState['w'] = false; if (localPlayer) localPlayer.keys.w = false; }
    if (key === 's') { keyState['s'] = false; if (localPlayer) localPlayer.keys.s = false; }
    if (key === 'a') { keyState['a'] = false; if (localPlayer) localPlayer.keys.a = false; }
    if (key === 'd') { keyState['d'] = false; if (localPlayer) localPlayer.keys.d = false; }
}

function onWindowResize() {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
}

function returnToLobby() {
    gameRunning = false;
    document.exitPointerLock();
    cleanupGame();
    gameState = 'menu';
    updateUIScreens();
    hideCombatBanner();
}

function resetRound() {
    hideCombatBanner();
    cleanupGame();
    startLocalGame(false);
}

// ==================== MULTIPLAYER INPUT SAMPLER ====================
function getLocalInput() {
    return {
        keys: {
            w: !!keyState['w'],
            a: !!keyState['a'],
            s: !!keyState['s'],
            d: !!keyState['d']
        },
        mouseDeltaX: mouseDeltaX,
        mouseDeltaY: mouseDeltaY,
        isRightMouseDown: isRightMouseDown
    };
}

// ==================== SCREEN HUD UI LISTENERS ====================
const weaponBtns = ['sword', 'axe', 'hammer'];
weaponBtns.forEach(type => {
    document.getElementById(`btn-${type}`).addEventListener('click', () => {
        activeWeapon = type;
        weaponBtns.forEach(b => {
            const el = document.getElementById(`btn-${b}`);
            if (b === type) {
                el.classList.add('border-red-700', 'bg-red-950/30');
                el.classList.remove('border-zinc-800', 'bg-zinc-900/50');
            } else {
                el.classList.remove('border-red-700', 'bg-red-950/30');
                el.classList.add('border-zinc-800', 'bg-zinc-900/50');
            }
        });
    });
});

document.getElementById('btn-start-local').addEventListener('click', () => {
    renderer.domElement.requestPointerLock();
    gameRunning = true;
    startLocalGame();
});

document.getElementById('btn-create-arena').addEventListener('click', () => {
    NetworkManager.createRoom();
});

document.getElementById('btn-join-arena').addEventListener('click', () => {
    const code = document.getElementById('room-code-input').value.toUpperCase();
    NetworkManager.joinRoom(code);
});

document.getElementById('btn-copy-code').addEventListener('click', () => {
    const codeText = document.getElementById('display-room-code').textContent;
    navigator.clipboard.writeText(codeText);
    showNotification('Kód zkopírován!');
});

document.getElementById('btn-disconnect-lobby').addEventListener('click', () => {
    NetworkManager.disconnect();
});

document.getElementById('btn-start-multiplayer').addEventListener('click', () => {
    renderer.domElement.requestPointerLock();
    NetworkManager.startGame();
});

document.getElementById('menu-btn').addEventListener('click', () => {
    if (NetworkManager.isMultiplayer) {
        NetworkManager.disconnect();
    } else {
        returnToLobby();
    }
});

let gameRunning = false;

// ==================== MAIN RENDERING GAME LOOP ====================
let lastBroadcast = 0;

function animate(timestamp) {
    requestAnimationFrame(animate);

    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 1000;
    dt = Math.min(dt, 0.1);
    lastTime = timestamp;

    const modifiedDt = dt * timeScale;

    if (gameRunning && gameState === 'playing') {
        // Torches light flicker
        torches.forEach(t => {
            const flicker = Math.sin(timestamp * 0.012 + t.userData.seed) * Math.cos(timestamp * 0.007 + t.userData.seed);
            t.userData.light.intensity = t.userData.baseIntensity + flicker * 0.95;
        });

        // 1. Physics update
        if (NetworkManager.isMultiplayer) {
            if (NetworkManager.isHost) {
                // Host updates all physics simulated fighters
                fighters.forEach(f => {
                    // Host sets its own opponent or closest opponent
                    let opp = null;
                    let minDist = Infinity;
                    fighters.forEach((other, id) => {
                        if (id !== f.id && other.alive) {
                            const d = f.pos.distanceTo(other.pos);
                            if (d < minDist) {
                                minDist = d;
                                opp = other;
                            }
                        }
                    });
                    
                    f.updatePhysics(modifiedDt, opp);
                });
                
                checkCombatCollisions();

                // Damping stamina
                fighters.forEach(f => {
                    f.stamina = Math.min(100, f.stamina + modifiedDt * 16.0);
                });

                // Host State broadcast (20x per sec)
                if (performance.now() - lastBroadcast > 50) {
                    const states = [];
                    fighters.forEach((f, id) => {
                        states.push({
                            id: id,
                            pos: { x: f.pos.x, y: f.pos.y, z: f.pos.z },
                            vel: { x: f.vel.x, y: f.vel.y, z: f.vel.z },
                            angle: f.angle,
                            health: f.health,
                            stamina: f.stamina,
                            score: f.score,
                            alive: f.alive,
                            weaponType: f.weaponType,
                            hilt: { x: f.hilt.x, y: f.hilt.y, z: f.hilt.z },
                            tip: { x: f.tip.x, y: f.tip.y, z: f.tip.z },
                            hiltVel: { x: f.hiltVel.x, y: f.hiltVel.y, z: f.hiltVel.z },
                            tipVel: { x: f.tipVel.x, y: f.tipVel.y, z: f.tipVel.z },
                            handPos: { x: f.handPos.x, y: f.handPos.y, z: f.handPos.z },
                            handOffset: { x: f.handOffset.x, y: f.handOffset.y, z: f.handOffset.z },
                            blocking: f.blocking,
                            stunned: f.stunned
                        });
                    });
                    
                    NetworkManager.broadcast({ type: 'state', players: states });
                    lastBroadcast = performance.now();
                }
            } else {
                // Client sends input each frame
                NetworkManager.sendInput(getLocalInput());
            }
        } else {
            // Local mode updates physics for P1 and AI P2
            const p1 = fighters.get('local');
            const p2 = fighters.get('ai');
            if (p1 && p2) {
                p1.updatePhysics(modifiedDt, p2);
                p2.updatePhysics(modifiedDt, p1);
                checkCombatCollisions();
                p1.stamina = Math.min(100, p1.stamina + modifiedDt * 16.0);
                p2.stamina = Math.min(100, p2.stamina + modifiedDt * 16.0);
            }
        }

        // 2. Mesh visual updates (IK, positions, bones)
        fighters.forEach(f => {
            f.updateVisuals(modifiedDt);
        });

        // 3. Spawns/Particles updates
        for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.life -= modifiedDt;
            p.vel.y -= 9.81 * modifiedDt; 
            p.mesh.position.addScaledVector(p.vel, modifiedDt);

            if (p.life <= 0 || p.mesh.position.y < 0.01) {
                scene.remove(p.mesh);
                particles.splice(i, 1);
            }
        }

        updateFloatingTexts(modifiedDt);
        updateCamera(modifiedDt);
        updateHUD();
        
        // Clear mouse delta
        mouseDeltaX = 0;
        mouseDeltaY = 0;
        
        renderer.render(scene, camera);
        
    } else {
        // Idle rotating menu cinematic
        if (renderer && scene && camera) {
            const camTime = timestamp * 0.00015;
            camera.position.set(Math.sin(camTime) * 11, 5.2, Math.cos(camTime) * 11);
            camera.lookAt(0, 1.2, 0);
            renderer.render(scene, camera);
        }
    }
}

window.onload = function() {
    initEngine();

    // Add canvas click listener to lock pointer in-game
    renderer.domElement.addEventListener('click', () => {
        if (gameRunning && gameState === 'playing') {
            renderer.domElement.requestPointerLock();
        }
    });
    
    // Listeners for click pointer lock outside UI screen overlays
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('mouseup', handleMouseUp);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('keyup', handleKeyUp);
    
    window.addEventListener('resize', onWindowResize);
    
    document.addEventListener('pointerlockchange', () => {
        if (document.pointerLockElement !== renderer.domElement && gameRunning && gameState === 'playing') {
            if (NetworkManager.isMultiplayer) {
                NetworkManager.disconnect();
            } else {
                returnToLobby();
            }
        }
    });

    // Make menu-btn visible during gameplay
    document.getElementById('menu-btn').addEventListener('click', () => {
        if (NetworkManager.isMultiplayer) NetworkManager.disconnect();
        else returnToLobby();
    });

    requestAnimationFrame(animate);
};
