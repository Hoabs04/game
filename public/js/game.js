import * as THREE from '/vendor/three/three.module.js';
import { LEVELS_3D } from './levels3d.js';
import { GlassGameEngine } from './glassGame.js';
import { createGrassPathTexture, createWoodTexture, createCheckerTexture, createPlaidTexture } from './art.js';

const socket = io({ transports: ['websocket', 'polling'] });
const controls = new window.LogControls();
const glassControls = new window.GlassControls();

// ============ DOM ELEMENTS ============
const lobbyScreen = document.getElementById('lobbyScreen');
const gameScreen = document.getElementById('gameScreen');
const menuPanel = document.getElementById('menuPanel');
const waitingPanel = document.getElementById('waitingPanel');

const playerNameInput = document.getElementById('playerNameInput');
const roomCodeInput = document.getElementById('roomCodeInput');
const createRoomBtn = document.getElementById('createRoomBtn');
const joinRoomBtn = document.getElementById('joinRoomBtn');
const lobbyError = document.getElementById('lobbyError');

const displayRoomCode = document.getElementById('displayRoomCode');
const copyCodeBtn = document.getElementById('copyCodeBtn');
const lanHint = document.getElementById('lanHint');
const startGameBtn = document.getElementById('startGameBtn');

const progressFill = document.getElementById('progressFill');
const progressPct = document.getElementById('progressPct');
const levelNameLabel = document.getElementById('levelNameLabel');
const timerPlaque = document.getElementById('timerPlaque');
const fallPlaque = document.getElementById('fallPlaque');
const roleBadge = document.getElementById('roleBadge');
const glassRoleBadge = document.getElementById('glassRoleBadge');
const logControlsEl = document.getElementById('logControls');
const glassControlsEl = document.getElementById('glassControls');
const logLevelPicker = document.getElementById('logLevelPicker');
const glassLevelPicker = document.getElementById('glassLevelPicker');

const centerBanner = document.getElementById('centerBanner');
const bannerTitle = document.getElementById('bannerTitle');
const bannerSub = document.getElementById('bannerSub');
const floatingEmotes = document.getElementById('floatingEmotes');

const emoteToggleBtn = document.getElementById('emoteToggleBtn');
const emoteDrawer = document.getElementById('emoteDrawer');
const micToggleBtn = document.getElementById('micToggleBtn');
const lobbyMicBtn = document.getElementById('lobbyMicBtn');
const soundToggleBtn = document.getElementById('soundToggleBtn');
const restartBtn = document.getElementById('restartBtn');
const dismissRotateBtn = document.getElementById('dismissRotateBtn');
const rotateOverlay = document.getElementById('rotateOverlay');

const gameModal = document.getElementById('gameModal');
const modalEmoji = document.getElementById('modalEmoji');
const modalTitle = document.getElementById('modalTitle');
const modalDesc = document.getElementById('modalDesc');
const modalActionBtn = document.getElementById('modalActionBtn');

const canvas = document.getElementById('gameCanvas');

// ============ MULTIPLAYER STATE ============
let mySlot = 0;
let roomData = null;
let myToken = '';
try {
  myToken = sessionStorage.getItem('coOpToken') || (Math.random().toString(36).slice(2) + Date.now().toString(36));
  sessionStorage.setItem('coOpToken', myToken);
} catch {
  myToken = Math.random().toString(36).slice(2) + Date.now().toString(36);
}
const connStatus = document.getElementById('connStatus');
let partnerInput = 0;
let partnerGlassInput = { x: 0, z: 0, jump: false };
let lastSentLogIn = null;
let lastSentGlassIn = { x: 0, z: 0 };
let targetLogSim = null;
let activeGameType = 'log';
let glassEngine = null;
let gameActive = false;
let threeInitialized = false;

// ============ LOBBY LOGIC ============
function showLobbyError(msg) {
  lobbyError.textContent = msg;
  lobbyError.classList.remove('hidden');
}

fetch('/api/info')
  .then((r) => r.json())
  .then((info) => {
    if (info.lanUrls && info.lanUrls.length > 0) {
      lanHint.textContent = `📱 Link mở trên điện thoại cùng Wi-Fi: ${info.lanUrls[0]}`;
      lanHint.classList.remove('hidden');
    }
  })
  .catch(() => {});

createRoomBtn.addEventListener('click', () => {
  lobbyError.classList.add('hidden');
  socket.emit('createRoom', { name: playerNameInput.value, token: myToken }, (res) => {
    if (res && res.ok) {
      mySlot = res.slot;
      enterWaitingRoom(res.room);
    } else {
      showLobbyError((res && res.error) || 'Không tạo được phòng!');
    }
  });
});

joinRoomBtn.addEventListener('click', () => {
  lobbyError.classList.add('hidden');
  const code = roomCodeInput.value.replace(/\s+/g, '').toUpperCase();
  if (code.length !== 4) {
    showLobbyError('Mã phòng phải gồm 4 ký tự nha đại ka!');
    return;
  }
  socket.emit('joinRoom', { code, name: playerNameInput.value, token: myToken }, (res) => {
    if (res && res.ok) {
      mySlot = res.slot;
      enterWaitingRoom(res.room);
    } else {
      showLobbyError((res && res.error) || 'Không vào được phòng!');
    }
  });
});

copyCodeBtn.addEventListener('click', () => {
  if (!roomData) return;
  navigator.clipboard?.writeText(roomData.code).catch(() => {});
  copyCodeBtn.textContent = '✅ Đã copy!';
  setTimeout(() => { copyCodeBtn.textContent = '📋 Copy'; }, 1500);
});

startGameBtn.addEventListener('click', () => {
  socket.emit('startGame');
});

document.querySelectorAll('.game-mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (mySlot !== 0) return;
    socket.emit('selectGame', btn.dataset.game);
  });
});

document.querySelectorAll('.lvl-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (mySlot !== 0) return;
    socket.emit('selectLevel', Number(btn.dataset.lvl));
  });
});

function enterWaitingRoom(room) {
  menuPanel.classList.add('hidden');
  waitingPanel.classList.remove('hidden');
  updateWaitingRoom(room);
}

function updateWaitingRoom(room) {
  roomData = room;
  displayRoomCode.textContent = room.code;

  for (let i = 0; i < 2; i++) {
    const card = document.getElementById(`slot${i}Card`);
    const p = room.players[i];
    if (p) {
      card.classList.remove('empty');
      card.classList.add('ready');
      card.querySelector('.slot-avatar').textContent = '🪓';
      card.querySelector('.slot-name').textContent = p.name + (i === mySlot ? ' (Bạn)' : '');
      card.querySelector('.slot-tag').textContent = i === 0 ? 'Bên Trái 🪵' : 'Bên Phải 🪵';
    } else {
      card.classList.add('empty');
      card.classList.remove('ready');
      card.querySelector('.slot-avatar').textContent = '⏳';
      card.querySelector('.slot-name').textContent = 'Chờ đồng đội...';
      card.querySelector('.slot-tag').textContent = 'Nhập mã ' + room.code;
    }
  }

  if (room.players.length < 2) {
    startGameBtn.disabled = true;
    startGameBtn.textContent = '⏳ Chờ đủ 2 tiều phu...';
  } else if (mySlot === 0) {
    startGameBtn.disabled = false;
    startGameBtn.textContent = '🚀 BẮT ĐẦU LĂN KHÚC GỖ!';
  } else {
    startGameBtn.disabled = true;
    startGameBtn.textContent = '⏳ Chờ chủ phòng bấm Bắt đầu...';
  }

  const gType = room.gameType || 'log';
  document.querySelectorAll('.game-mode-btn').forEach((btn) => {
    btn.classList.toggle('selected', btn.dataset.game === gType);
  });
  if (logLevelPicker) {
    logLevelPicker.classList.toggle('hidden', gType !== 'log');
  }
  if (glassLevelPicker) {
    glassLevelPicker.classList.toggle('hidden', gType !== 'glass');
  }

  const selIdx = room.levelIndex || 0;
  document.querySelectorAll('.game-mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    if (mySlot !== 0) return;
    socket.emit('selectGame', btn.dataset.game);
  });
});

