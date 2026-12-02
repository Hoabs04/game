const assert = require('assert');
const { io: Client } = require('socket.io-client');
const { server } = require('../server');

function waitForEvent(socket, event) {
  return new Promise((resolve) => socket.once(event, resolve));
}

async function runTests() {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const url = `http://127.0.0.1:${port}`;

  const c1 = new Client(url);
  const c2 = new Client(url);

  try {
    await Promise.all([waitForEvent(c1, 'connect'), waitForEvent(c2, 'connect')]);
    console.log('✅ 2 client đã kết nối Socket.io');

    const createRes = await new Promise((resolve) => {
      c1.emit('createRoom', { name: 'Tiều Phu Trái' }, resolve);
    });
    assert.strictEqual(createRes.ok, true);
    const code = createRes.room.code;
    console.log(`✅ Tạo phòng thành công: ${code}`);

    const joinRes = await new Promise((resolve) => {
      c2.emit('joinRoom', { code, name: 'Tiều Phu Phải' }, resolve);
    });
    assert.strictEqual(joinRes.ok, true);
    assert.strictEqual(joinRes.room.players.length, 2);
    console.log('✅ Người chơi 2 vào phòng thành công');

    const startP1 = waitForEvent(c1, 'gameStarted');
    const startP2 = waitForEvent(c2, 'gameStarted');
    c1.emit('startGame');
    await Promise.all([startP1, startP2]);
    console.log('✅ Cả 2 client nhận gameStarted');

    const partnerInP1 = waitForEvent(c1, 'partnerInput');
    c2.emit('playerInput', 1);
    const inVal = await partnerInP1;
    assert.strictEqual(inVal, 1);

    const worldP2 = waitForEvent(c2, 'worldState');
    c1.emit('worldState', { x: 0.2, y: 0.55, z: -12.5, yaw: 0.1, roll: -5, falls: 0, elapsedMs: 3200 });
    const w = await worldP2;
    assert.strictEqual(w.z, -12.5);
    console.log('✅ Đồng bộ input Tiến/Lùi và trạng thái khúc gỗ 3D thành công');

    const victoryP2 = waitForEvent(c2, 'courseVictory');
    c1.emit('courseVictory', { elapsedMs: 28450, falls: 2 });
    const vic = await victoryP2;
    assert.strictEqual(vic.falls, 2);
    console.log('✅ Sự kiện về đích hoạt động chính xác');

    console.log('\n🎉 TẤT CẢ BÀI TEST LOG RIDERS 3D ĐỀU PASS!');
  } finally {
    c1.disconnect();
    c2.disconnect();
    server.close();
  }
}

runTests().catch((err) => {
  console.error('❌ Test failed:', err);
  process.exit(1);
});
