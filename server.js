const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' },
  pingTimeout: 20000,
  pingInterval: 10000
});

const PORT = process.env.PORT || 3000;
const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

app.use(express.static(path.join(__dirname, 'public')));
app.use('/vendor/three', express.static(path.join(__dirname, 'node_modules/three/build')));

function getLanUrls(port) {
  const interfaces = os.networkInterfaces();
  const urls = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        urls.push(`http://${iface.address}:${port}`);
      }
    }
  }
  return urls;
}

app.get('/api/info', (req, res) => {
  res.json({
    port: PORT,
    lanUrls: getLanUrls(PORT)
  });
});

const rooms = new Map();

function generateRoomCode() {
  let code = '';
  do {
    code = '';
    for (let i = 0; i < 4; i++) {
      code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    }
  } while (rooms.has(code));
  return code;
}

function sanitizePlayer(p) {
  return {
    id: p.id,
    slot: p.slot,
    name: p.name,
    side: p.slot === 0 ? 'Trái 🪵' : 'Phải 🪵',
    online: !p.disconnected
  };
}

function getRoomSnapshot(room) {
  return {
    code: room.code,
    status: room.status,
    gameType: room.gameType || 'log',
    levelIndex: room.levelIndex || 0,
    players: room.players.map(sanitizePlayer)
  };
}

// Dọn dẹp phòng trống quá 2 phút (giúp điện thoại chuyển sang Zalo gửi mã không bị mất phòng)
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const allOffline = room.players.every((p) => p.disconnected);
    if (allOffline && now - (room.lastActiveAt || now) > 120000) {
      rooms.delete(code);
    }
  }
}, 15000);