document.querySelectorAll('.lvl-btn').forEach((btn) => {
    btn.classList.toggle('selected', Number(btn.dataset.lvl) === selIdx);
  });
}

// ============ HUD EVENTS ============
const voiceChat = new window.VoiceChat(socket, ({ enabled, error }) => {
  if (error) {
    showLobbyError(error);
    showBanner('🎙️ LỖI MICRO', error);
  }
  if (lobbyMicBtn) {
    lobbyMicBtn.classList.toggle('mic-on', !!enabled);
    lobbyMicBtn.textContent = enabled
      ? '🎙️ Mic đang BẬT (Bấm để tắt)'
      : '🎙️ Bật Mic nói chuyện: ĐANG TẮT';
  }
  if (micToggleBtn) {
    micToggleBtn.classList.toggle('mic-on', !!enabled);
    micToggleBtn.textContent = enabled ? '🎙️' : '🔇';
  }
});

if (lobbyMicBtn) {
  lobbyMicBtn.addEventListener('click', () => voiceChat.toggleMic());
}
if (micToggleBtn) {
  micToggleBtn.addEventListener('click', () => voiceChat.toggleMic());
}

emoteToggleBtn.addEventListener('click', () => {
  emoteDrawer.classList.toggle('hidden');
});

document.querySelectorAll('.emote-chip').forEach((chip) => {
  chip.addEventListener('click', () => {
    socket.emit('sendEmote', { emoji: chip.dataset.emoji, text: chip.dataset.text });
    emoteDrawer.classList.add('hidden');
  });
});

soundToggleBtn.addEventListener('click', () => {
  window.SoundFX.enabled = !window.SoundFX.enabled;
  soundToggleBtn.textContent = window.SoundFX.enabled ? '🔊' : '🔇';
});

restartBtn.addEventListener('click', () => {
  socket.emit('restartCourse');
});

dismissRotateBtn.addEventListener('click', () => {
  rotateOverlay.classList.add('dismissed');
});

// ============ LEVEL STATE ============
let currentLevel = LEVELS_3D[0];
let worldGroup = null;

function getGroundHeight(z) {
  for (const seg of currentLevel.segments) {
    if (z <= seg.zStart && z >= seg.zEnd) {
      const t = (seg.zStart - z) / (seg.zStart - seg.zEnd);
      return {
        seg,
        y: seg.yStart + (seg.yEnd - seg.yStart) * t
      };
    }
  }
  return null;
}

// ============ THREE.JS SCENE ============
let scene, camera, renderer;
let logGroup, logCylinder;
let jackLeft, jackRight;
let swingerPivots = [];
let movingBridgeMeshes = [];
let boulderMeshes = [];
let windVisuals = [];
let clouds = [];
let skyDome = null;

const sim = {
  x: 0, y: 0.55, z: 0,
  vy: 0,
  yaw: 0,
  roll: 0,
  vL: 0, vR: 0,
  checkpointIdx: 0,
  falls: 0,
  elapsedMs: 0,
  ragdollTimer: 0,
  ragdollSpin: 0,
  finished: false,
  bannerTimer: 0
};

function initThree() {
  if (threeInitialized) return;
  threeInitialized = true;

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x7ec8f8);
  scene.fog = new THREE.Fog(0xb6e3ff, 48, 175);

  camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.2, 280);
  renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    stencil: false,
    powerPreference: 'high-performance'
  });
  renderer.setPixelRatio(1);
  renderer.setSize(window.innerWidth, window.innerHeight);

  const hemi = new THREE.HemisphereLight(0xfff8e7, 0x2d5a27, 1.05);
  scene.add(hemi);

  const dir = new THREE.DirectionalLight(0xfff0cc, 1.0);
  dir.position.set(24, 42, 18);
  scene.add(dir);

  worldGroup = new THREE.Group();
  scene.add(worldGroup);

  buildLogAndLumberjacks();

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

function clearWorldGroup() {
  if (!worldGroup) return;
  const disposedGeos = new Set();
  const disposedMats = new Set();
  worldGroup.traverse((obj) => {
    if (obj.geometry && !disposedGeos.has(obj.geometry)) {
      disposedGeos.add(obj.geometry);
      obj.geometry.dispose();
    }
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (!disposedMats.has(m)) {
          disposedMats.add(m);
          if (m.map) m.map.dispose();
          m.dispose();
        }
      }
    }
  });
  while (worldGroup.children.length > 0) {
    worldGroup.remove(worldGroup.children[0]);
  }
}

function loadLevel3D(levelIdx) {
  currentLevel = LEVELS_3D[levelIdx] || LEVELS_3D[0];
  levelNameLabel.textContent = currentLevel.name;

  clearWorldGroup();
  scene.background = new THREE.Color(currentLevel.skyMid);
  scene.fog = new THREE.Fog(currentLevel.fogColor, 48, 175);

  buildScenicBackground();
  buildCourse3D();
  resetSim();
  if (currentLevel.hint) {
    showBanner(currentLevel.name, currentLevel.hint);
  }
}

