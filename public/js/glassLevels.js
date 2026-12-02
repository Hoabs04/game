/**
 * 12 màn chơi 3D cho "Ship Tấm Kính 3D (Carry The Glass VN)" qua 4 vùng biển đảo.
 */
const GLASS_BIOMES = [
  {
    tag: '🌊',
    skyTop: 0x0284c7, skyMid: 0x38bdf8, skyHorizon: 0xfef08a,
    fogColor: 0xbae6fd, sunColor: 0xfff3a1,
    oceanColor: 0x0ea5e9, oceanEmissive: 0x0369a1,
    platColor: 0x2563eb, rampColor: 0xe11d48
  },
  {
    tag: '🌇',
    skyTop: 0x7c2d12, skyMid: 0xf97316, skyHorizon: 0xfef08a,
    fogColor: 0xfdba74, sunColor: 0xffedd5,
    oceanColor: 0x0284c7, oceanEmissive: 0x075985,
    platColor: 0x4f46e5, rampColor: 0xdc2626
  },
  {
    tag: '🌙',
    skyTop: 0x0f172a, skyMid: 0x1e3a8a, skyHorizon: 0x6366f1,
    fogColor: 0x312e81, sunColor: 0xe0e7ff,
    oceanColor: 0x1d4ed8, oceanEmissive: 0x1e1b4b,
    platColor: 0x0ea5e9, rampColor: 0xf43f5e
  },
  {
    tag: '🌋',
    skyTop: 0x180505, skyMid: 0x7f1d1d, skyHorizon: 0xf97316,
    fogColor: 0x991b1b, sunColor: 0xfbbf24,
    oceanColor: 0xff4500, oceanEmissive: 0xdc2626,
    platColor: 0x52525b, rampColor: 0xf59e0b
  }
];

const GLASS_NAMES = [
  'Bến Cảng Khởi Đầu',
  'Băng Chuyền Nhiệt Đới',
  'Cú Nhảy Vượt Sóng',
  'Cảng Biển Hoàng Hôn',
  'Đảo Chiều Băng Chuyền',
  'Dốc Đỏ Liên Hoàn',
  'Đêm Đèn Hải Đăng',
  'Cầu Kính Ánh Trăng',
  'Mê Cung Ống Trụ',
  'Vịnh Dung Nham Đỏ',
  'Băng Chuyền Siêu Tốc',
  'Thử Thách Giao Kính Cuối'
];

function buildGlassLevel(idx) {
  const chapter = Math.floor(idx / 3); // 0..3
  const stage = idx % 3; // 0..2
  const biome = GLASS_BIOMES[chapter];

  const platforms = [];
  const checkpoints = [{ x: 0, y: 2.0, z: 0 }];
  const drums = [];

  let curZ = 6;
  let curY = 2.0;
  const baseW = Math.max(3.1, 4.5 - idx * 0.1);
  const gapSize = Math.min(5.2, 3.6 + idx * 0.12);
  const convPush = 1.6 + idx * 0.16;

  // Bến khởi đầu
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 20, yStart: curY, yEnd: curY, halfW: baseW, type: 'blue' });
  curZ -= 20 + gapSize;

  // Cụm 1: Băng chuyền + Ống trụ lăn
  const convCount = 1 + (stage >= 1 ? 1 : 0) + (chapter >= 2 ? 1 : 0);
  for (let c = 0; c < convCount; c++) {
    const len = 18;
    const pushDir = c % 2 === 0 ? 1 : -1;
    platforms.push({
      x: 0, zStart: curZ, zEnd: curZ - len,
      yStart: curY, yEnd: curY,
      halfW: Math.max(3.0, baseW - 0.3),
      type: 'conveyor',
      pushX: pushDir * convPush
    });
    drums.push({
      z: curZ - len / 2,
      y: curY + 0.6,
      speed: 2.0 + idx * 0.12 + c * 0.2,
      range: Math.max(2.4, baseW - 0.8),
      phase: c * 1.9 + idx
    });
    curZ -= len + 3.2;
  }

  // Checkpoint 1
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: 4.6, type: 'blue', checkpoint: 1 });
  checkpoints.push({ x: 0, y: curY, z: curZ - 6 });
  curZ -= 14;

  // Cụm 2: Dốc đỏ nhảy xa qua khe biển
  const rampCount = 1 + (stage === 2 || chapter >= 1 ? 1 : 0);
  for (let r = 0; r < rampCount; r++) {
    const rLen = 15;
    const rise = 2.2;
    platforms.push({
      x: 0, zStart: curZ, zEnd: curZ - rLen,
      yStart: curY, yEnd: curY + rise,
      halfW: Math.max(2.9, baseW - 0.4),
      type: 'ramp'
    });
    curY += rise - 0.8;
    curZ -= rLen + gapSize + 0.8;
  }

  // Checkpoint 2
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: 4.6, type: 'blue', checkpoint: 2 });
  checkpoints.push({ x: 0, y: curY, z: curZ - 6 });
  curZ -= 14;

  // Cầu hẹp về Tháp Hải Đăng
  const bridgeLen = 26 + stage * 5;
  platforms.push({
    x: 0, zStart: curZ, zEnd: curZ - bridgeLen,
    yStart: curY, yEnd: curY + 1.4,
    halfW: Math.max(2.3, 3.0 - idx * 0.05),
    type: 'blue'
  });
  if (idx >= 3) {
    drums.push({
      z: curZ - bridgeLen / 2,
      y: curY + 1.3,
      speed: 2.3 + idx * 0.1,
      range: 2.2,
      phase: idx * 1.3
    });
  }
  curY += 1.4;
  curZ -= bridgeLen + 2.5;

  // Đảo Đích Hải Đăng
  const finishZ = curZ - 8;
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 22, yStart: curY, yEnd: curY, halfW: 6.0, type: 'finish' });

  return {
    id: idx,
    name: `Kính ${idx + 1}/12: ${GLASS_NAMES[idx]} ${biome.tag}`,
    ...biome,
    finishZ,
    finishY: curY,
    platforms,
    checkpoints,
    drums
  };
}

export const GLASS_LEVELS = Array.from({ length: 12 }, (_, i) => buildGlassLevel(i));
