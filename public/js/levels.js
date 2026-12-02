/**
 * Dữ liệu 3 màn chơi phiêu lưu hài hước cho "Đôi Bạn Bất Ổn".
 * Hệ tọa độ ảo: cao 540px, rộng 1400-1600px (camera cuộn ngang theo nhân vật).
 */
window.LEVELS = [
  {
    id: 0,
    name: 'Màn 1/3: Khu Rừng Lầy Lội',
    bgTop: '#2b5876',
    bgBottom: '#4e4376',
    groundColor: '#3a7d44',
    dirtColor: '#5c3d2e',
    width: 1500,
    height: 540,
    spawns: [
      { x: 70, y: 380 },
      { x: 130, y: 380 }
    ],
    story: {
      speaker: '🐸 Cóc Bảo Vệ',
      text: 'Muốn qua rừng tìm Vua Mèo Béo? Hối lộ 2 quả chuối đi, rồi cả 2 cùng vào cổng nha!'
    },
    requiredItems: 2,
    platforms: [
      { x: 0, y: 460, w: 460, h: 80 },
      { x: 560, y: 460, w: 440, h: 80 },
      { x: 1100, y: 460, w: 400, h: 80 },
      // Bệ cao lấy chuối 1
      { x: 250, y: 320, w: 150, h: 24 },
      { x: 430, y: 230, w: 150, h: 24 },
      // Bệ bên kia cửa sập
      { x: 820, y: 340, w: 140, h: 24 },
      // Tường trên cửa sập để bắt buộc đi qua cửa
      { x: 730, y: 0, w: 36, h: 320 }
    ],
    movingPlatforms: [],
    hazards: [
      // Hố bùn lầy
      { x: 460, y: 495, w: 100, h: 45, type: 'mud', label: 'Bùn Lầy' },
      { x: 1000, y: 495, w: 100, h: 45, type: 'mud', label: 'Bùn Lầy' }
    ],
    bouncePads: [
      { x: 310, y: 442, w: 54, h: 18, power: -760 }
    ],
    buttons: [
      { id: 'btn_m1_1', x: 600, y: 446, w: 48, h: 14, color: '#ff595e', targetDoor: 'door_m1' },
      { id: 'btn_m1_2', x: 860, y: 446, w: 48, h: 14, color: '#ffca3a', targetDoor: 'door_m1' }
    ],
    doors: [
      { id: 'door_m1', x: 730, y: 320, w: 36, h: 140, color: '#ff595e' }
    ],
    levers: [],
    crates: [],
    items: [
      { id: 'banana_1', x: 490, y: 185, emoji: '🍌', name: 'Chuối Vàng' },
      { id: 'banana_2', x: 875, y: 295, emoji: '🍌', name: 'Chuối Ngự' }
    ],
    boss: null,
    goal: { x: 1350, y: 375, w: 80, h: 85, emoji: '🐸', label: 'Cóc Bảo Vệ' }
  },
  {
    id: 1,
    name: 'Màn 2/3: Hang Động Ngáo Ngơ',
    bgTop: '#1f1c2c',
    bgBottom: '#4a2c40',
    groundColor: '#5c5470',
    dirtColor: '#352f44',
    width: 1600,
    height: 540,
    spawns: [
      { x: 65, y: 380 },
      { x: 125, y: 380 }
    ],
    story: {
      speaker: '🦇 Dơi Mù',
      text: 'Nhảy lên đầu bạn để trèo vách cao, rồi đẩy thùng gỗ đè nút mở cửa đá nha hai đứa!'
    },
    requiredItems: 1,
    platforms: [
      { x: 0, y: 460, w: 380, h: 80 },
      // Vách cao cần nhảy lên đầu nhau
      { x: 240, y: 345, w: 140, h: 24 },
      { x: 420, y: 260, w: 300, h: 28 },
      // Sàn giữa chứa nút & cửa
      { x: 780, y: 460, w: 440, h: 80 },
      // Sàn đích
      { x: 1320, y: 460, w: 280, h: 80 },
      // Tường chắn phía trên cửa
      { x: 1080, y: 0, w: 38, h: 320 }
    ],
    movingPlatforms: [
      { id: 'mp_1', x: 640, y: 360, w: 110, h: 20, minX: 600, maxX: 740, speed: 75 }
    ],
    hazards: [
      { x: 380, y: 495, w: 400, h: 45, type: 'lava', label: 'Dung Nham' },
      { x: 1220, y: 495, w: 100, h: 45, type: 'lava', label: 'Dung Nham' }
    ],
    bouncePads: [
      { x: 1150, y: 442, w: 54, h: 18, power: -730 }
    ],
    buttons: [
      { id: 'btn_m2', x: 930, y: 446, w: 54, h: 14, color: '#06d6a0', targetDoor: 'door_m2' }
    ],
    doors: [
      { id: 'door_m2', x: 1080, y: 320, w: 38, h: 140, color: '#06d6a0' }
    ],
    levers: [],
    crates: [
      { id: 'crate_1', x: 520, y: 212, w: 44, h: 44 }
    ],
    items: [
      { id: 'key_cave', x: 560, y: 210, emoji: '🔑', name: 'Chìa Khóa Hang' }
    ],
    boss: null,
    goal: { x: 1440, y: 375, w: 80, h: 85, emoji: '🚪', label: 'Cổng Lâu Đài' }
  },
  {
    id: 2,
    name: 'Màn 3/3: Lâu Đài Vua Mèo Béo',
    bgTop: '#3a1c71',
    bgBottom: '#d76d77',
    groundColor: '#7b506f',
    dirtColor: '#48284a',
    width: 1400,
    height: 540,
    spawns: [
      { x: 70, y: 380 },
      { x: 130, y: 380 }
    ],
    story: {
      speaker: '🐙 Quản Gia Bạch Tuộc',
      text: 'Đứng lại! Muốn cứu Vua Mèo Béo? Dụ ta vào dưới cái Chảo Khổng Lồ rồi kéo cần gạt thử xem!'
    },
    requiredItems: 0,
    platforms: [
      { x: 0, y: 460, w: 1400, h: 80 },
      // Bệ bên trái để kéo cần gạt thả chảo
      { x: 180, y: 340, w: 180, h: 24 },
      { x: 380, y: 240, w: 190, h: 24 },
      // Bệ né cá thối bên phải
      { x: 980, y: 330, w: 160, h: 24 }
    ],
    movingPlatforms: [],
    hazards: [],
    bouncePads: [
      { x: 230, y: 442, w: 54, h: 18, power: -720 }
    ],
    buttons: [],
    doors: [],
    levers: [
      { id: 'lever_pan', x: 455, y: 200, w: 40, h: 40, cooldown: 0 }
    ],
    crates: [],
    items: [],
    boss: {
      name: 'Quản Gia Bạch Tuộc',
      emoji: '🐙',
      x: 780,
      y: 380,
      w: 76,
      h: 80,
      minX: 540,
      maxX: 1020,
      speed: 120,
      trapX: 720,
      trapW: 160,
      maxHp: 3
    },
    goal: { x: 1240, y: 375, w: 90, h: 85, emoji: '🐱', label: 'Vua Mèo Béo' }
  }
];