function buildScenicBackground() {
  // 1. Vòm bầu trời chuyển sắc (nhẹ GPU)
  const skyGeo = new THREE.SphereGeometry(220, 12, 8);
  const posAttr = skyGeo.attributes.position;
  const colors = [];
  const topColor = new THREE.Color(currentLevel.skyTop);
  const midColor = new THREE.Color(currentLevel.skyMid);
  const horizonColor = new THREE.Color(currentLevel.skyHorizon);

  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    const h = Math.max(0, Math.min(1, (y + 30) / 180));
    const c = h < 0.35
      ? horizonColor.clone().lerp(midColor, h / 0.35)
      : midColor.clone().lerp(topColor, (h - 0.35) / 0.65);
    colors.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const skyMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false });
  skyDome = new THREE.Mesh(skyGeo, skyMat);
  worldGroup.add(skyDome);

  // 2. Mặt trời rực rỡ + quầng sáng
  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(9, 16, 16),
    new THREE.MeshBasicMaterial({ color: currentLevel.sunColor, fog: false })
  );
  sun.position.set(36, 52, -165);
  const halo = new THREE.Mesh(
    new THREE.SphereGeometry(14, 16, 16),
    new THREE.MeshBasicMaterial({ color: currentLevel.sunColor, transparent: true, opacity: 0.25, fog: false })
  );
  sun.add(halo);
  worldGroup.add(sun);

  // 3. Mây trắng bồng bềnh (nhẹ GPU)
  clouds = [];
  const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 });
  const puffGeo = new THREE.SphereGeometry(2.5, 6, 5);
  for (let i = 0; i < 5; i++) {
    const cg = new THREE.Group();
    for (let p = 0; p < 2; p++) {
      const puff = new THREE.Mesh(puffGeo, cloudMat);
      puff.position.set((p - 0.5) * 2.4, p * 0.5, 0);
      cg.add(puff);
    }
    cg.position.set(-50 + (i * 33) % 100, 23 + (i % 3) * 5, 10 - i * 42);
    worldGroup.add(cg);
    clouds.push({ mesh: cg, speed: 0.7 + (i % 3) * 0.3 });
  }

  // 4. Dãy núi tuyết hùng vĩ (InstancedMesh -> chỉ 2 Draw Calls cho cả dãy núi!)
  const mountainMat = new THREE.MeshLambertMaterial({ color: 0x5b6b8c });
  const snowMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
  const mCoords = [];
  for (let z = 10; z >= -230; z -= 42) {
    mCoords.push({ x: -40 - (Math.abs(z) % 12), y: -12, z, r: 22, h: 44 + (Math.abs(z) % 10) });
    mCoords.push({ x: 40 + (Math.abs(z) % 14), y: -12, z: z - 16, r: 24, h: 46 + (Math.abs(z) % 10) });
  }
  mCoords.push({ x: -24, y: -8, z: -245, r: 34, h: 68 });
  mCoords.push({ x: 26, y: -8, z: -248, r: 36, h: 72 });
  mCoords.push({ x: 0, y: -8, z: -260, r: 42, h: 82 });

  const baseMGeo = new THREE.ConeGeometry(1, 1, 6);
  const capMGeo = new THREE.ConeGeometry(0.38, 0.38, 6);
  const mBaseInst = new THREE.InstancedMesh(baseMGeo, mountainMat, mCoords.length);
  const mCapInst = new THREE.InstancedMesh(capMGeo, snowMat, mCoords.length);
  const dummy = new THREE.Object3D();
  mCoords.forEach((m, idx) => {
    dummy.position.set(m.x, m.y + m.h / 2, m.z);
    dummy.scale.set(m.r, m.h, m.r);
    dummy.updateMatrix();
    mBaseInst.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(m.x, m.y + m.h * 0.82, m.z);
    dummy.scale.set(m.r, m.h, m.r);
    dummy.updateMatrix();
    mCapInst.setMatrixAt(idx, dummy.matrix);
  });
  mBaseInst.instanceMatrix.needsUpdate = true;
  mCapInst.instanceMatrix.needsUpdate = true;
  worldGroup.add(mBaseInst, mCapInst);

  // 5. Dòng sông / dung nham dưới thung lũng
  const river = new THREE.Mesh(
    new THREE.PlaneGeometry(180, 320),
    new THREE.MeshLambertMaterial({ color: currentLevel.riverColor, emissive: currentLevel.riverEmissive })
  );
  river.rotation.x = -Math.PI / 2;
  river.position.set(0, -13.5, -110);
  worldGroup.add(river);

  // 6. Khinh khí cầu sắc màu bay xa trên bầu trời
  const balloonColors = [0xff595e, 0xffca3a, 0x8ac926];
  for (let b = 0; b < 3; b++) {
    const bg = new THREE.Group();
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(2.6, 12, 12),
      new THREE.MeshLambertMaterial({ color: balloonColors[b] })
    );
    bulb.scale.set(1, 1.25, 1);
    const basket = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.9, 1.1),
      new THREE.MeshLambertMaterial({ color: 0x92400e })
    );
    basket.position.y = -3.8;
    bg.add(bulb, basket);
    bg.position.set((b - 1) * 28, 20 + b * 4, -55 - b * 55);
    worldGroup.add(bg);
  }
}

