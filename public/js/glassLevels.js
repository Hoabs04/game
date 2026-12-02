/**
 * 12 màn chơi 3D với các cơ chế & chướng ngại vật riêng biệt cho "Ship Tấm Kính 3D":
 * - Băng chuyền đẩy ngang (conveyor) & Ống trụ lăn (drums)
 * - Dốc đỏ nhảy xa (ramp)
 * - Sàn di chuyển ngang qua biển (moving)
 * - Thanh quét xoay 360° kiểu Fall Guys (spinners)
 * - Đệm nhún lò xo bật cao lên tầng trên (trampoline)
 * - Sàn kính tàng hình theo nhịp (blink)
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

const GLASS_META = [
  { name: 'Bến Cảng Khởi Đầu', hint: 'Nhảy qua khe biển & né ống trụ!' },
  { name: 'Băng Chuyền Nhiệt Đới', hint: '🔄 Thanh quét xoay 360° — nhảy qua cùng lúc!' },
  { name: 'Đệm Lò Xo Vượt Sóng', hint: '⚡ Dẫm đệm lò xo tím để bật lên tầng cao!' },
  { name: 'Cảng Biển Hoàng Hôn', hint: '🏗️ Sàn vàng di chuyển ngang qua khe biển!' },
  { name: 'Đảo Chiều Băng Chuyền', hint: '🔄 Thanh quét xoay + Băng chuyền ngược chiều!' },
  { name: 'Dốc Đỏ Liên Hoàn', hint: '⚡ Lò xo bật cao + Dốc đỏ nhảy xa!' },
  { name: 'Đêm Đèn Hải Đăng', hint: '✨ Sàn kính tàng hình theo nhịp — canh giờ chạy!' },
  { name: 'Cầu Kính Ánh Trăng', hint: '🏗️ Sàn di chuyển + 🔄 Thanh quét xoay!' },
  { name: 'Mê Cung Ống Trụ', hint: '✨ Sàn ẩn + Ống trụ lăn tốc độ cao!' },
  { name: 'Vịnh Dung Nham Đỏ', hint: '⚡ Lò xo qua hồ dung nham + Sàn di chuyển!' },
  { name: 'Băng Chuyền Siêu Tốc', hint: '🔄 Thanh quét đôi + Băng chuyền siêu tốc!' },
  { name: 'Thử Thách Giao Kính Cuối', hint: '🔥 TỔNG HỢP TẤT CẢ BẪY SHIP KÍNH!' }
];

function buildGlassLevel(idx) {
  const chapter = Math.floor(idx / 3); // 0..3
  const stage = idx % 3; // 0..2
  const biome = GLASS_BIOMES[chapter];
  const meta = GLASS_META[idx];

  const platforms = [];
  const checkpoints = [{ x: 0, y: 2.0, z: 0 }];
  const drums = [];
  const spinners = [];

  let curZ = 6;
  let curY = 2.0;
  const baseW = Math.max(3.2, 4.5 - idx * 0.08);
  const gapSize = Math.min(4.8, 3.6 + idx * 0.08);

  // Bến khởi đầu
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 18, yStart: curY, yEnd: curY, halfW: baseW, type: 'blue' });
  curZ -= 18 + gapSize;

  // Chặng 1: Chọn cơ chế theo màn
  if ([2, 5, 9, 11].includes(idx)) {
    // Cơ chế ĐỆM LÒ XO bật lên tầng cao!
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: baseW, type: 'trampoline' });
    curZ -= 12 + 4.5;
    curY += 3.8; // Tầng trên cao hơn hẳn!
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 18, yStart: curY, yEnd: curY, halfW: baseW, type: 'blue' });
    curZ -= 18 + 3.2;
  } else if ([3, 7, 11].includes(idx)) {
    // Cơ chế SÀN DI CHUYỂN NGANG
    platforms.push({
      x: 0, zStart: curZ, zEnd: curZ - 14, yStart: curY, yEnd: curY,
      halfW: 3.1, type: 'moving', moveRange: 3.4, moveSpeed: 1.2 + chapter * 0.2, movePhase: idx
    });
    curZ -= 14 + 3.6;
    platforms.push({
      x: 0, zStart: curZ, zEnd: curZ - 14, yStart: curY, yEnd: curY,
      halfW: 3.1, type: 'moving', moveRange: 3.4, moveSpeed: 1.3 + chapter * 0.2, movePhase: idx + Math.PI
    });
    curZ -= 14 + 3.2;
  } else {
    // Băng chuyền + Ống trụ lăn
    const push = 1.7 + idx * 0.14;
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 20, yStart: curY, yEnd: curY, halfW: baseW - 0.2, type: 'conveyor', pushX: push });
    drums.push({ z: curZ - 10, y: curY + 0.6, speed: 2.1 + idx * 0.1, range: 2.8, phase: idx });
    curZ -= 20 + 3.2;
  }

  // Checkpoint 1
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: 4.6, type: 'blue', checkpoint: 1 });
  checkpoints.push({ x: 0, y: curY, z: curZ - 6 });
  curZ -= 15;

  // Chặng 2: Thanh quét xoay 360° HOẶC Sàn tàng hình theo nhịp HOẶC Dốc đỏ
  if ([1, 4, 7, 10, 11].includes(idx)) {
    // Sàn đấu Thanh Quét Xoay 360°
    const spinPlatLen = 24;
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - spinPlatLen, yStart: curY, yEnd: curY, halfW: 4.4, type: 'blue' });
    spinners.push({
      x: 0, y: curY + 0.45, z: curZ - 12,
      radius: 4.2, speed: 1.65 + chapter * 0.28, phase: idx
    });
    curZ -= spinPlatLen + 3.4;
  }

  if ([6, 8, 11].includes(idx)) {
    // 2 Sàn kính tàng hình theo nhịp!
    for (let b = 0; b < 2; b++) {
      platforms.push({
        x: 0, zStart: curZ, zEnd: curZ - 13, yStart: curY, yEnd: curY,
        halfW: 3.4, type: 'blink', period: 4.8, phase: b * 2.2
      });
      curZ -= 13 + 3.2;
    }
  } else {
    // Dốc đỏ nhảy xa
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 15, yStart: curY, yEnd: curY + 2.2, halfW: 3.6, type: 'ramp' });
    curY += 1.4;
    curZ -= 15 + gapSize + 0.6;
  }

  // Checkpoint 2
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: 4.6, type: 'blue', checkpoint: 2 });
  checkpoints.push({ x: 0, y: curY, z: curZ - 6 });
  curZ -= 15;

  // Chặng 3 (mở rộng map dài gấp đôi!): Kết hợp đa dạng chướng ngại vật
  if (idx % 3 === 0) {
    // Băng chuyền đôi ngược chiều + 2 ống trụ lăn
    const push = 1.9 + idx * 0.12;
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 20, yStart: curY, yEnd: curY, halfW: baseW - 0.2, type: 'conveyor', pushX: push });
    drums.push({ z: curZ - 10, y: curY + 0.6, speed: 2.2 + idx * 0.08, range: 2.8, phase: idx + 1 });
    curZ -= 20 + 3.4;
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 20, yStart: curY, yEnd: curY, halfW: baseW - 0.2, type: 'conveyor', pushX: -push });
    drums.push({ z: curZ - 10, y: curY + 0.6, speed: 2.4 + idx * 0.08, range: 2.8, phase: idx + 3 });
    curZ -= 20 + 3.4;
  } else if (idx % 3 === 1) {
    // Sàn di chuyển ngang + Sàn thanh quét xoay
    platforms.push({
      x: 0, zStart: curZ, zEnd: curZ - 15, yStart: curY, yEnd: curY,
      halfW: 3.1, type: 'moving', moveRange: 3.3, moveSpeed: 1.3 + chapter * 0.15, movePhase: idx + 1.5
    });
    curZ -= 15 + 3.6;
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 22, yStart: curY, yEnd: curY, halfW: 4.2, type: 'blue' });
    spinners.push({ x: 0, y: curY + 0.45, z: curZ - 11, radius: 4.0, speed: 1.85 + chapter * 0.25, phase: idx + 2 });
    curZ -= 22 + 3.4;
  } else {
    // Đệm lò xo bật cao + 2 Sàn kính tàng hình
    platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: baseW, type: 'trampoline' });
    curZ -= 12 + 4.4;
    curY += 3.6;
    for (let b = 0; b < 2; b++) {
      platforms.push({
        x: 0, zStart: curZ, zEnd: curZ - 13, yStart: curY, yEnd: curY,
        halfW: 3.4, type: 'blink', period: 4.8, phase: b * 2.1 + 1
      });
      curZ -= 13 + 3.2;
    }
  }

  // Checkpoint 3
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 12, yStart: curY, yEnd: curY, halfW: 4.6, type: 'blue', checkpoint: 3 });
  checkpoints.push({ x: 0, y: curY, z: curZ - 6 });
  curZ -= 15;

  // Dốc đỏ nhảy xa + Cầu dài về Tháp Hải Đăng
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 15, yStart: curY, yEnd: curY + 2.0, halfW: 3.5, type: 'ramp' });
  curY += 1.2;
  curZ -= 15 + gapSize + 0.5;

  const bridgeLen = 28 + stage * 5;
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - bridgeLen, yStart: curY, yEnd: curY + 1.4, halfW: Math.max(2.5, 3.1 - idx * 0.04), type: 'blue' });
  curY += 1.4;
  curZ -= bridgeLen + 2.4;

  // Đảo Đích Hải Đăng
  const finishZ = curZ - 8;
  platforms.push({ x: 0, zStart: curZ, zEnd: curZ - 22, yStart: curY, yEnd: curY, halfW: 6.0, type: 'finish' });

  return {
    id: idx,
    name: `Kính ${idx + 1}/12: ${meta.name} ${biome.tag}`,
    hint: meta.hint,
    ...biome,
    finishZ,
    finishY: curY,
    platforms,
    checkpoints,
    drums,
    spinners
  };
}

export const GLASS_LEVELS = Array.from({ length: 12 }, (_, i) => buildGlassLevel(i));
