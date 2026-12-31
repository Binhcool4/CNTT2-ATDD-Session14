# Quản lý tiệm Giặt Là Cô Ba

Phần mềm web nhỏ ghi phiếu giặt cho tiệm Giặt Là Cô Ba (React + Vite ở frontend, Node.js HTTP server + SQLite ở backend).

## Yêu cầu

- Node.js `>= 22.13.0` (dùng sẵn `node:sqlite` và `node:test`).

## Cài đặt và chạy

```bash
npm install
npm run build
npm start
```

Mở trình duyệt tại `http://localhost:4310`.

Có thể tuỳ chỉnh bằng biến môi trường:
- `PORT`: cổng chạy server (mặc định `4310`).
- `DB_PATH`: đường dẫn tệp SQLite (mặc định `./shop.db`).

Chạy chế độ phát triển giao diện (Vite ở cổng `4311`, proxy `/api` về `4310`):

```bash
npm run dev
```

## Chạy kiểm thử

```bash
node --test tests/bug-7.test.js tests/express.test.js
```

## Chức năng chính

- Nhập phiếu giặt: tên khách, số điện thoại (10 số bắt đầu bằng `0`), dịch vụ (`wash` — Giặt 15.000 đ/kg, `wash_dry` — Giặt sấy 20.000 đ/kg, `wash_iron` — Giặt ủi 30.000 đ/kg), số kg (`0 < kg <= 100`), tuỳ chọn **Giặt gấp** (`express`).
- Quy tắc tính tiền:
  - Đơn **từ 5 kg trở lên** được **giảm 10%**.
  - Đơn **giặt gấp** cộng thêm **30% sau khi đã giảm giá** (nếu có).
  - Tiền tạm tính trên màn hình khớp với số lưu trên máy chủ.
- Hẹn trả:
  - Phiếu thường: hẹn trả sau 2 ngày.
  - Phiếu gấp: hẹn trả trong ngày và hiển thị nhãn **GẤP** trên danh sách.
- Vòng đời trạng thái phiếu: `received` (Mới nhận) -> `washing` (Đang giặt) -> `ready` (Chờ trả) -> `delivered` (Đã trả), hoặc `received` -> `cancelled` (Đã huỷ).
- Báo cáo nhanh doanh thu các phiếu đã trả trong ngày (`GET /api/report`).

## Dữ liệu

Dữ liệu lưu trong cơ sở dữ liệu SQLite (`shop.db` hoặc tệp được chỉ định qua `DB_PATH`). Khi nâng cấp từ bản cũ chưa có cột `express`, server tự động thêm cột `express` với giá trị mặc định `0` (`false`) và giữ nguyên toàn bộ giá tiền các phiếu cũ.

## Tài liệu bàn giao

- [docs/handover.md](docs/handover.md)
- [docs/delegation-log.md](docs/delegation-log.md)
- [docs/bug-ticket.md](docs/bug-ticket.md)
- [docs/change-request.md](docs/change-request.md)