function buildCourse3D() {
  const groundHex = '#' + new THREE.Color(currentLevel.groundColor).getHexString();
  const dirtHex = '#' + new THREE.Color(currentLevel.dirtColor).getHexString();
  const railHex = '#' + new THREE.Color(currentLevel.railColor).getHexString();
  const grassMat = new THREE.MeshLambertMaterial({ map: createGrassPathTexture(groundHex, '#d4a373') });
  const dirtMat = new THREE.MeshLambertMaterial({ color: currentLevel.dirtColor });
  const woodMat = new THREE.MeshLambertMaterial({ map: createWoodTexture(railHex, dirtHex) });
  const rockMat = new THREE.MeshLambertMaterial({ color: 0x7a8086 });
  const pineMat = new THREE.MeshLambertMaterial({ color: currentLevel.treeColor });
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x5c3a21 });
  const spikeMat = new THREE.MeshLambertMaterial({ color: 0x222222 });

  // Thu thập vị trí cây thông để gộp thành InstancedMesh (chỉ 3 Draw Calls cho cả rừng!)
  const treePositions = [];
  const rockGeo = new THREE.DodecahedronGeometry(3.6, 0);
  movingBridgeMeshes = [];
  boulderMeshes = [];
  windVisuals = [];

  for (const seg of currentLevel.segments) {
    const len = seg.zStart - seg.zEnd;
    const midZ = (seg.zStart + seg.zEnd) / 2;
    const midY = (seg.yStart + seg.yEnd) / 2;
    const dy = seg.yEnd - seg.yStart;
    const pitch = Math.atan2(dy, len);
    const slopeLen = Math.hypot(len, dy);

    if (seg.type === 'wide') {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(seg.halfWidth * 2, 2.0, slopeLen),
        grassMat
      );
      box.position.set(0, midY - 1.0, midZ);
      box.rotation.x = pitch;
      worldGroup.add(box);

      const base = new THREE.Mesh(
        new THREE.BoxGeometry(seg.halfWidth * 2 + 0.6, 12, slopeLen),
        dirtMat
      );
      base.position.set(0, midY - 8.0, midZ);
      base.rotation.x = pitch;
      worldGroup.add(base);

      for (let z = seg.zStart - 5; z > seg.zEnd + 3; z -= 16) {
        const gInfo = getGroundHeight(z);
        const py = gInfo ? gInfo.y : midY;
        for (const side of [-1, 1]) {
          treePositions.push({
            x: side * (seg.halfWidth + 2.2 + ((Math.abs(z) * 7) % 3)),
            y: py,
            z,
            scale: 0.85 + ((Math.abs(z) % 5) * 0.12)
          });
        }
      }
    } else if (seg.type === 'moving') {
      // Cầu gỗ di chuyển ngang qua vực
      const bridgeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(seg.halfWidth * 2, 1.0, slopeLen),
        new THREE.MeshLambertMaterial({ color: 0xf59e0b })
      );
      bridgeMesh.position.set(0, midY - 0.5, midZ);
      bridgeMesh.rotation.x = pitch;
      worldGroup.add(bridgeMesh);
      movingBridgeMeshes.push({ mesh: bridgeMesh, seg });
    } else {
      // Cặp thanh gỗ / băng hẹp bắc qua khe vực
      for (const railX of [-1.25, 1.25]) {
        const rail = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.34, slopeLen, 8),
          woodMat
        );
        rail.position.set(railX, midY - 0.3, midZ);
        rail.rotation.x = Math.PI / 2 + pitch;
        worldGroup.add(rail);
      }

      for (let i = 0; i < 3; i++) {
        const rock = new THREE.Mesh(rockGeo, rockMat);
        rock.position.set((i % 2 === 0 ? -3.8 : 3.8), midY - 6.5, midZ - 8 + i * 9);
        worldGroup.add(rock);
      }
    }

    if (seg.checkpoint) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), woodMat);
      pole.position.set(-seg.halfWidth + 0.6, seg.yStart + 1.6, seg.zStart - 3);
      const flag = new THREE.Mesh(
        new THREE.BoxGeometry(1.4, 0.8, 0.1),
        new THREE.MeshLambertMaterial({ color: 0xfacc15 })
      );
      flag.position.set(-seg.halfWidth + 1.3, seg.yStart + 2.8, seg.zStart - 3);
      worldGroup.add(pole, flag);
    }
  }

  // Bẫy Nấm Nảy vui nhộn (thay cho đá lăn quá khó)
  const capMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
  const stemMat = new THREE.MeshLambertMaterial({ color: 0xfef3c7 });
  const capGeo = new THREE.SphereGeometry(0.95, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const stemGeo = new THREE.CylinderGeometry(0.45, 0.55, 0.8, 8);
  for (const b of (currentLevel.bumpers || [])) {
    const grp = new THREE.Group();
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.y = 0.4;
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.y = 0.72;
    grp.add(stem, cap);
    const gInfo = getGroundHeight(b.z);
    grp.position.set(b.x, gInfo ? gInfo.y : b.y, b.z);
    worldGroup.add(grp);
    boulderMeshes.push({ mesh: grp, b });
  }

  // Vùng gió lốc đẩy ngang
  const windMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe, transparent: true, opacity: 0.65 });
  const windGeo = new THREE.BoxGeometry(3.5, 0.12, 0.18);
  for (const wz of (currentLevel.windZones || [])) {
    for (let k = 0; k < 6; k++) {
      const strip = new THREE.Mesh(windGeo, windMat);
      const sz = wz.zStart - ((wz.zStart - wz.zEnd) * (k + 0.5)) / 6;
      const gInfo = getGroundHeight(sz);
      strip.position.set(0, (gInfo ? gInfo.y : 4) + 1.2 + (k % 2) * 0.8, sz);
      worldGroup.add(strip);
      windVisuals.push({ mesh: strip, wz, offset: k * 1.7 });
    }
  }

  // Đệm tăng tốc neon vàng
  const boostMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  for (const bp of (currentLevel.boostPads || [])) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(bp.w, 0.12, bp.len), boostMat);
    const gInfo = getGroundHeight(bp.z);
    pad.position.set(0, (gInfo ? gInfo.y : bp.y) + 0.08, bp.z);
    worldGroup.add(pad);
  }

  if (treePositions.length > 0) {
    const trunkGeo = new THREE.CylinderGeometry(0.35, 0.45, 2.2, 5);
    const cone1Geo = new THREE.ConeGeometry(1.7, 3.2, 6);
    const cone2Geo = new THREE.ConeGeometry(1.3, 2.6, 6);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
    const cone1Inst = new THREE.InstancedMesh(cone1Geo, pineMat, treePositions.length);
    const cone2Inst = new THREE.InstancedMesh(cone2Geo, pineMat, treePositions.length);
    const d = new THREE.Object3D();
    treePositions.forEach((t, i) => {
      d.scale.setScalar(t.scale);
      d.position.set(t.x, t.y + 1.1 * t.scale, t.z);
      d.updateMatrix();
      trunkInst.setMatrixAt(i, d.matrix);

      d.position.set(t.x, t.y + 3.2 * t.scale, t.z);
      d.updateMatrix();
      cone1Inst.setMatrixAt(i, d.matrix);

      d.position.set(t.x, t.y + 4.9 * t.scale, t.z);
      d.updateMatrix();
      cone2Inst.setMatrixAt(i, d.matrix);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    cone1Inst.instanceMatrix.needsUpdate = true;
    cone2Inst.instanceMatrix.needsUpdate = true;
    worldGroup.add(trunkInst, cone1Inst, cone2Inst);
  }

  // Bẫy khúc gỗ gai đung đưa
  swingerPivots = [];
  for (const sw of currentLevel.swingers) {
    const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 7.5, 6), trunkMat);
    postL.position.set(-5.2, sw.pivotY - 3.6, sw.z);
    const postR = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 7.5, 6), trunkMat);
    postR.position.set(5.2, sw.pivotY - 3.6, sw.z);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 11, 6), trunkMat);
    beam.rotation.z = Math.PI / 2;
    beam.position.set(0, sw.pivotY, sw.z);
    worldGroup.add(postL, postR, beam);

    const pivot = new THREE.Group();
    pivot.position.set(0, sw.pivotY, sw.z);

    const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, sw.length, 6), woodMat);
    rope.position.y = -sw.length / 2;
    pivot.add(rope);

    const spikedLog = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 2.8, 10), trunkMat);
    spikedLog.rotation.x = Math.PI / 2;
    spikedLog.position.y = -sw.length;
    pivot.add(spikedLog);

    for (let s = 0; s < 6; s++) {
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.6, 5), spikeMat);
      const angle = (s / 6) * Math.PI * 2;
      spike.position.set(Math.cos(angle) * 0.75, -sw.length + Math.sin(angle) * 0.75, (s % 2 === 0 ? 0.6 : -0.6));
      spike.rotation.z = angle - Math.PI / 2;
      pivot.add(spike);
    }

    worldGroup.add(pivot);
    swingerPivots.push({ pivot, sw });
  }

  // Cổng Về Đích
  const finishInfo = getGroundHeight(currentLevel.finishZ);
  const fy = finishInfo ? finishInfo.y : 8;
  const archL = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 5, 8), woodMat);
  archL.position.set(-3.5, fy + 2.5, currentLevel.finishZ);
  const archR = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 5, 8), woodMat);
  archR.position.set(3.5, fy + 2.5, currentLevel.finishZ);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(7.6, 1.3, 0.3),
    new THREE.MeshLambertMaterial({ map: createCheckerTexture() })
  );
  banner.position.set(0, fy + 4.6, currentLevel.finishZ);
  worldGroup.add(archL, archR, banner);
}

