/**
 * 16 màn chơi 3D với các cơ chế & chướng ngại vật riêng biệt cho "Lăn Khúc Gỗ 3D":
 * - Cầu 2 thanh gỗ hẹp (rails)
 * - Bẫy khúc gỗ gai đung đưa (swingers)
 * - Đá lăn từ trên dốc xuống (boulders)
 * - Vùng gió lốc đẩy ngang (windZones)
 * - Đệm tăng tốc bất ngờ (boostPads)
 * - Cầu di chuyển ngang qua vực (movingBridges)
 */
const BIOMES = [
  {
    tag: '🌲',
    skyTop: 0x1e90ff, skyMid: 0x7dd3fc, skyHorizon: 0xffe5b4,
    fogColor: 0xb6e3ff, sunColor: 0xfff3a1,
    groundColor: 0x4ca64c, dirtColor: 0x7c5333, railColor: 0x9c6631,
    treeColor: 0x246b35, riverColor: 0x0ea5e9, riverEmissive: 0x0369a1,
    friction: 6.8
  },
  {
    tag: '🌅',
    skyTop: 0x7c2d12, skyMid: 0xf97316, skyHorizon: 0xfef08a,
    fogColor: 0xfdba74, sunColor: 0xffedd5,
    groundColor: 0xd97706, dirtColor: 0x92400e, railColor: 0x78350f,
    treeColor: 0x65a30d, riverColor: 0x0284c7, riverEmissive: 0x075985,
    friction: 6.4
  },
  {
    tag: '❄️',
    skyTop: 0x1d4ed8, skyMid: 0x93c5fd, skyHorizon: 0xf0f9ff,
    fogColor: 0xe0f2fe, sunColor: 0xffffff,
    groundColor: 0xe2e8f0, dirtColor: 0x64748b, railColor: 0x38bdf8,
    treeColor: 0x0f766e, riverColor: 0x7dd3fc, riverEmissive: 0x0284c7,
    friction: 2.7
  },
  {
    tag: '🌋',
    skyTop: 0x180505, skyMid: 0x7f1d1d, skyHorizon: 0xf97316,
    fogColor: 0x991b1b, sunColor: 0xfbbf24,
    groundColor: 0x3f3f46, dirtColor: 0x18181b, railColor: 0x9a3412,
    treeColor: 0x451a03, riverColor: 0xff4500, riverEmissive: 0xdc2626,
    friction: 6.0
  }
];

const LEVEL_META = [
  { name: 'Rừng Thông Khởi Động', mech: 'Cầu gỗ & Bẫy gai cơ bản' },
  { name: 'Khu Rừng Nấm Nảy', mech: '🍄 Nấm cao su nảy tưng tưng — né hoặc va cho vui!' },
  { name: 'Đường Tăng Tốc', mech: '⚡ Đệm tăng tốc bất ngờ!' },
  { name: 'Trùm Rừng Thông', mech: '🍄 Nấm nảy + 🌵 Bẫy gai' },
  { name: 'Gió Lốc Hẻm Núi', mech: '💨 Vùng gió ngang đẩy lệch gỗ!' },
  { name: 'Cầu Trượt Ngang', mech: '🚧 Cầu di chuyển qua khe đá!' },
  { name: 'Thung Lũng Nấm Gió', mech: '🍄 Nấm nảy + 💨 Gió lốc' },
  { name: 'Đỉnh Hoàng Hôn', mech: '⚡ Tăng tốc + 🚧 Cầu trượt + 🌵 Gai' },
  { name: 'Sân Trượt Băng Giá', mech: '❄️ Băng siêu trơn + ⚡ Tăng tốc!' },
  { name: 'Cầu Băng Di Động', mech: '🚧 Cầu băng trượt ngang!' },
  { name: 'Bão Tuyết Gió Lốc', mech: '💨 Bão tuyết đẩy ngang cực mạnh!' },
  { name: 'Vua Băng Giá', mech: '❄️ Trơn + 🚧 Cầu trượt + 🍄 Nấm băng' },
  { name: 'Cửa Ngục Dung Nham', mech: '🌋 Đệm tăng tốc qua vực lửa!' },
  { name: 'Vườn Nấm Lửa', mech: '🍄 Nấm lửa nảy + 🌵 Bẫy gai' },
  { name: 'Cầu Lửa Di Động', mech: '🚧 Cầu di chuyển + 💨 Gió nóng' },
  { name: 'Đỉnh Cao Tử Thần', mech: '🔥 TỔNG HỢP TẤT CẢ CƠ CHẾ!' }
];

