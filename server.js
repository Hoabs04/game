const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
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
    side: p.slot === 0 ? 'Trái 🪵' : 'Phải 🪵'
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

io.on('connection', (socket) => {
  let currentRoomCode = null;

  socket.on('createRoom', ({ name }, callback) => {
    const code = generateRoomCode();
    const playerName = (name || 'Tiều Phu 1').trim().slice(0, 14) || 'Tiều Phu 1';

    const room = {
      code,
      status: 'lobby',
      gameType: 'log',
      levelIndex: 0,
      players: [
        {
          id: socket.id,
          slot: 0,
          name: playerName
        }
      ]
    };

    rooms.set(code, room);
    currentRoomCode = code;
    socket.join(code);

    if (typeof callback === 'function') {
      callback({ ok: true, slot: 0, room: getRoomSnapshot(room) });
    }
  });

  socket.on('joinRoom', ({ code, name }, callback) => {
    const cleanCode = (code || '').trim().toUpperCase();
    const room = rooms.get(cleanCode);

    if (!room) {
      if (typeof callback === 'function') {
        callback({ ok: false, error: 'Không tìm thấy phòng có mã này!' });
      }
      return;
    }

    if (room.players.length >= 2) {
      if (typeof callback === 'function') {
        callback({ ok: false, error: 'Phòng đã đủ 2 người rồi đại ka ơi!' });
      }
      return;
    }

    const playerName = (name || 'Tiều Phu 2').trim().slice(0, 14) || 'Tiều Phu 2';
    room.players.push({
      id: socket.id,
      slot: 1,
      name: playerName
    });

    currentRoomCode = cleanCode;
    socket.join(cleanCode);

    const snapshot = getRoomSnapshot(room);
    if (typeof callback === 'function') {
      callback({ ok: true, slot: 1, room: snapshot });
    }
    io.to(cleanCode).emit('roomUpdated', snapshot);
  });

  socket.on('selectGame', (gameType) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players[0]?.id !== socket.id) return;
    room.gameType = gameType === 'glass' ? 'glass' : 'log';
    io.to(room.code).emit('roomUpdated', getRoomSnapshot(room));
  });

  socket.on('selectLevel', (idx) => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players[0]?.id !== socket.id) return;
    room.levelIndex = Math.max(0, Math.min(15, Number(idx) || 0));
    io.to(room.code).emit('roomUpdated', getRoomSnapshot(room));
  });

  socket.on('startGame', () => {
    const room = rooms.get(currentRoomCode);
    if (!room || room.players.length < 2) return;
    room.status = 'playing';
    io.to(room.code).emit('gameStarted', getRoomSnapshot(room));
  });

  // Người chơi 2 (slot 1) gửi input Tiến/Lùi cho Host (slot 0) xử lý vật lý chung
  socket.on('playerInput', (inputState) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).emit('partnerInput', inputState);
  });

  // Host (slot 0) đồng bộ trạng thái 3D của khúc gỗ & bẫy cho Người chơi 2
  socket.on('worldState', (state) => {
    if (!currentRoomCode) return;
    socket.to(currentRoomCode).emit('worldState', state);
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
    if (!room) return;
    room.levelIndex = ((room.levelIndex || 0) + 1) % 16;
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

    room.players = room.players.filter((p) => p.id !== socket.id);
    if (room.players.length === 0) {
      rooms.delete(currentRoomCode);
    } else {
      room.players[0].slot = 0;
      room.status = 'lobby';
      io.to(currentRoomCode).emit('partnerDisconnected', getRoomSnapshot(room));
    }
  });
});

if (require.main === module) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`\n🪵 Server "Log Riders VN - Lăn Khúc Gỗ" đang chạy tại:`);
    console.log(`   - Máy tính:   http://localhost:${PORT}`);
    for (const url of getLanUrls(PORT)) {
      console.log(`   - Điện thoại: ${url}`);
    }
    console.log('');
  });
}

module.exports = { app, server, io };