function createLumberjack(hatColor, earType = 'bear') {
  const group = new THREE.Group();
  const skinMat = new THREE.MeshLambertMaterial({ color: 0xffe0c2 });
  const shirtMat = new THREE.MeshLambertMaterial({
    map: createPlaidTexture(earType === 'bear' ? '#ef4444' : '#f97316', '#1e293b')
  });
  const overallMat = new THREE.MeshLambertMaterial({ color: 0x3b82f6 });
  const bootMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
  const hatMat = new THREE.MeshLambertMaterial({ color: hatColor });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const eyeMat = new THREE.MeshLambertMaterial({ color: 0x1e1e1e });
  const blushMat = new THREE.MeshLambertMaterial({ color: 0xff8fa3 });

  // Chân mũm mĩm + ủng vàng bo tròn
  const legL = new THREE.Group();
  legL.position.set(-0.15, 0.34, 0);
  const legMeshL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10), overallMat);
  legMeshL.position.y = -0.06;
  const bootL = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), bootMat);
  bootL.scale.set(1, 0.78, 1.3);
  bootL.position.set(0, -0.22, -0.04);
  legL.add(legMeshL, bootL);

  const legR = new THREE.Group();
  legR.position.set(0.15, 0.34, 0);
  const legMeshR = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 10), overallMat);
  legMeshR.position.y = -0.06;
  const bootR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 10), bootMat);
  bootR.scale.set(1, 0.78, 1.3);
  bootR.position.set(0, -0.22, -0.04);
  legR.add(legMeshR, bootR);

  // Thân hình chibi tròn mập dễ thương
  const torso = new THREE.Group();
  torso.position.y = 0.68;
  const bodyMesh = new THREE.Mesh(new THREE.SphereGeometry(0.35, 14, 12), shirtMat);
  bodyMesh.scale.set(1.05, 1.0, 0.92);
  const overalls = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.35, 0.28, 12), overallMat);
  overalls.position.y = -0.14;
  // Ba lô gỗ mini có khóa vàng + khăn quàng cổ chibi (nhìn từ camera siêu cưng!)
  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.18), hatMat);
  backpack.position.set(0, 0.04, 0.32);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), bootMat);
  buckle.position.set(0, 0.08, 0.42);
  const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), bootMat);
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 0.28;
  torso.add(bodyMesh, overalls, backpack, buckle, scarf);

  // Tay ngắn vẫy vẫy giữ thăng bằng
  const armL = new THREE.Group();
  armL.position.set(-0.36, 0.74, 0);
  const armMeshL = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.32, 10), shirtMat);
  armMeshL.position.y = -0.12;
  const handL = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), skinMat);
  handL.position.y = -0.28;
  armL.add(armMeshL, handL);
  armL.rotation.z = 0.65;

  const armR = new THREE.Group();
  armR.position.set(0.36, 0.74, 0);
  const armMeshR = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.32, 10), shirtMat);
  armMeshR.position.y = -0.12;
  const handR = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), skinMat);
  handR.position.y = -0.28;
  armR.add(armMeshR, handR);
  armR.rotation.z = -0.65;

  // Đầu chibi to tròn tỉ lệ 1:1
  const head = new THREE.Group();
  head.position.y = 1.32;
  const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 14), skinMat);
  head.add(headSphere);

  // Mắt to long lanh + má hồng (phía trước -Z)
  for (const side of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), eyeMat);
    eye.position.set(side * 0.15, 0.02, -0.37);
    const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 8), whiteMat);
    sparkle.position.set(side * 0.16, 0.045, -0.42);
    const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), blushMat);
    cheek.scale.set(1.2, 0.7, 0.4);
    cheek.position.set(side * 0.24, -0.09, -0.34);
    head.add(eye, sparkle, cheek);
  }

  // Mũ len tai thú chibi
  const beanie = new THREE.Mesh(
    new THREE.SphereGeometry(0.44, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hatMat
  );
  beanie.position.y = 0.03;
  const beanieRim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.06, 8, 20), whiteMat);
  beanieRim.rotation.x = Math.PI / 2;
  beanieRim.position.y = 0.05;
  head.add(beanie, beanieRim);

  if (earType === 'bear') {
    // Tai gấu tròn + cục bông trắng
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), hatMat);
      ear.position.set(side * 0.3, 0.36, 0);
      head.add(ear);
    }
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), whiteMat);
    pom.position.y = 0.48;
    head.add(pom);
  } else {
    // Tai thỏ dài cute
    for (const side of [-1, 1]) {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), hatMat);
      ear.scale.set(0.85, 2.2, 0.7);
      ear.position.set(side * 0.2, 0.52, 0);
      ear.rotation.z = -side * 0.18;
      head.add(ear);
    }
  }

  group.add(legL, legR, torso, armL, armR, head);
  group.userData = { legL, legR, torso, head, armL, armR };
  return group;
}

function createNameSprite(text, colorHex) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(16, 10, 224, 44, 22);
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((text || 'Player').slice(0, 14), 128, 33);

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.1, 0.52, 1);
  sprite.position.set(0, 2.2, 0);
  return sprite;
}

function setCharacterName(charGroup, text, colorHex) {
  if (!charGroup) return;
  if (charGroup.userData.nameSprite) {
    charGroup.remove(charGroup.userData.nameSprite);
  }
  const sp = createNameSprite(text, colorHex);
  charGroup.userData.nameSprite = sp;
  charGroup.add(sp);
}

function buildLogAndLumberjacks() {
  logGroup = new THREE.Group();

  const barkMat = new THREE.MeshLambertMaterial({ map: createWoodTexture('#8c5828', '#522e12') });
  const ringMat = new THREE.MeshLambertMaterial({ color: 0xe6c38c });
  const logGeo = new THREE.CylinderGeometry(0.55, 0.55, 3.8, 14);
  logGeo.rotateZ(Math.PI / 2);

  logCylinder = new THREE.Mesh(logGeo, [barkMat, ringMat, ringMat]);
  // Vạch đánh dấu vòng quay khúc gỗ
  const notch = new THREE.Mesh(
    new THREE.BoxGeometry(3.84, 0.16, 0.18),
    new THREE.MeshLambertMaterial({ color: 0x4d2c12 })
  );
  notch.position.set(0, 0.52, 0);
  logCylinder.add(notch);
  logGroup.add(logCylinder);

  jackLeft = createLumberjack(0x22c55e, 'bear');
  jackLeft.position.set(-1.1, 0.52, 0);
  jackRight = createLumberjack(0x38bdf8, 'bunny');
  jackRight.position.set(1.1, 0.52, 0);

  logGroup.add(jackLeft, jackRight);
  scene.add(logGroup);
}

// ============ SIMULATION & SYNC ============
function resetSim() {
  sim.x = 0;
  sim.y = 0.55;
  sim.z = 0;
  sim.vy = 0;
  sim.yaw = 0;
  sim.roll = 0;
  sim.vL = 0;
  sim.vR = 0;
  sim.checkpointIdx = 0;
  sim.falls = 0;
  sim.elapsedMs = 0;
  sim.ragdollTimer = 0;
  sim.ragdollSpin = 0;
  sim.finished = false;
  targetLogSim = null;
  camLook.x = 0;
  camLook.y = 1.5;
  camLook.z = -5;
  fallPlaque.textContent = '💀 0';
}

function triggerFall(reason) {
  if (sim.ragdollTimer > 0 || sim.finished) return;
  sim.ragdollTimer = 1.4;
  sim.vy = 6.5;
  sim.falls += 1;
  window.SoundFX.squish();
  showBanner('UI DỒI ÔI!! 🤣', reason || 'Hồi sinh tại Checkpoint...');
}

function showBanner(title, sub) {
  bannerTitle.textContent = title;
  bannerSub.textContent = sub;
  centerBanner.classList.remove('hidden');
  sim.bannerTimer = 1.6;
}

function formatTimer(ms) {
  const totalSec = Math.floor(ms / 1000);
  const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
  const s = String(totalSec % 60).padStart(2, '0');
  const cs = String(Math.floor((ms % 1000) / 10)).padStart(2, '0');
  return `${m}:${s}:${cs}`;
}

