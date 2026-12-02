/**
 * Điều khiển Tiến / Lùi cho game Lăn Khúc Gỗ 3D.
 */
class LogControls {
  constructor() {
    this.forwardHeld = false;
    this.backHeld = false;
    this._keys = {};

    this._bindButton('forwardBtn', (down) => { this.forwardHeld = down; });
    this._bindButton('backBtn', (down) => { this.backHeld = down; });
    this._initKeyboard();
  }

  _bindButton(id, setHeld) {
    const el = document.getElementById(id);
    if (!el) return;

    const down = (e) => {
      e.preventDefault();
      el.classList.add('pressed');
      setHeld(true);
    };
    const up = (e) => {
      if (e && e.cancelable) e.preventDefault();
      el.classList.remove('pressed');
      setHeld(false);
    };

    el.addEventListener('touchstart', down, { passive: false });
    el.addEventListener('touchend', up, { passive: false });
    el.addEventListener('touchcancel', up);
    el.addEventListener('mousedown', down);
    el.addEventListener('mouseup', up);
    el.addEventListener('mouseleave', up);
  }

  _initKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      this._keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this._keys[e.code] = false;
    });
  }

  getInput() {
    const fwd = this.forwardHeld || this._keys['KeyW'] || this._keys['ArrowUp'];
    const back = this.backHeld || this._keys['KeyS'] || this._keys['ArrowDown'];
    if (fwd && !back) return 1;
    if (back && !fwd) return -1;
    return 0;
  }
}

/**
 * Điều khiển Joystick 2D + Nút Nhảy cho game Ship Tấm Kính 3D (Carry The Glass).
 */
class GlassControls {
  constructor() {
    this._joyTouchId = null;
    this._joyX = 0;
    this._joyZ = 0;
    this._jumpJustPressed = false;
    this._keys = {};
    this._maxR = 38;

    this._initJoystick();
    this._initJump();
    this._initKeyboard();
  }

  _initJoystick() {
    const zone = document.getElementById('glassJoyZone');
    const base = document.getElementById('glassJoyBase');
    const knob = document.getElementById('glassJoyKnob');
    if (!zone || !base || !knob) return;

    const updateJoy = (cx, cy) => {
      const rect = base.getBoundingClientRect();
      const ox = rect.left + rect.width / 2;
      const oy = rect.top + rect.height / 2;
      let dx = cx - ox;
      let dy = cy - oy;
      const dist = Math.hypot(dx, dy);
      if (dist > this._maxR) {
        dx = (dx / dist) * this._maxR;
        dy = (dy / dist) * this._maxR;
      }
      knob.style.transform = `translate(${dx}px, ${dy}px)`;
      const nx = dx / this._maxR;
      const nz = dy / this._maxR;
      this._joyX = Math.abs(nx) < 0.16 ? 0 : nx;
      this._joyZ = Math.abs(nz) < 0.16 ? 0 : nz;
    };

    const resetJoy = () => {
      this._joyTouchId = null;
      this._joyX = 0;
      this._joyZ = 0;
      knob.style.transform = 'translate(0px, 0px)';
    };

    zone.addEventListener('touchstart', (e) => {
      e.preventDefault();
      if (this._joyTouchId === null && e.changedTouches.length > 0) {
        const t = e.changedTouches[0];
        this._joyTouchId = t.identifier;
        updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    zone.addEventListener('touchmove', (e) => {
      e.preventDefault();
      for (const t of e.changedTouches) {
        if (t.identifier === this._joyTouchId) updateJoy(t.clientX, t.clientY);
      }
    }, { passive: false });

    const end = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this._joyTouchId) resetJoy();
      }
    };
    zone.addEventListener('touchend', end);
    zone.addEventListener('touchcancel', end);

    let mDown = false;
    zone.addEventListener('mousedown', (e) => { mDown = true; updateJoy(e.clientX, e.clientY); });
    window.addEventListener('mousemove', (e) => { if (mDown) updateJoy(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => { if (mDown) { mDown = false; resetJoy(); } });
  }

  _initJump() {
    const btn = document.getElementById('glassJumpBtn');
    if (!btn) return;
    const press = (e) => {
      e.preventDefault();
      btn.classList.add('pressed');
      this._jumpJustPressed = true;
    };
    const rel = () => btn.classList.remove('pressed');
    btn.addEventListener('touchstart', press, { passive: false });
    btn.addEventListener('touchend', rel);
    btn.addEventListener('touchcancel', rel);
    btn.addEventListener('mousedown', press);
    btn.addEventListener('mouseup', rel);
  }

  _initKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;
      if (!this._keys[e.code] && (e.code === 'Space')) {
        this._jumpJustPressed = true;
      }
      this._keys[e.code] = true;
    });
    window.addEventListener('keyup', (e) => {
      this._keys[e.code] = false;
    });
  }

  getInput() {
    let kx = 0;
    let kz = 0;
    if (this._keys['KeyA'] || this._keys['ArrowLeft']) kx -= 1;
    if (this._keys['KeyD'] || this._keys['ArrowRight']) kx += 1;
    if (this._keys['KeyW'] || this._keys['ArrowUp']) kz -= 1;
    if (this._keys['KeyS'] || this._keys['ArrowDown']) kz += 1;

    const jump = this._jumpJustPressed;
    this._jumpJustPressed = false;
    return {
      x: this._joyX !== 0 ? this._joyX : kx,
      z: this._joyZ !== 0 ? this._joyZ : kz,
      jump
    };
  }
}

window.LogControls = LogControls;
window.GlassControls = GlassControls;
