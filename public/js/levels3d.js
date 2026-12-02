/**
 * 16 màn chơi 3D chia làm 4 Chương địa hình cho "Lăn Khúc Gỗ 3D - Log Riders VN".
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

const LEVEL_NAMES = [
  'Rừng Thông Khởi Động',
  'Con Dốc Hai Cầu',
  'Điệu Nhảy Bẫy Gai',
  'Trùm Rừng Thông',
  'Gió Lốc Hẻm Núi',
  'Đèo Đá Cheo Leo',
  'Thung Lũng Gai Nhọn',
  'Đỉnh Hoàng Hôn',
  'Sân Trượt Băng Giá',
  'Cầu Băng Mỏng Manh',
  'Bão Tuyết Bẫy Gai',
  'Vua Băng Giá',
  'Cửa Ngục Dung Nham',
  'Mưa Gai Lửa Đỏ',
  'Cầu Đá Nghẹt Thở',
  'Đỉnh Cao Tử Thần'
];

function buildLevelConfig(idx) {
  const chapter = Math.floor(idx / 4); // 0..3
  const stage = idx % 4; // 0..3
  const biome = BIOMES[chapter];

  const segments = [];
  const checkpoints = [{ z: 0, y: 0 }];
  const swingers = [];

  let curZ = 6;
  let curY = 0;
  const pathHalfW = Math.max(3.9, 5.4 - idx * 0.08);
  const railHalfW = Math.max(1.26, 1.42 - idx * 0.008);

  // Số cụm chướng ngại vật tăng dần theo màn
  const bridgeCount = stage >= 2 || chapter >= 2 ? 2 : 1;
  const totalSwingers = Math.min(5, 1 + Math.floor(idx / 3));

  // Đoạn khởi đầu
  const startLen = 30;
  segments.push({ zStart: curZ, zEnd: curZ - startLen, yStart: curY, yEnd: curY + 1.8, type: 'wide', halfWidth: pathHalfW });
  curZ -= startLen;
  curY += 1.8;

  // Các cặp cầu gỗ hẹp + bãi bẫy gai đung đưa
  for (let b = 0; b < bridgeCount; b++) {
    const railLen = 32 + stage * 4 + chapter * 3;
    const railRise = 2.0 + stage * 0.25;
    segments.push({ zStart: curZ, zEnd: curZ - railLen, yStart: curY, yEnd: curY + railRise, type: 'rails', halfWidth: railHalfW });
    curZ -= railLen;
    curY += railRise;

    // Bãi Checkpoint
    const cpLen = 12;
    segments.push({ zStart: curZ, zEnd: curZ - cpLen, yStart: curY, yEnd: curY, type: 'wide', halfWidth: pathHalfW, checkpoint: b + 1 });
    checkpoints.push({ z: curZ - 6, y: curY });
    curZ -= cpLen;

    // Đoạn đường có bẫy khúc gỗ gai
    const swCountHere = b === 0 ? Math.ceil(totalSwingers / bridgeCount) : Math.floor(totalSwingers / bridgeCount);
    const trapZoneLen = Math.max(24, swCountHere * 16 + 10);
    const trapRise = 1.6;
    segments.push({ zStart: curZ, zEnd: curZ - trapZoneLen, yStart: curY, yEnd: curY + trapRise, type: 'wide', halfWidth: Math.max(3.8, pathHalfW - 0.3) });

    for (let s = 0; s < swCountHere; s++) {
      const ratio = (s + 0.5) / swCountHere;
      const sz = curZ - trapZoneLen * ratio;
      const sy = curY + trapRise * ratio;
      swingers.push({
        z: Math.round(sz),
        pivotY: sy + 6.3,
        length: 5.2,
        speed: 1.85 + idx * 0.07 + (s % 2) * 0.25,
        phase: s * 1.65 + chapter
      });
    }

    curZ -= trapZoneLen;
    curY += trapRise;
  }

  // Cầu gỗ cuối cho các màn từ Màn 6 trở đi
  if (idx >= 5 && stage === 3) {
    const finalRailLen = 30;
    segments.push({ zStart: curZ, zEnd: curZ - finalRailLen, yStart: curY, yEnd: curY + 2.0, type: 'rails', halfWidth: railHalfW });
    curZ -= finalRailLen;
    curY += 2.0;
  }

  // Sân Đích
  const finishZ = curZ - 10;
  segments.push({ zStart: curZ, zEnd: curZ - 26, yStart: curY, yEnd: curY, type: 'wide', halfWidth: 5.8 });

  return {
    id: idx,
    name: `Màn ${idx + 1}/16: ${LEVEL_NAMES[idx]} ${biome.tag}`,
    ...biome,
    finishZ,
    segments,
    checkpoints,
    swingers
  };
}

export const LEVELS_3D = Array.from({ length: 16 }, (_, i) => buildLevelConfig(i));