function updateHostPhysics(dt) {
  const myIn = controls.getInput();
  const inL = myIn;
  const inR = partnerInput;

  if (!sim.finished) {
    sim.elapsedMs += dt * 1000;
  }

  if (sim.ragdollTimer > 0) {
    sim.ragdollTimer -= dt;
    sim.vy -= 18 * dt;
    sim.y += sim.vy * dt;
    sim.ragdollSpin += 10 * dt;

    if (sim.ragdollTimer <= 0) {
      const cp = currentLevel.checkpoints[sim.checkpointIdx] || currentLevel.checkpoints[0];
      sim.x = 0;
      sim.z = cp.z;
      sim.y = cp.y + 0.55;
      sim.vy = 0;
      sim.yaw = 0;
      sim.vL = 0;
      sim.vR = 0;
      sim.ragdollSpin = 0;
    }
    return;
  }

  // Quán tính lăn khúc gỗ 2 bên (Màn băng trơn có friction thấp!)
  const targetL = inL * 7.5;
  const targetR = inR * 7.5;
  const fric = currentLevel.friction || 6.5;
  sim.vL += (targetL - sim.vL) * Math.min(1, dt * fric);
  sim.vR += (targetR - sim.vR) * Math.min(1, dt * fric);

  const forwardSpeed = (sim.vL + sim.vR) * 0.5;
  // Bên Trái (vL) tiến nhanh hơn -> đầu trái tiến lên -> khúc gỗ xoay sang PHẢI (yaw âm)
  // Bên Phải (vR) tiến nhanh hơn -> đầu phải tiến lên -> khúc gỗ xoay sang TRÁI (yaw dương)
  const turnSpeed = (sim.vR - sim.vL) * 0.28;

  sim.yaw += turnSpeed * dt;
  sim.x += -Math.sin(sim.yaw) * forwardSpeed * dt;
  sim.z += -Math.cos(sim.yaw) * forwardSpeed * dt;
  sim.roll -= forwardSpeed * dt * 1.8;

  // Kiểm tra mặt đường / cầu gỗ hẹp / cầu di chuyển ngang
  const tSec = sim.elapsedMs / 1000;
  const gInfo = getGroundHeight(sim.z);
  let supported = false;
  if (gInfo) {
    if (gInfo.seg.type === 'wide') {
      supported = Math.abs(sim.x) <= gInfo.seg.halfWidth - 0.35;
    } else if (gInfo.seg.type === 'moving') {
      const bx = Math.sin(tSec * gInfo.seg.moveSpeed + gInfo.seg.movePhase) * gInfo.seg.moveRange;
      const bvx = Math.cos(tSec * gInfo.seg.moveSpeed + gInfo.seg.movePhase) * gInfo.seg.moveRange * gInfo.seg.moveSpeed;
      supported = Math.abs(sim.x - bx) <= gInfo.seg.halfWidth;
      if (supported) sim.x += bvx * dt;
    } else {
      supported = Math.abs(sim.x) <= gInfo.seg.halfWidth && Math.abs(sim.yaw) < 0.72;
    }
  }

  // Vùng gió lốc đẩy ngang
  for (const wz of (currentLevel.windZones || [])) {
    if (sim.z <= wz.zStart && sim.z >= wz.zEnd) {
      sim.x += wz.forceX * dt;
    }
  }

  // Đệm tăng tốc bất ngờ
  for (const bp of (currentLevel.boostPads || [])) {
    if (Math.abs(sim.z - bp.z) < bp.len / 2 && Math.abs(sim.x) < bp.w / 2) {
      sim.vL = Math.max(sim.vL, bp.power);
      sim.vR = Math.max(sim.vR, bp.power);
      window.SoundFX.bounce();
    }
  }

  if (supported && sim.y <= gInfo.y + 0.9) {
    sim.y = gInfo.y + 0.55;
    sim.vy = 0;
  } else {
    sim.vy -= 22 * dt;
    sim.y += sim.vy * dt;
    if (!supported && sim.y < (gInfo ? gInfo.y - 2.0 : -4)) {
      triggerFall('Rớt cầu rồi hai ông ơi!!');
    }
  }

  // Kiểm tra Checkpoint động theo màn
  for (let i = 1; i < currentLevel.checkpoints.length; i++) {
    if (sim.z <= currentLevel.checkpoints[i].z && sim.checkpointIdx < i) {
      sim.checkpointIdx = i;
      window.SoundFX.collect();
      showBanner(`🚩 CHECKPOINT ${i}!`, 'Tiếp tục lăn thôi hai bạn ơi!');
    }
  }

  // Va chạm bẫy khúc gỗ gai đung đưa
  for (const sw of currentLevel.swingers) {
    const angle = Math.sin(tSec * sw.speed + sw.phase) * 0.75;
    const swX = Math.sin(angle) * sw.length;
    const swY = sw.pivotY - Math.cos(angle) * sw.length;
    const dz = Math.abs(sim.z - sw.z);
    const dx = Math.abs(sim.x - swX);
    const dy = Math.abs(sim.y - swY);
    if (dz < 1.15 && dx < 2.2 && dy < 1.3) {
      triggerFall('Ăn trọn khúc gỗ gai!! 🌵');
    }
  }

  // Va chạm Nấm Nảy -> bật nhẹ sang bên (vui nhộn, không chết oan!)
  for (const b of (currentLevel.bumpers || [])) {
    const dx = sim.x - b.x;
    const dz = sim.z - b.z;
    if (Math.hypot(dx, dz) < b.radius + 0.95) {
      const pushDir = dx >= 0 ? 1 : -1;
      sim.x += pushDir * 0.7;
      sim.vL = -2.2;
      sim.vR = -2.2;
      window.SoundFX.bounce();
      showBanner('BOING!! 🍄', 'Nấm cao su nảy tưng tưng!');
    }
  }

  // Về đích
  if (sim.z <= currentLevel.finishZ && !sim.finished) {
    sim.finished = true;
    window.SoundFX.win();
    socket.emit('courseVictory', { elapsedMs: sim.elapsedMs, falls: sim.falls });
  }
}

let hudTimer = 0;
const camLook = { x: 0, y: 1.5, z: -5 };

function animateVisuals(dt) {
  // Cập nhật khúc gỗ & 2 tiều phu
  logGroup.position.set(sim.x, sim.y, sim.z);
  logGroup.rotation.y = sim.yaw;
  logCylinder.rotation.x = sim.roll;

  if (sim.ragdollTimer > 0) {
    jackLeft.rotation.x = sim.ragdollSpin;
    jackRight.rotation.x = -sim.ragdollSpin;
  } else {
    jackLeft.rotation.x = 0;
    jackRight.rotation.x = 0;
    const walkL = Math.sin(sim.roll * 2.5) * (Math.abs(sim.vL) > 0.3 ? 0.55 : 0);
    const walkR = Math.sin(sim.roll * 2.5) * (Math.abs(sim.vR) > 0.3 ? 0.55 : 0);
    jackLeft.userData.legL.rotation.x = walkL;
    jackLeft.userData.legR.rotation.x = -walkL;
    jackRight.userData.legL.rotation.x = walkR;
    jackRight.userData.legR.rotation.x = -walkR;

    // Lắc đầu & vẫy tay chibi cute khi giữ thăng bằng
    const bob = Math.sin(performance.now() / 160) * 0.08;
    jackLeft.userData.head.rotation.z = bob;
    jackRight.userData.head.rotation.z = -bob;
    jackLeft.userData.armL.rotation.z = 0.65 + bob * 1.6;
    jackLeft.userData.armR.rotation.z = -0.65 + bob * 1.6;
    jackRight.userData.armL.rotation.z = 0.65 - bob * 1.6;
    jackRight.userData.armR.rotation.z = -0.65 - bob * 1.6;
  }

  // Bẫy đung đưa, cầu di chuyển, đá lăn & gió lốc
  const tSec = sim.elapsedMs / 1000;
  for (const item of swingerPivots) {
    item.pivot.rotation.z = Math.sin(tSec * item.sw.speed + item.sw.phase) * 0.75;
  }
  for (const mb of movingBridgeMeshes) {
    mb.mesh.position.x = Math.sin(tSec * mb.seg.moveSpeed + mb.seg.movePhase) * mb.seg.moveRange;
  }
  for (const bm of boulderMeshes) {
    const pulse = 1 + Math.sin(tSec * 4 + bm.b.z) * 0.06;
    bm.mesh.scale.set(pulse, 1 / pulse, pulse);
  }
  for (const wv of windVisuals) {
    const dir = wv.wz.forceX >= 0 ? 1 : -1;
    wv.mesh.position.x = (((tSec * 9 * dir + wv.offset) % 10) + 10) % 10 - 5;
  }

  // Mây trôi & bầu trời theo nhân vật
  if (skyDome) {
    skyDome.position.set(sim.x, sim.y, sim.z);
  }
  for (const c of clouds) {
    c.mesh.position.x += c.speed * dt;
    if (c.mesh.position.x > 65) c.mesh.position.x = -65;
  }

  // Camera đi theo phía sau khúc gỗ (nội suy cả vị trí lẫn điểm nhìn -> triệt tiêu rung giật)
  const camK = 1 - Math.exp(-8 * dt);
  camera.position.x += (sim.x * 0.65 - camera.position.x) * camK;
  camera.position.y += (sim.y + 4.4 - camera.position.y) * camK;
  camera.position.z += (sim.z + 9.2 - camera.position.z) * (1 - Math.exp(-10 * dt));
  camLook.x += (sim.x - camLook.x) * camK;
  camLook.y += (sim.y + 1.0 - camLook.y) * camK;
  camLook.z += (sim.z - 5.0 - camLook.z) * camK;
  camera.lookAt(camLook.x, camLook.y, camLook.z);

  // Cập nhật HUD mỗi 100ms để không gây giật DOM
  hudTimer += dt;
  if (hudTimer >= 0.1) {
    hudTimer = 0;
    const pct = Math.max(0, Math.min(100, Math.round((Math.abs(sim.z) / Math.abs(currentLevel.finishZ)) * 100)));
    progressFill.style.width = `${pct}%`;
    progressPct.textContent = `${pct}%`;
    timerPlaque.textContent = formatTimer(sim.elapsedMs);
    fallPlaque.textContent = `💀 ${sim.falls}`;
  }

  if (sim.bannerTimer > 0) {
    sim.bannerTimer -= dt;
    if (sim.bannerTimer <= 0) {
      centerBanner.classList.add('hidden');
    }
  }
}