io.on('connection', (socket) => {
  let currentRoomCode = null;

  socket.on('createRoom', ({ name, token }, callback) => {
    const code = generateRoomCode();
    const playerName = (name || 'Tiều Phu 1').trim().slice(0, 14) || 'Tiều Phu 1';
    const playerToken = token || socket.id;

    const room = {
      code,
      status: 'lobby',
      gameType: 'log',
      levelIndex: 0,
      lastActiveAt: Date.now(),
      players: [
        {
          id: socket.id,
          token: playerToken,
          slot: 0,
          name: playerName,
          disconnected: false,
          disconnectTimer: null
        }
      ]
    };

    rooms.set(code, room);
    currentRoomCode = code;
    socket.join(code);

    if (typeof callback === 'function') {
      callback({ ok: true, slot: 0, token: playerToken, room: getRoomSnapshot(room) });
    }
  });

  socket.on('joinRoom', ({ code, name, token }, callback) => {
    const cleanCode = (code || '').replace(/\s+/g, '').toUpperCase();
    const room = rooms.get(cleanCode);

    if (!room) {
      if (typeof callback === 'function') {
        callback({ ok: false, error: `Không tìm thấy phòng "${cleanCode}"! Hãy kiểm tra lại mã.` });
      }
      return;
    }

    room.lastActiveAt = Date.now();

    // Nếu người chơi cũ kết nối lại bằng token
    if (token) {
      const existing = room.players.find((p) => p.token === token);
      if (existing) {
        if (existing.disconnectTimer) {
          clearTimeout(existing.disconnectTimer);
          existing.disconnectTimer = null;
        }
        existing.id = socket.id;
        existing.disconnected = false;
        currentRoomCode = cleanCode;
        socket.join(cleanCode);
        const snapshot = getRoomSnapshot(room);
        if (typeof callback === 'function') {
          callback({ ok: true, slot: existing.slot, token: existing.token, room: snapshot });
        }
        io.to(cleanCode).emit('roomUpdated', snapshot);
        return;
      }
    }

    if (room.players.length >= 2) {
      if (typeof callback === 'function') {
        callback({ ok: false, error: 'Phòng đã đủ 2 người rồi đại ka ơi!' });
      }
      return;
    }

    const playerName = (name || 'Tiều Phu 2').trim().slice(0, 14) || 'Tiều Phu 2';
    const playerToken = token || socket.id;
    room.players.push({
      id: socket.id,
      token: playerToken,
      slot: 1,
      name: playerName,
      disconnected: false,
      disconnectTimer: null
    });

    currentRoomCode = cleanCode;
    socket.join(cleanCode);

    const snapshot = getRoomSnapshot(room);
    if (typeof callback === 'function') {
      callback({ ok: true, slot: 1, token: playerToken, room: snapshot });
    }
    io.to(cleanCode).emit('roomUpdated', snapshot);
  });

  socket.on('rejoinRoom', ({ code, token }, callback) => {
    const cleanCode = (code || '').replace(/\s+/g, '').toUpperCase();
    const room = rooms.get(cleanCode);
    if (!room) {
      if (typeof callback === 'function') callback({ ok: false });
      return;
    }
    const player = room.players.find((p) => p.token === token);
    if (!player) {
      if (typeof callback === 'function') callback({ ok: false });
      return;
    }
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
    player.id = socket.id;
    player.disconnected = false;
    room.lastActiveAt = Date.now();
    currentRoomCode = cleanCode;
    socket.join(cleanCode);

    const snapshot = getRoomSnapshot(room);
    if (typeof callback === 'function') {
      callback({ ok: true, slot: player.slot, room: snapshot });
    }
    io.to(cleanCode).emit('roomUpdated', snapshot);
  });

  socket.on('selectGame', (gameType) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players[0]?.id !== socket.id) return;
    room.gameType = gameType === 'glass' ? 'glass' : 'log';
    room.levelIndex = 0;
    room.lastActiveAt = Date.now();
    io.to(room.code).emit('roomUpdated', getRoomSnapshot(room));
  });

  socket.on('selectLevel', (idx) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players[0]?.id !== socket.id) return;
    const maxIdx = room.gameType === 'glass' ? 11 : 15;
    room.levelIndex = Math.max(0, Math.min(maxIdx, Number(idx) || 0));
    room.lastActiveAt = Date.now();
    io.to(room.code).emit('roomUpdated', getRoomSnapshot(room));
  });

  socket.on('startGame', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players.length < 2) return;
    room.status = 'playing';
    room.lastActiveAt = Date.now();
    io.to(room.code).emit('gameStarted', getRoomSnapshot(room));
  });

  socket.on('playerInput', (inputState) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).volatile.emit('partnerInput', inputState);
  });

  socket.on('worldState', (state) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).volatile.emit('worldState', state);
  });

  socket.on('glassBroken', ({ reason, falls, checkpointIdx }) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).emit('glassBroken', { reason, falls, checkpointIdx });
  });

  // WebRTC Voice Chat signaling giữa 2 người trong phòng
  socket.on('voiceSignal', (payload) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).emit('voiceSignal', payload);
  });

  socket.on('sendEmote', ({ emoji, text }) => {
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    const player = room.players.find((p) => p.id === socket.id);
    io.to(room.code).emit('emoteReceived', {
      slot: player ? player.slot : 0,
      emoji: emoji || '🤣',
      text: (text || '').slice(0, 36)
    });
  });

  socket.on('courseVictory', ({ elapsedMs, falls }) => {
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.status = 'victory';
    io.to(room.code).emit('courseVictory', {
      levelIndex: room.levelIndex || 0,
      elapsedMs,
      falls
    });
  });

  socket.on('nextLevel', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.status !== 'victory') return;
    const total = room.gameType === 'glass' ? 12 : 16;
    room.levelIndex = ((room.levelIndex || 0) + 1) % total;
    room.status = 'playing';
    io.to(room.code).emit('courseRestarted', getRoomSnapshot(room));
  });

  socket.on('restartCourse', () => {
    const room = rooms.get(currentRoomCode);
    if (!room) return;
    room.status = 'playing';
    io.to(room.code).emit('courseRestarted', getRoomSnapshot(room));
  });

  socket.on('disconnect', () => {
    if (!currentRoomCode) return;
    const room = rooms.get(currentRoomCode);
    if (!room) return;

    const player = room.players.find((p) => p.id === socket.id);
    if (!player) return;

    player.disconnected = true;
    room.lastActiveAt = Date.now();

    // Nếu đang ở sảnh chờ (lobby), giữ phòng 90s để điện thoại chuyển sang Zalo gửi mã không bị mất phòng
    const graceMs = room.status === 'lobby' ? 90000 : 10000;
    player.disconnectTimer = setTimeout(() => {
      const r = rooms.get(room.code);
      if (!r) return;
      r.players = r.players.filter((p) => p.token !== player.token);
      if (r.players.length === 0) {
        rooms.delete(r.code);
      } else {
        r.players[0].slot = 0;
        if (r.status !== 'lobby') {
          r.status = 'lobby';
          io.to(r.code).emit('partnerDisconnected', getRoomSnapshot(r));
        } else {
          io.to(r.code).emit('roomUpdated', getRoomSnapshot(r));
        }
      }
    }, graceMs);
  });
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🎮 Server "Đôi Bạn Tấu Hài 3D" đang chạy tại:`);
    console.log(`   - Máy tính:   http://localhost:${PORT}`);
    for (const url of getLanUrls(PORT)) {
      console.log(`   - Điện thoại: ${url}`);
    }
    console.log('');
  });
}

module.exports = { app, server, io };
