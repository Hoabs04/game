import * as THREE from '/vendor/three/three.module.js';
import { GLASS_LEVELS } from './glassLevels.js';
import { createCheckerTexture, createOceanTexture, createShadowDisc } from './art.js';

/**
 * Game 3D thứ 2: Ship Tấm Kính 3D (Carry The Glass VN) — 12 Màn Chơi
 * 2 công nhân chibi mũ xanh/cam cùng khiêng 1 tấm kính vượt bệ nổi trên biển & băng chuyền.
 */
export class GlassGameEngine {
  constructor({ scene, worldGroup, showBanner, soundFX, onVictory, onGlassBroken, playerNames, mySlot, levelIndex }) {
    this.scene = scene;
    this.worldGroup = worldGroup;
    this.showBanner = showBanner;
    this.soundFX = soundFX;
    this.onVictory = onVictory;
    this.onGlassBroken = onGlassBroken;
    this.playerNames = playerNames || ['Người chơi 1', 'Người chơi 2'];
    this.mySlot = mySlot || 0;
    this.level = GLASS_LEVELS[levelIndex || 0] || GLASS_LEVELS[0];
    this.partnerTarget = null;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.respawnGraceTimer = 0;

    this.finishZ = this.level.finishZ;
    this.platforms = this.level.platforms;
    this.checkpoints = this.level.checkpoints;
    this.drums = this.level.drums;
    this.spinners = this.level.spinners || [];
    this.movingPlatMeshes = [];
    this.blinkPlatMeshes = [];
    this.spinnerMeshes = [];

    this.sim = {
      p1: { x: -1.4, y: 2.0, z: 0, vy: 0, onGround: true },
      p2: { x: 1.4, y: 2.0, z: 0, vy: 0, onGround: true },
      falls: 0,
      elapsedMs: 0,
      checkpointIdx: 0,
      brokenTimer: 0,
      finished: false
    };

    this.worker1 = null;
    this.worker2 = null;
    this.glassMesh = null;
    this.drumMeshes = [];
  }

  init() {
    while (this.worldGroup.children.length > 0) {
      this.worldGroup.remove(this.worldGroup.children[0]);
    }
    this.scene.background = new THREE.Color(this.level.skyMid);
    this.scene.fog = new THREE.Fog(this.level.fogColor, 55, 195);

    this._buildOceanAndIslands();
    this._buildPlatforms();
    this._buildWorkersAndGlass();
    this.reset();
    if (this.level.hint) {
      this.showBanner(this.level.name, this.level.hint);
    }
  }

  reset() {
    this.sim = {
      p1: { x: -1.4, y: 2.0, z: 0, vy: 0, onGround: true },
      p2: { x: 1.4, y: 2.0, z: 0, vy: 0, onGround: true },
      falls: 0,
      elapsedMs: 0,
      checkpointIdx: 0,
      brokenTimer: 0,
      finished: false
    };
  }

