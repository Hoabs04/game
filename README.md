# 🎮 Đôi Bạn Tấu Hài 3D — Game Co-op 2 Người Chơi Trên Điện Thoại

Hub game **3D Co-op Online 2 người chơi** chạy trực tiếp trên trình duyệt điện thoại & máy tính, sử dụng **Node.js + Express + Socket.io + Three.js**.

## 🕹️ 2 Tựa Game Trong Cùng 1 Web

### 1. 🪵 Lăn Khúc Gỗ 3D (Log Riders VN)
- **16 màn chơi** chia làm **4 Chương địa hình**:
  - 🌲 Chương 1 (Màn 1–4): Rừng Thông Xanh
  - 🌅 Chương 2 (Màn 5–8): Hẻm Núi Hoàng Hôn
  - ❄️ Chương 3 (Màn 9–12): Đỉnh Núi Băng Trơn *(quán tính trượt băng)*
  - 🌋 Chương 4 (Màn 13–16): Hang Núi Lửa Tử Thần
- Hai nhân vật **Chibi** đứng chung trên 1 khúc gỗ tròn, phối hợp **Tiến / Lùi** để giữ thăng bằng qua cầu 2 thanh gỗ hẹp và né bẫy khúc gỗ gai đung đưa.

### 2. 🪟 Ship Tấm Kính 3D (Carry The Glass VN)
- Hai công nhân **Chibi** đội mũ bảo hộ xanh & cam cùng khiêng **1 tấm kính trong suốt** vượt các bệ nổi trên biển nhiệt đới.
- Vượt **băng chuyền đẩy ngang**, **ống trụ lăn**, **dốc đỏ nhảy xa** và **cầu hẹp** về **Tháp Hải Đăng**.
- Đi lệch nhịp quá xa hoặc nhảy lệch pha sẽ làm **vỡ kính choang** và hồi sinh tại Checkpoint!

## 📱 Điều khiển
- **Điện thoại:**
  - *Lăn Khúc Gỗ:* 2 nút lớn **LÙI LẠI ⬇️** và **TIẾN LÊN ⬆️**.
  - *Ship Tấm Kính:* **Joystick 2D** bên trái + nút **NHẢY 🦘** bên phải.
  - Hỗ trợ bảng **Quick Emote** cà khịa đồng đội nhanh.
- **Máy tính:** `W/A/S/D` hoặc Phím mũi tên + `Space` để nhảy.

## 🚀 Cài đặt & Chạy Local

```bash
npm install
npm start
```

Mở trình duyệt tại `http://localhost:3000` (hoặc truy cập địa chỉ IP LAN hiển thị trên terminal để chơi trên 2 điện thoại cùng Wi-Fi).

### Chạy kiểm thử tự động
```bash
npm test
```

## ☁️ Triển khai lên Render
- **Build Command:** `npm install`
- **Start Command:** `npm start`
- Server tự động đọc `process.env.PORT` và lắng nghe trên `0.0.0.0`.