function buildLevelConfig(idx) {
  const chapter = Math.floor(idx / 4); // 0..3
  const stage = idx % 4; // 0..3
  const biome = BIOMES[chapter];
  const meta = LEVEL_META[idx];

  const segments = [];
  const checkpoints = [{ z: 0, y: 0 }];
  const swingers = [];
  const bumpers = [];
  const windZones = [];
  const boostPads = [];

  let curZ = 6;
  let curY = 0;
  const pathHalfW = Math.max(4.0, 5.4 - idx * 0.07);
  const railHalfW = Math.max(1.28, 1.42 - idx * 0.007);

  // Đoạn khởi đầu
  const startLen = 28;
  segments.push({ zStart: curZ, zEnd: curZ - startLen, yStart: curY, yEnd: curY + 1.6, type: 'wide', halfWidth: pathHalfW });

  // Thêm đệm tăng tốc ở các màn có cơ chế tăng tốc (2, 7, 8, 12, 15)
  if ([2, 7, 8, 12, 15].includes(idx)) {
    boostPads.push({ z: curZ - 16, y: curY + 0.9, w: 3.4, len: 5.5, power: 13.5 });
  }

  curZ -= startLen;
  curY += 1.6;

  // Chặng 1: Cầu hẹp HOẶC Cầu di chuyển ngang (màn 5, 7, 9, 11, 14, 15)
  const hasMovingBridge1 = [5, 7, 9, 11, 14, 15].includes(idx);
  const bridge1Len = 32 + stage * 3;
  if (hasMovingBridge1) {
    segments.push({
      zStart: curZ, zEnd: curZ - bridge1Len,
      yStart: curY, yEnd: curY + 1.8,
      type: 'moving', halfWidth: 2.5,
      moveRange: 2.8, moveSpeed: 1.1 + chapter * 0.2, movePhase: idx
    });
  } else {
    segments.push({
      zStart: curZ, zEnd: curZ - bridge1Len,
      yStart: curY, yEnd: curY + 2.0,
      type: 'rails', halfWidth: railHalfW
    });
  }
  curZ -= bridge1Len;
  curY += hasMovingBridge1 ? 1.8 : 2.0;

  // Checkpoint 1
  segments.push({ zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, type: 'wide', halfWidth: pathHalfW, checkpoint: 1 });
  checkpoints.push({ z: curZ - 6, y: curY });
  curZ -= 12;

  // Chặng 2: Khu vực chướng ngại vật đặc trưng theo màn
  const arenaLen = 46 + stage * 5;
  const arenaStartZ = curZ;
  const arenaEndZ = curZ - arenaLen;
  segments.push({ zStart: arenaStartZ, zEnd: arenaEndZ, yStart: curY, yEnd: curY + 2.4, type: 'wide', halfWidth: Math.max(3.9, pathHalfW - 0.2) });

  // 1) Bẫy Nấm Nảy vui nhộn (thay cho đá lăn quá khó!)
  if ([1, 3, 6, 11, 13, 15].includes(idx)) {
    const mCount = idx >= 11 ? 4 : 3;
    for (let b = 0; b < mCount; b++) {
      const ratio = (b + 0.5) / mCount;
      bumpers.push({
        x: (b % 2 === 0 ? -1.8 : 1.8),
        z: Math.round(arenaStartZ - arenaLen * ratio),
        y: curY + 2.4 * ratio,
        radius: 1.05
      });
    }
  }

  // 2) Vùng gió lốc đẩy ngang (màn 4, 6, 10, 14, 15)
  if ([4, 6, 10, 14, 15].includes(idx)) {
    windZones.push({
      zStart: arenaStartZ - 4,
      zEnd: arenaEndZ + 4,
      forceX: (idx % 2 === 0 ? 1 : -1) * (2.6 + chapter * 0.45)
    });
  }

  // 3) Bẫy khúc gỗ gai đung đưa (màn 0, 3, 7, 10, 13, 15)
  if ([0, 2, 3, 4, 7, 8, 10, 12, 13, 15].includes(idx)) {
    const swCount = idx >= 12 ? 3 : idx >= 6 ? 2 : 1;
    for (let s = 0; s < swCount; s++) {
      const ratio = (s + 0.5) / swCount;
      swingers.push({
        z: Math.round(arenaStartZ - arenaLen * ratio),
        pivotY: curY + 2.4 * ratio + 6.3,
        length: 5.2,
        speed: 1.9 + idx * 0.06 + (s % 2) * 0.25,
        phase: s * 1.8 + chapter
      });
    }
  }

  // 4) Đệm tăng tốc thứ 2 trong chặng 2
  if ([2, 8, 12, 15].includes(idx)) {
    boostPads.push({ z: arenaStartZ - arenaLen * 0.5, y: curY + 1.2, w: 3.2, len: 5.0, power: 14.0 });
  }

  curZ = arenaEndZ;
  curY += 2.4;

  // Chặng 3 (từ màn 4 trở lên): thêm 1 cầu cuối trước đích
  if (idx >= 4) {
    segments.push({ zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, type: 'wide', halfWidth: pathHalfW, checkpoint: 2 });
    checkpoints.push({ z: curZ - 6, y: curY });
    curZ -= 12;

    const finalBridgeLen = 30;
    const finalMoving = idx % 2 === 1;
    if (finalMoving) {
      segments.push({
        zStart: curZ, zEnd: curZ - finalBridgeLen,
        yStart: curY, yEnd: curY + 1.6,
        type: 'moving', halfWidth: 2.4,
        moveRange: 3.0, moveSpeed: 1.35 + chapter * 0.15, movePhase: idx + 2
      });
    } else {
      segments.push({
        zStart: curZ, zEnd: curZ - finalBridgeLen,
        yStart: curY, yEnd: curY + 1.8,
        type: 'rails', halfWidth: railHalfW
      });
    }
    curZ -= finalBridgeLen;
    curY += finalMoving ? 1.6 : 1.8;
  }

  // Sân Đích
  const finishZ = curZ - 10;
  segments.push({ zStart: curZ, zEnd: curZ - 26, yStart: curY, yEnd: curY, type: 'wide', halfWidth: 5.8 });

  return {
    id: idx,
    name: `Màn ${idx + 1}/16: ${meta.name} ${biome.tag}`,
    hint: meta.mech,
    ...biome,
    finishZ,
    segments,
    checkpoints,
    swingers,
    bumpers,
    windZones,
    boostPads
  };
}

export const LEVELS_3D = Array.from({ length: 16 }, (_, i) => buildLevelConfig(i));