  _buildOceanAndIslands() {
    // 1. Vòm bầu trời biển nhiệt đới chuyển sắc
    const skyGeo = new THREE.SphereGeometry(240, 24, 16);
    const posAttr = skyGeo.attributes.position;
    const colors = [];
    const topColor = new THREE.Color(this.level.skyTop);
    const midColor = new THREE.Color(this.level.skyMid);
    const horizonColor = new THREE.Color(this.level.skyHorizon);

    for (let i = 0; i < posAttr.count; i++) {
      const y = posAttr.getY(i);
      const h = Math.max(0, Math.min(1, (y + 30) / 190));
      const c = h < 0.35
        ? horizonColor.clone().lerp(midColor, h / 0.35)
        : midColor.clone().lerp(topColor, (h - 0.35) / 0.65);
      colors.push(c.r, c.g, c.b);
    }
    skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    this.skyDome = new THREE.Mesh(
      skyGeo,
      new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false })
    );
    this.worldGroup.add(this.skyDome);

    // 2. Mặt trời rực rỡ
    const sun = new THREE.Mesh(
      new THREE.SphereGeometry(10, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xfff3a1, fog: false })
    );
    sun.position.set(-38, 55, -180);
    const halo = new THREE.Mesh(
      new THREE.SphereGeometry(15, 16, 16),
      new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.25, fog: false })
    );
    sun.add(halo);
    this.worldGroup.add(sun);

    // 3. Mây trắng bồng bềnh (dùng chung geometry cho nhẹ)
    this.clouds = [];
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x222222 });
    const puffGeo = new THREE.SphereGeometry(2.5, 7, 6);
    for (let i = 0; i < 6; i++) {
      const cg = new THREE.Group();
      for (let p = 0; p < 3; p++) {
        const puff = new THREE.Mesh(puffGeo, cloudMat);
        puff.position.set((p - 1) * 2.2, (p % 2) * 0.7, 0);
        cg.add(puff);
      }
      cg.position.set(-55 + (i * 31) % 110, 22 + (i % 4) * 5, 10 - i * 32);
      this.worldGroup.add(cg);
      this.clouds.push({ mesh: cg, speed: 0.9 + (i % 3) * 0.35 });
    }

    // 4. Biển xanh / dung nham lấp lánh với texture sóng cuộn nhẹ
    const hexStr = '#' + new THREE.Color(this.level.oceanColor).getHexString();
    this.oceanTex = createOceanTexture(hexStr, '#ffffff');
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 720),
      new THREE.MeshLambertMaterial({ map: this.oceanTex, emissive: this.level.oceanEmissive, emissiveIntensity: 0.25 })
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(0, -6.5, -180);
    this.worldGroup.add(ocean);

    // 5. Đảo cát + cây dừa (dùng chung geometry -> chỉ vài Draw Calls!)
    const sandMat = new THREE.MeshLambertMaterial({ color: 0xfde68a });
    const trunkMat = new THREE.MeshLambertMaterial({ color: 0x92400e });
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x22c55e });
    const islandGeo = new THREE.CylinderGeometry(7.5, 11, 2.5, 8);
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 5.2, 5);
    const frondGeo = new THREE.ConeGeometry(1.4, 3.0, 5);

    const islandPts = [];
    for (let z = -20; z >= -320; z -= 60) {
      islandPts.push({ x: -(23 + (Math.abs(z) % 7)), z, side: -1 });
      islandPts.push({ x: (23 + (Math.abs(z) % 7)), z, side: 1 });
    }
    const islandInst = new THREE.InstancedMesh(islandGeo, sandMat, islandPts.length);
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, islandPts.length);
    const frondInst = new THREE.InstancedMesh(frondGeo, leafMat, islandPts.length);
    const d = new THREE.Object3D();
    islandPts.forEach((pt, i) => {
      d.rotation.set(0, 0, 0);
      d.position.set(pt.x, -5.8, pt.z);
      d.updateMatrix();
      islandInst.setMatrixAt(i, d.matrix);

      d.position.set(pt.x, -2.5, pt.z);
      d.rotation.set(0, 0, -pt.side * 0.14);
      d.updateMatrix();
      trunkInst.setMatrixAt(i, d.matrix);

      d.position.set(pt.x + pt.side * 0.35, 0.5, pt.z);
      d.rotation.set(0, 0, 0);
      d.updateMatrix();
      frondInst.setMatrixAt(i, d.matrix);
    });
    islandInst.instanceMatrix.needsUpdate = true;
    trunkInst.instanceMatrix.needsUpdate = true;
    frondInst.instanceMatrix.needsUpdate = true;
    this.worldGroup.add(islandInst, trunkInst, frondInst);

    // 6. Tháp Hải Đăng Đỏ-Trắng ở đích
    const redMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const lhZ = this.finishZ - 9;
    const lhY = (this.level.finishY || 6) + 1.3;
    for (let i = 0; i < 5; i++) {
      const ring = new THREE.Mesh(
        new THREE.CylinderGeometry(2.2 - i * 0.15, 2.4 - i * 0.15, 2.6, 10),
        i % 2 === 0 ? redMat : whiteMat
      );
      ring.position.set(0, lhY + i * 2.6, lhZ);
      this.worldGroup.add(ring);
    }
    const beacon = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    beacon.position.set(0, lhY + 13.2, lhZ);
    this.worldGroup.add(beacon);
  }

  _buildPlatforms() {
    const blueMat = new THREE.MeshLambertMaterial({ color: this.level.platColor });
    const convMat = new THREE.MeshLambertMaterial({ color: 0x334155 });
    const rampMat = new THREE.MeshLambertMaterial({ color: this.level.rampColor });
    const movingMat = new THREE.MeshLambertMaterial({ color: 0xf59e0b });
    const trampMat = new THREE.MeshLambertMaterial({ color: 0xc026d3 });
    const finishMat = new THREE.MeshLambertMaterial({ map: createCheckerTexture() });
    const stripeMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });

    this.movingPlatMeshes = [];
    this.blinkPlatMeshes = [];
    this.spinnerMeshes = [];

    for (const p of this.platforms) {
      const len = p.zStart - p.zEnd;
      const midZ = (p.zStart + p.zEnd) / 2;
      const midY = (p.yStart + p.yEnd) / 2;
      const dy = p.yEnd - p.yStart;
      const pitch = Math.atan2(dy, len);
      const slopeLen = Math.hypot(len, dy);

      let mat = blueMat;
      if (p.type === 'ramp') mat = rampMat;
      else if (p.type === 'conveyor') mat = convMat;
      else if (p.type === 'moving') mat = movingMat;
      else if (p.type === 'trampoline') mat = trampMat;
      else if (p.type === 'finish') mat = finishMat;
      else if (p.type === 'blink') {
        mat = new THREE.MeshLambertMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.85 });
      }

      const mesh = new THREE.Mesh(new THREE.BoxGeometry(p.halfW * 2, 1.4, slopeLen), mat);
      mesh.position.set(p.x, midY - 0.7, midZ);
      mesh.rotation.x = pitch;
      // Viền trắng sáng giúp từng bệ nổi bật rõ nét trên mặt biển
      if (p.type !== 'blink') {
        const trim = new THREE.Mesh(new THREE.BoxGeometry(p.halfW * 2 + 0.22, 0.16, slopeLen + 0.14), trimMat);
        trim.position.y = 0.64;
        mesh.add(trim);
      }
      this.worldGroup.add(mesh);

      if (p.type === 'moving') {
        this.movingPlatMeshes.push({ mesh, p });
      } else if (p.type === 'blink') {
        this.blinkPlatMeshes.push({ mesh, p });
      } else if (p.type === 'trampoline') {
        const ring = new THREE.Mesh(new THREE.CylinderGeometry(p.halfW * 0.7, p.halfW * 0.7, 0.14, 12), stripeMat);
        ring.position.set(p.x, p.yStart + 0.08, midZ);
        this.worldGroup.add(ring);
      }

      if (p.type === 'conveyor') {
        for (let z = p.zStart - 3; z > p.zEnd + 2; z -= 4) {
          const arrow = new THREE.Mesh(new THREE.BoxGeometry(p.halfW * 1.6, 0.08, 0.5), stripeMat);
          arrow.position.set(p.x, p.yStart + 0.04, z);
          this.worldGroup.add(arrow);
        }
      }

      if (p.checkpoint) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), whiteMat());
        pole.position.set(-p.halfW + 0.6, p.yStart + 1.6, p.zStart - 3);
        const flag = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 0.1), stripeMat);
        flag.position.set(-p.halfW + 1.25, p.yStart + 2.8, p.zStart - 3);
        this.worldGroup.add(pole, flag);
      }
    }

    // Thanh quét xoay 360° kiểu Fall Guys
    const spinBarMat = new THREE.MeshLambertMaterial({ color: 0xef4444 });
    const hubMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    for (const sp of this.spinners) {
      const grp = new THREE.Group();
      grp.position.set(sp.x, sp.y, sp.z);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.9, 10), hubMat);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, sp.radius * 2, 8), spinBarMat);
      bar.rotation.z = Math.PI / 2;
      grp.add(hub, bar);
      this.worldGroup.add(grp);
      this.spinnerMeshes.push({ mesh: grp, sp });
    }

    // Ống trụ lăn trên băng chuyền
    this.drumMeshes = [];
    const drumMat = new THREE.MeshLambertMaterial({ color: 0xf97316 });
    for (const d of this.drums) {
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 2.4, 12), drumMat);
      drum.rotation.x = Math.PI / 2;
      drum.position.set(0, d.y, d.z);
      this.worldGroup.add(drum);
      this.drumMeshes.push({ mesh: drum, d });
    }

    function whiteMat() {
      return new THREE.MeshLambertMaterial({ color: 0xffffff });
    }
  }

  _createWorker(hatColor, sideSign) {
    const g = new THREE.Group();
    const shirtMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const vestMat = new THREE.MeshLambertMaterial({ color: hatColor });
    const overallMat = new THREE.MeshLambertMaterial({ color: 0x1e3a8a });
    const bootMat = new THREE.MeshLambertMaterial({ color: 0xfacc15 });
    const skinMat = new THREE.MeshLambertMaterial({ color: 0xffe0c2 });
    const eyeMat = new THREE.MeshLambertMaterial({ color: 0x1e1e1e });
    const whiteMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const blushMat = new THREE.MeshLambertMaterial({ color: 0xff8fa3 });

    // Chân & ủng vàng chibi
    const legL = new THREE.Group();
    legL.position.set(-0.14, 0.34, 0);
    const lMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 8), overallMat);
    lMesh.position.y = -0.06;
    const bootL = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bootMat);
    bootL.scale.set(1, 0.78, 1.25);
    bootL.position.set(0, -0.2, -0.03);
    legL.add(lMesh, bootL);

    const legR = new THREE.Group();
    legR.position.set(0.14, 0.34, 0);
    const rMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.26, 8), overallMat);
    rMesh.position.y = -0.06;
    const bootR = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), bootMat);
    bootR.scale.set(1, 0.78, 1.25);
    bootR.position.set(0, -0.2, -0.03);
    legR.add(rMesh, bootR);

    // Thân chibi mặc áo phản quang bảo hộ + dây đeo + khăn cổ bay nhẹ
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.33, 12, 10), shirtMat);
    body.position.y = 0.65;
    body.scale.set(1.02, 0.98, 0.88);
    const vest = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 0.35, 10), vestMat);
    vest.position.y = 0.64;
    const reflectBand = new THREE.Mesh(
      new THREE.CylinderGeometry(0.33, 0.34, 0.08, 10),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    reflectBand.position.y = 0.62;
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.14), bootMat);
    pouch.position.set(0, 0.56, 0.31);
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.06, 6, 12), bootMat);
    scarf.rotation.x = Math.PI / 2;
    scarf.position.y = 0.9;
    const shadow = createShadowDisc(0.42);

    // Tay chibi vươn về phía tấm kính
    const armInner = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.38, 8), shirtMat);
    armInner.position.set(-sideSign * 0.38, 0.78, 0);
    armInner.rotation.z = sideSign * 1.1;
    const armOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 8), shirtMat);
    armOuter.position.set(sideSign * 0.36, 0.7, 0);
    armOuter.rotation.z = -sideSign * 0.5;

    // Đầu chibi to tròn + má hồng + mắt long lanh + mũ bảo hộ
    const head = new THREE.Group();
    head.position.y = 1.24;
    const headSphere = new THREE.Mesh(new THREE.SphereGeometry(0.4, 16, 14), skinMat);
    head.add(headSphere);

    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.42, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.54), vestMat);
    hat.position.y = 0.06;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.47, 0.47, 0.06, 14), vestMat);
    brim.position.set(0, 0.05, -0.06);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.08), bootMat);
    lamp.position.set(0, 0.24, -0.39);
    head.add(hat, brim, lamp);

    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), eyeMat);
      eye.position.set(s * 0.14, 0.01, -0.35);
      const sparkle = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), whiteMat);
      sparkle.position.set(s * 0.15, 0.035, -0.4);
      const cheek = new THREE.Mesh(new THREE.SphereGeometry(0.07, 10, 10), blushMat);
      cheek.scale.set(1.2, 0.7, 0.4);
      cheek.position.set(s * 0.23, -0.09, -0.33);
      head.add(eye, sparkle, cheek);
    }

    g.add(shadow, legL, legR, body, vest, reflectBand, pouch, scarf, armInner, armOuter, head);
    g.userData = { legL, legR, head };
    return g;
  }

  _createNameTag(text, colorHex) {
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
    sprite.position.set(0, 2.05, 0);
    return sprite;
  }

  _buildWorkersAndGlass() {
    this.worker1 = this._createWorker(0x2563eb, -1); // Mũ Xanh (trái)
    this.worker2 = this._createWorker(0xf97316, 1);  // Mũ Cam (phải)
    this.worker1.add(this._createNameTag(this.playerNames[0], '#3b82f6'));
    this.worker2.add(this._createNameTag(this.playerNames[1], '#f97316'));
    this.worldGroup.add(this.worker1, this.worker2);

    // Tấm kính xanh bóng có khung viền trắng sắc nét
    const glassGrp = new THREE.Group();
    const glassPane = new THREE.Mesh(
      new THREE.BoxGeometry(1.0, 0.1, 1.08),
      new THREE.MeshLambertMaterial({ color: 0x67e8f9, transparent: true, opacity: 0.68, emissive: 0x0891b2, emissiveIntensity: 0.2 })
    );
    const frameMat = new THREE.MeshLambertMaterial({ color: 0xf8fafc });
    const edgeF = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.13, 0.07), frameMat);
    edgeF.position.z = 0.54;
    const edgeB = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.13, 0.07), frameMat);
    edgeB.position.z = -0.54;
    glassGrp.add(glassPane, edgeF, edgeB);
    this.glassMesh = glassGrp;
    this.worldGroup.add(this.glassMesh);
  }

  _getBlinkSolid(p, tSec) {
    const cyc = (tSec + (p.phase || 0)) % (p.period || 4.8);
    return cyc < 3.3; // 3.3s hiện, 1.5s biến mất
  }

  _getPlatformAt(x, z, tSec) {
    for (const p of this.platforms) {
      if (z <= p.zStart && z >= p.zEnd) {
        if (p.type === 'blink' && !this._getBlinkSolid(p, tSec)) {
          continue;
        }
        let px = p.x;
        let pvx = 0;
        if (p.type === 'moving') {
          px = Math.sin(tSec * p.moveSpeed + p.movePhase) * p.moveRange;
          pvx = Math.cos(tSec * p.moveSpeed + p.movePhase) * p.moveRange * p.moveSpeed;
        }
        if (Math.abs(x - px) <= p.halfW) {
          const t = (p.zStart - z) / (p.zStart - p.zEnd);
          return { p, y: p.yStart + (p.yEnd - p.yStart) * t, pvx };
        }
      }
    }
    return null;
  }

  _breakGlass(reason, fromRemote = false, remoteCpIdx = null) {
    if (this.sim.brokenTimer > 0 || this.sim.finished) return;
    if (remoteCpIdx !== null && remoteCpIdx !== undefined) {
      this.sim.checkpointIdx = Math.max(this.sim.checkpointIdx, remoteCpIdx);
    }
    this.sim.brokenTimer = 1.25;
    this.sim.falls += 1;
    this.soundFX.squish();
    this.showBanner('CHOANG!! VỠ KÍNH RỒI 💥🪟', reason || 'Hồi sinh tại Checkpoint...');
    if (!fromRemote && this.onGlassBroken) {
      this.onGlassBroken({
        reason,
        falls: this.sim.falls,
        checkpointIdx: this.sim.checkpointIdx
      });
    }
  }

  /**
   * Mỗi máy tự mô phỏng nhân vật của CHÍNH MÌNH ở 60fps -> 0ms lag!
   * Nhân vật đồng đội được nội suy siêu mượt từ mạng.
   */
  updateLocal(dt, myInput) {
    if (!this.sim.finished) this.sim.elapsedMs += dt * 1000;

    if (this.respawnGraceTimer > 0) {
      this.respawnGraceTimer -= dt;
    }

    if (this.sim.brokenTimer > 0) {
      this.sim.brokenTimer -= dt;
      if (this.sim.brokenTimer <= 0) {
        const cp = this.checkpoints[this.sim.checkpointIdx] || this.checkpoints[0];
        this.sim.p1 = { x: cp.x - 1.3, y: cp.y, z: cp.z, vy: 0, onGround: true };
        this.sim.p2 = { x: cp.x + 1.3, y: cp.y, z: cp.z, vy: 0, onGround: true };
        this.partnerTarget = null;
        this.respawnGraceTimer = 0.35; // Bỏ qua gói tin cũ trước khi chết để không bị kéo ra chỗ lạ
      }
      return;
    }

    const me = this.mySlot === 0 ? this.sim.p1 : this.sim.p2;
    const other = this.mySlot === 0 ? this.sim.p2 : this.sim.p1;

    // 1. Mô phỏng chính mình (0ms input lag + Coyote Time + Jump Buffer bấm là ăn 100%!)
    me.x += myInput.x * 6.5 * dt;
    me.z += myInput.z * 6.5 * dt;

    if (myInput.jump) {
      this.jumpBufferTimer = 0.18;
    } else if (this.jumpBufferTimer > 0) {
      this.jumpBufferTimer -= dt;
    }

    if (me.onGround) {
      this.coyoteTimer = 0.18;
    } else if (this.coyoteTimer > 0) {
      this.coyoteTimer -= dt;
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      me.vy = 11.4;
      me.onGround = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.soundFX.jump();
    }

    me.vy -= 24 * dt;
    me.y += me.vy * dt;

    const tSec = this.sim.elapsedMs / 1000;
    const plat = this._getPlatformAt(me.x, me.z, tSec);
    if (plat) {
      if (plat.p.type === 'conveyor' && me.onGround) {
        me.x += plat.p.pushX * dt;
      }
      if (plat.p.type === 'moving' && me.onGround) {
        me.x += plat.pvx * dt;
      }
      // Bám dốc mượt (cho phép sai số +0.35m khi đang đi trên dốc đỏ)
      if (me.vy <= 0 && me.y <= plat.y + 0.35 && me.y >= plat.y - 1.5) {
        me.y = plat.y;
        if (plat.p.type === 'trampoline') {
          me.vy = 16.2;
          me.onGround = false;
          this.soundFX.bounce();
        } else {
          me.vy = 0;
          me.onGround = true;
        }
      } else if (me.y > plat.y + 0.35) {
        me.onGround = false;
      }
    } else {
      me.onGround = false;
    }

    if (me.y < -3.5) {
      this._breakGlass('Rớt xuống biển rồi ông ơi!! 🌊');
    }

    // 2. Nội suy vị trí đồng đội mượt 60fps
    if (this.partnerTarget) {
      const k = 1 - Math.exp(-15 * dt);
      other.x += (this.partnerTarget.x - other.x) * k;
      other.y += (this.partnerTarget.y - other.y) * k;
      other.z += (this.partnerTarget.z - other.z) * k;
      other.onGround = this.partnerTarget.onGround;
    }

    // 3. Kéo nhẹ nếu đi xa đồng đội quá 3.8m để bám kính tự nhiên
    const dx = other.x - me.x;
    const dz = other.z - me.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 3.8) {
      const pull = (dist - 3.8) * 0.35;
      me.x += (dx / dist) * pull;
      me.z += (dz / dist) * pull;
    }

    // 4. Va chạm ống trụ & thanh quét xoay 360°
    for (const d of this.drums) {
      const dxPos = Math.sin(tSec * d.speed + d.phase) * d.range;
      if (Math.abs(me.z - d.z) < 1.1 && Math.abs(me.x - dxPos) < 0.9 && Math.abs(me.y - d.y) < 1.0) {
        this._breakGlass('Va trúng ống trụ rồi!! 💥');
      }
    }
    for (const sp of this.spinners) {
      const ang = tSec * sp.speed + sp.phase;
      const rx = me.x - sp.x;
      const rz = me.z - sp.z;
      const distCenter = Math.hypot(rx, rz);
      if (distCenter < sp.radius && Math.abs(me.y - sp.y) < 0.65) {
        // Khoảng cách vuông góc từ người chơi tới thanh xoay
        const perp = Math.abs(rx * Math.sin(ang) + rz * Math.cos(ang));
        if (perp < 0.45) {
          this._breakGlass('Bị thanh xoay quét trúng chân!! 🔄');
        }
      }
    }

    // 5. Checkpoint & Về Đích
    const midZ = (this.sim.p1.z + this.sim.p2.z) / 2;
    for (let i = 1; i < this.checkpoints.length; i++) {
      if (midZ <= this.checkpoints[i].z && this.sim.checkpointIdx < i) {
        this.sim.checkpointIdx = i;
        this.soundFX.collect();
        this.showBanner(`🚩 CHECKPOINT ${i}!`, 'Tấm kính vẫn còn nguyên vẹn!');
      }
    }

    if (midZ <= this.finishZ && !this.sim.finished && this.mySlot === 0) {
      this.sim.finished = true;
      this.soundFX.win();
      this.onVictory({ elapsedMs: this.sim.elapsedMs, falls: this.sim.falls });
    }
  }

  getMySyncPacket() {
    const me = this.mySlot === 0 ? this.sim.p1 : this.sim.p2;
    return {
      x: +me.x.toFixed(2),
      y: +me.y.toFixed(2),
      z: +me.z.toFixed(2),
      onGround: me.onGround,
      checkpointIdx: this.sim.checkpointIdx,
      elapsedMs: Math.round(this.sim.elapsedMs)
    };
  }

  receivePartnerPacket(pkt) {
    if (!pkt || pkt.x === undefined) return;
    if (pkt.checkpointIdx !== undefined && pkt.checkpointIdx > this.sim.checkpointIdx) {
      this.sim.checkpointIdx = pkt.checkpointIdx;
    }
    // Máy 2 (Slot 1) luôn đồng bộ đồng hồ theo Máy 1 (Slot 0) -> Sàn di chuyển, Sàn ẩn, Thanh xoay khớp 100%!
    if (this.mySlot === 1 && pkt.elapsedMs !== undefined) {
      const diff = pkt.elapsedMs - this.sim.elapsedMs;
      if (Math.abs(diff) > 100) {
        this.sim.elapsedMs = pkt.elapsedMs;
      } else {
        this.sim.elapsedMs += diff * 0.35;
      }
    }
    // Bỏ qua vị trí mạng trong lúc đang vỡ kính hoặc vừa hồi sinh xong để không bị kéo lệch Checkpoint
    if (this.sim.brokenTimer > 0 || this.respawnGraceTimer > 0) return;

    if (!this.partnerTarget) {
      const other = this.mySlot === 0 ? this.sim.p2 : this.sim.p1;
      other.x = pkt.x;
      other.y = pkt.y;
      other.z = pkt.z;
    }
    this.partnerTarget = pkt;
  }

  interpolateRemote(dt) {
    if (!this.targetSim) return;
    const k = 1 - Math.exp(-12 * dt);
    const t = this.targetSim;
    this.sim.p1.x += (t.p1.x - this.sim.p1.x) * k;
    this.sim.p1.y += (t.p1.y - this.sim.p1.y) * k;
    this.sim.p1.z += (t.p1.z - this.sim.p1.z) * k;
    this.sim.p1.onGround = t.p1.onGround;
    this.sim.p2.x += (t.p2.x - this.sim.p2.x) * k;
    this.sim.p2.y += (t.p2.y - this.sim.p2.y) * k;
    this.sim.p2.z += (t.p2.z - this.sim.p2.z) * k;
    this.sim.p2.onGround = t.p2.onGround;
    this.sim.falls = t.falls;
    this.sim.elapsedMs = t.elapsedMs;
    this.sim.brokenTimer = t.brokenTimer;
  }

  animate(camera, dt) {
    const { p1, p2 } = this.sim;
    this.worker1.position.set(p1.x, p1.y, p1.z);
    this.worker2.position.set(p2.x, p2.y, p2.z);

    // Chuyển động chân & lắc đầu chibi khi di chuyển/nhảy
    const walk = Math.sin(performance.now() / 90) * 0.45;
    this.worker1.userData.legL.rotation.x = p1.onGround ? walk : 0.45;
    this.worker1.userData.legR.rotation.x = p1.onGround ? -walk : -0.45;
    this.worker2.userData.legL.rotation.x = p2.onGround ? -walk : 0.45;
    this.worker2.userData.legR.rotation.x = p2.onGround ? walk : -0.45;
    this.worker1.userData.head.rotation.z = Math.sin(performance.now() / 220) * 0.07;
    this.worker2.userData.head.rotation.z = -Math.sin(performance.now() / 220) * 0.07;

    if (this.oceanTex) {
      this.oceanTex.offset.y -= dt * 0.25;
    }
    if (this.skyDome) {
      this.skyDome.position.set((p1.x + p2.x) / 2, 0, (p1.z + p2.z) / 2);
    }
    if (this.clouds) {
      for (const c of this.clouds) {
        c.mesh.position.x += c.speed * dt;
        if (c.mesh.position.x > 65) c.mesh.position.x = -65;
      }
    }

    if (this.sim.brokenTimer > 0) {
      this.glassMesh.visible = false;
    } else {
      this.glassMesh.visible = true;
      const mx = (p1.x + p2.x) / 2;
      const my = (p1.y + p2.y) / 2 + 0.82;
      const mz = (p1.z + p2.z) / 2;
      const dx = p2.x - p1.x;
      const dy = p2.y - p1.y;
      const dz = p2.z - p1.z;
      const span = Math.max(1.2, Math.hypot(dx, dy, dz) - 0.55);
      this.glassMesh.position.set(mx, my, mz);
      this.glassMesh.scale.set(span, 1, 1);
      this.glassMesh.rotation.order = 'YXZ';
      this.glassMesh.rotation.y = -Math.atan2(dz, dx);
      this.glassMesh.rotation.z = Math.atan2(dy, Math.max(0.4, Math.hypot(dx, dz)));
    }

    const tSec = this.sim.elapsedMs / 1000;
    for (const item of this.drumMeshes) {
      item.mesh.position.x = Math.sin(tSec * item.d.speed + item.d.phase) * item.d.range;
    }
    for (const mp of this.movingPlatMeshes) {
      mp.mesh.position.x = Math.sin(tSec * mp.p.moveSpeed + mp.p.movePhase) * mp.p.moveRange;
    }
    for (const bp of this.blinkPlatMeshes) {
      const cyc = (tSec + (bp.p.phase || 0)) % (bp.p.period || 4.8);
      if (cyc < 2.5) {
        bp.mesh.visible = true;
        bp.mesh.material.color.setHex(0x22d3ee);
      } else if (cyc < 3.3) {
        bp.mesh.visible = Math.floor(tSec * 12) % 2 === 0;
        bp.mesh.material.color.setHex(0xfacc15); // Chớp vàng cảnh báo sắp biến mất!
      } else {
        bp.mesh.visible = false;
      }
    }
    for (const sp of this.spinnerMeshes) {
      sp.mesh.rotation.y = tSec * sp.sp.speed + sp.sp.phase;
    }

    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const mz = (p1.z + p2.z) / 2;
    camera.position.x += (mx * 0.7 - camera.position.x) * Math.min(1, dt * 6);
    camera.position.y += (my + 5.2 - camera.position.y) * Math.min(1, dt * 6);
    camera.position.z += (mz + 10.5 - camera.position.z) * Math.min(1, dt * 8);
    camera.lookAt(mx, my + 0.8, mz - 5.5);

    const pct = Math.max(0, Math.min(100, Math.round((Math.abs(mz) / Math.abs(this.finishZ)) * 100)));
    return { pct, elapsedMs: this.sim.elapsedMs, falls: this.sim.falls };
  }
}