let lastTime = performance.now();
let netTimer = 0;

function startSelectedGame(room) {
  roomData = room;
  activeGameType = room.gameType || 'log';
  lobbyScreen.classList.remove('active');
  gameScreen.classList.add('active');
  gameModal.classList.add('hidden');

  initThree();

  const pNames = [
    (room.players[0] && room.players[0].name) || 'Người chơi 1',
    (room.players[1] && room.players[1].name) || 'Người chơi 2'
  ];

  if (activeGameType === 'glass') {
    clearWorldGroup();
    logControlsEl.classList.add('hidden');
    glassControlsEl.classList.remove('hidden');
    glassRoleBadge.textContent = mySlot === 0 ? 'Bạn đội Mũ Xanh 👷‍♂️' : 'Bạn đội Mũ Cam 👷';
    levelNameLabel.textContent = '🪟 Ship Tấm Kính 3D';
    if (logGroup) logGroup.visible = false;

    glassEngine = new GlassGameEngine({
      scene,
      worldGroup,
      showBanner,
      soundFX: window.SoundFX,
      playerNames: pNames,
      mySlot,
      levelIndex: room.levelIndex || 0,
      onVictory: (stats) => socket.emit('courseVictory', stats),
      onGlassBroken: (info) => socket.emit('glassBroken', info)
    });
    levelNameLabel.textContent = glassEngine.level.name;
    glassEngine.init();
  } else {
    logControlsEl.classList.remove('hidden');
    glassControlsEl.classList.add('hidden');
    roleBadge.textContent = mySlot === 0 ? 'Bạn đứng bên TRÁI 🪵' : 'Bạn đứng bên PHẢI 🪵';
    if (logGroup) {
      logGroup.visible = true;
      setCharacterName(jackLeft, pNames[0], '#22c55e');
      setCharacterName(jackRight, pNames[1], '#38bdf8');
    }
    loadLevel3D(room.levelIndex || 0);
  }
}

function loop(now) {
  const dt = Math.min(0.04, (now - lastTime) / 1000);
  lastTime = now;

  if (gameActive && threeInitialized) {
    if (activeGameType === 'glass' && glassEngine) {
      // Cả 2 máy đều tự mô phỏng nhân vật của chính mình (0ms lag!)
      const myGIn = glassControls.getInput();
      glassEngine.updateLocal(dt, myGIn);

      netTimer += dt;
      if (netTimer >= 0.04) {
        netTimer = 0;
        socket.volatile.emit('worldState', glassEngine.getMySyncPacket());
      }

      const hud = glassEngine.animate(camera, dt);
      hudTimer += dt;
      if (hudTimer >= 0.1) {
        hudTimer = 0;
        progressFill.style.width = `${hud.pct}%`;
        progressPct.textContent = `${hud.pct}%`;
        timerPlaque.textContent = formatTimer(hud.elapsedMs);
        fallPlaque.textContent = `💥 ${hud.falls}`;
      }
      if (sim.bannerTimer > 0) {
        sim.bannerTimer -= dt;
        if (sim.bannerTimer <= 0) centerBanner.classList.add('hidden');
      }
    } else {
      if (mySlot === 0) {
        updateHostPhysics(dt);
        netTimer += dt;
        if (netTimer >= 0.04) {
          netTimer = 0;
          socket.volatile.emit('worldState', {
            x: +sim.x.toFixed(2),
            y: +sim.y.toFixed(2),
            z: +sim.z.toFixed(2),
            yaw: +sim.yaw.toFixed(3),
            vL: +sim.vL.toFixed(2),
            vR: +sim.vR.toFixed(2),
            inL: controls.getInput(),
            falls: sim.falls,
            elapsedMs: Math.round(sim.elapsedMs),
            ragdollTimer: +sim.ragdollTimer.toFixed(2),
            ragdollSpin: +sim.ragdollSpin.toFixed(2)
          });
        }
      } else {
        // Dead-Reckoning mượt 60fps: không bị giật lùi (rubber-banding) khi mạng có ping!
        const curIn = controls.getInput();
        const fric = currentLevel.friction || 6.5;
        const hostInL = targetLogSim ? (targetLogSim.inL || 0) : 0;
        sim.vL += (hostInL * 7.5 - sim.vL) * Math.min(1, dt * fric);
        sim.vR += (curIn * 7.5 - sim.vR) * Math.min(1, dt * fric);
        sim.elapsedMs += dt * 1000;

        if (sim.ragdollTimer <= 0) {
          const fwd = (sim.vL + sim.vR) * 0.5;
          const trn = (sim.vR - sim.vL) * 0.28;
          sim.yaw += trn * dt;
          sim.x += -Math.sin(sim.yaw) * fwd * dt;
          sim.z += -Math.cos(sim.yaw) * fwd * dt;
          sim.roll -= fwd * dt * 1.8;
          const gInfo = getGroundHeight(sim.z);
          if (gInfo) sim.y = gInfo.y + 0.55;
        }

        if (targetLogSim) {
          // Tự đẩy targetLogSim tiến theo vận tốc để không bị kéo giật lùi về quá khứ
          if (targetLogSim.ragdollTimer <= 0) {
            const tfwd = (targetLogSim.vL + targetLogSim.vR) * 0.5;
            const ttrn = (targetLogSim.vR - targetLogSim.vL) * 0.28;
            targetLogSim.yaw += ttrn * dt;
            targetLogSim.x += -Math.sin(targetLogSim.yaw) * tfwd * dt;
            targetLogSim.z += -Math.cos(targetLogSim.yaw) * tfwd * dt;
          }
          const justRespawned = sim.ragdollTimer > 0 && targetLogSim.ragdollTimer <= 0;
          const errDist = Math.hypot(targetLogSim.x - sim.x, targetLogSim.z - sim.z);
          if (errDist > 4.0 || justRespawned) {
            // Hồi sinh chính xác tại điểm Checkpoint
            sim.x = targetLogSim.x;
            sim.y = targetLogSim.y;
            sim.z = targetLogSim.z;
            sim.yaw = targetLogSim.yaw;
            sim.vL = 0;
            sim.vR = 0;
          } else {
            // Hiệu chỉnh mượt & giữ 2 điện thoại luôn đồng nhất vị trí + đồng hồ chướng ngại vật!
            const k = 1 - Math.exp(-8 * dt);
            sim.x += (targetLogSim.x - sim.x) * k;
            sim.y += (targetLogSim.y - sim.y) * k;
            sim.z += (targetLogSim.z - sim.z) * k;
            sim.yaw += (targetLogSim.yaw - sim.yaw) * k;
          }
          // Đồng bộ đồng hồ elapsedMs từ máy chủ (Slot 0) để cầu trượt & bẫy gai khớp 100% giữa 2 máy!
          if (targetLogSim.elapsedMs !== undefined) {
            const timeDiff = targetLogSim.elapsedMs - sim.elapsedMs;
            if (Math.abs(timeDiff) > 120) {
              sim.elapsedMs = targetLogSim.elapsedMs;
            } else {
              sim.elapsedMs += timeDiff * Math.min(1, dt * 8);
            }
          }
          sim.falls = targetLogSim.falls;
          sim.ragdollTimer = targetLogSim.ragdollTimer;
          sim.ragdollSpin = targetLogSim.ragdollSpin;
        }
        netTimer += dt;
        if (curIn !== lastSentLogIn || netTimer >= 0.04) {
          netTimer = 0;
          lastSentLogIn = curIn;
          socket.volatile.emit('playerInput', curIn);
        }
      }

      animateVisuals(dt);
    }
    renderer.render(scene, camera);
  }

  requestAnimationFrame(loop);
}

