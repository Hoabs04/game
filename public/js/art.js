import * as THREE from '/vendor/three/three.module.js';

/**
 * Tạo các CanvasTexture hoạt hình nhẹ (128x128) giúp map và nhân vật 3D
 * sắc nét, sống động hơn hẳn mà không tốn băng thông tải ảnh hay gây lag GPU.
 */
function makeCanvasTex(size, drawFn, repeatX = 1, repeatY = 1) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  return tex;
}

export function createGrassPathTexture(baseHex = '#4ca64c', pathHex = '#c29563') {
  return makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    // Lối mòn đất giữa đường
    ctx.fillStyle = pathHex;
    ctx.fillRect(s * 0.2, 0, s * 0.6, s);
    // Viền cỏ mềm
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.fillRect(s * 0.18, 0, 4, s);
    ctx.fillRect(s * 0.8, 0, 4, s);
    // Họa tiết cỏ & sỏi nhỏ
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    for (let i = 0; i < 24; i++) {
      ctx.fillRect((i * 37) % s, (i * 53) % s, 5, 3);
    }
  }, 1, 6);
}

export function createWoodTexture(baseHex = '#8c5828', darkHex = '#5e3817') {
  return makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = darkHex;
    for (let y = 0; y < s; y += 16) {
      ctx.fillRect(0, y, s, 3);
    }
    ctx.fillStyle = 'rgba(255,235,200,0.14)';
    for (let y = 6; y < s; y += 16) {
      ctx.fillRect(0, y, s, 2);
    }
  }, 2, 2);
}

export function createCheckerTexture() {
  return makeCanvasTex(128, (ctx, s) => {
    const step = s / 4;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#1e293b';
        ctx.fillRect(x * step, y * step, step, step);
      }
    }
  }, 3, 2);
}

export function createOceanTexture(baseHex = '#0ea5e9', foamHex = '#7dd3fc') {
  return makeCanvasTex(128, (ctx, s) => {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, s, s);
    ctx.strokeStyle = foamHex;
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.35;
    for (let y = 16; y < s; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(s * 0.25, y - 8, s * 0.5, y);
      ctx.quadraticCurveTo(s * 0.75, y + 8, s, y);
      ctx.stroke();
    }
  }, 18, 28);
}

export function createPlaidTexture(mainHex = '#ef4444', stripeHex = '#1f2937') {
  return makeCanvasTex(64, (ctx, s) => {
    ctx.fillStyle = mainHex;
    ctx.fillRect(0, 0, s, s);
    ctx.fillStyle = stripeHex;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(0, 14, s, 8);
    ctx.fillRect(0, 44, s, 8);
    ctx.fillRect(14, 0, 8, s);
    ctx.fillRect(44, 0, 8, s);
  }, 1, 1);
}

export function createShadowDisc(radius = 0.45) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x0f172a,
    transparent: true,
    opacity: 0.32,
    depthWrite: false
  });
  const mesh = new THREE.Mesh(new THREE.CircleGeometry(radius, 12), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = 0.03;
  return mesh;
}