// ============ SOCKET GAME EVENTS ============
socket.on('connect', () => {
  if (connStatus) {
    connStatus.textContent = '🟢 Đã kết nối server! Sẵn sàng tạo/vào phòng';
    connStatus.style.color = '#86efac';
  }
  if (roomData && roomData.code) {
    socket.emit('rejoinRoom', { code: roomData.code, token: myToken }, (res) => {
      if (res && res.ok) {
        mySlot = res.slot;
        updateWaitingRoom(res.room);
      }
    });
  }
});

socket.on('disconnect', () => {
  if (connStatus) {
    connStatus.textContent = '🔴 Mất kết nối, đang tự nối lại...';
    connStatus.style.color = '#fca5a5';
  }
});

socket.on('roomUpdated', (room) => updateWaitingRoom(room));

socket.on('gameStarted', (room) => {
  startSelectedGame(room);
  if (!gameActive) {
    gameActive = true;
    lastTime = performance.now();
    requestAnimationFrame(loop);
  }
});

socket.on('courseRestarted', (room) => {
  startSelectedGame(room || roomData);
});

socket.on('partnerInput', (val) => {
  if (activeGameType === 'glass' && typeof val === 'object') {
    partnerGlassInput = {
      x: val.x || 0,
      z: val.z || 0,
      jump: partnerGlassInput.jump || !!val.jump
    };
  } else {
    partnerInput = val;
  }
});

socket.on('worldState', (st) => {
  if (activeGameType === 'glass' && glassEngine) {
    glassEngine.receivePartnerPacket(st);
    return;
  }
  if (mySlot === 0) return;
  if (st.falls > sim.falls) {
    window.SoundFX.squish();
    showBanner('UI DỒI ÔI!! 🤣', 'Hồi sinh tại Checkpoint...');
  }
  if (!targetLogSim) Object.assign(sim, st);
  targetLogSim = st;
});

socket.on('glassBroken', ({ reason, checkpointIdx }) => {
  if (activeGameType === 'glass' && glassEngine) {
    glassEngine._breakGlass(reason, true, checkpointIdx);
  }
});

socket.on('emoteReceived', ({ slot, emoji, text }) => {
  const p = roomData && roomData.players[slot];
  const name = p ? p.name : `Tiều phu ${slot + 1}`;
  const div = document.createElement('div');
  div.className = 'float-bubble';
  div.textContent = `${name}: ${emoji} ${text}`;
  floatingEmotes.appendChild(div);
  setTimeout(() => div.remove(), 2500);
});

socket.on('courseVictory', ({ levelIndex, elapsedMs, falls }) => {
  if (activeGameType === 'glass') {
    const isFinalGlass = (levelIndex || 0) >= 11;
    modalEmoji.textContent = isFinalGlass ? '👑🪟' : '🪟🏆';
    modalTitle.textContent = isFinalGlass
      ? 'PHÁ ĐẢO TOÀN BỘ 12 MÀN SHIP KÍNH!!'
      : `SHIP KÍNH MÀN ${(levelIndex || 0) + 1}/12 THÀNH CÔNG!!`;
    modalDesc.textContent = `Thời gian: ${formatTimer(elapsedMs)} • Số lần vỡ kính: ${falls} lần!`;
    modalActionBtn.textContent = isFinalGlass ? '🔄 Chơi Lại Từ Màn 1' : '➡️ Sang Màn Tiếp Theo';
    modalActionBtn.onclick = () => socket.emit('nextLevel');
    gameModal.classList.remove('hidden');
    return;
  }

  const isFinal = (levelIndex || 0) >= LEVELS_3D.length - 1;
  modalEmoji.textContent = isFinal ? '👑🏆' : '🎉🪵';
  modalTitle.textContent = isFinal
    ? 'PHÁ ĐẢO TOÀN BỘ 16 MÀN!!'
    : `QUA MÀN ${(levelIndex || 0) + 1}/16 RỒI!!`;
  modalDesc.textContent = `Thời gian: ${formatTimer(elapsedMs)} • Số lần bay màu: ${falls} lần!`;
  if (isFinal) {
    modalActionBtn.textContent = '🔄 Chơi Lại Từ Màn 1';
    modalActionBtn.onclick = () => socket.emit('nextLevel');
  } else {
    modalActionBtn.textContent = '➡️ Sang Màn Tiếp Theo';
    modalActionBtn.onclick = () => socket.emit('nextLevel');
  }
  gameModal.classList.remove('hidden');
});

socket.on('partnerDisconnected', (room) => {
  gameModal.classList.remove('hidden');
  modalEmoji.textContent = '😢';
  modalTitle.textContent = 'Đồng đội rớt mạng rồi!';
  modalDesc.textContent = 'Khúc gỗ không thể tự lăn một mình! Quay lại sảnh chờ để rủ bạn vào lại nhé.';
  modalActionBtn.textContent = '🏠 Về Sảnh Chờ';
  modalActionBtn.onclick = () => {
    gameModal.classList.add('hidden');
    gameScreen.classList.remove('active');
    lobbyScreen.classList.add('active');
    mySlot = 0;
    updateWaitingRoom(room);
  };
});
