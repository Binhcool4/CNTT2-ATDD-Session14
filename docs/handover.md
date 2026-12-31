# Tài liệu bàn giao: Giặt Là Cô Ba

Người bàn giao: Học viên thực hiện                     Ngày: 31/12/2026

## App làm gì

Web nội bộ ghi phiếu giặt cho tiệm Giặt Là Cô Ba gồm:
- Nhập phiếu mới (tên khách, số điện thoại, loại dịch vụ, số kg, tuỳ chọn giặt gấp), tự động tính tạm tính.
- Tìm kiếm theo tên hoặc số điện thoại, lọc theo trạng thái phiếu.
- Chuyển trạng thái phiếu theo đúng luồng và huỷ phiếu khi còn ở trạng thái Mới nhận.
- Xem báo cáo số phiếu đã trả và doanh thu trong ngày.

## Cách chạy và kiểm

```bash
npm install
npm run build
npm start
```

Mở `http://localhost:4310` (hoặc cổng đặt qua biến môi trường `PORT`). Dữ liệu SQLite nằm ở `shop.db` (hoặc `DB_PATH`).

Chạy kiểm thử tự động:

```bash
node --test tests/bug-7.test.js tests/express.test.js
```

Kết quả gần nhất: `3 pass, 0 fail`.

## Sơ đồ

```mermaid
flowchart LR
    UI["Giao diện React (src/App.jsx)"] -->|"fetch /api/*"| API["Node HTTP Server (server.js)"]
    API -->|"node:sqlite (DatabaseSync)"| DB[("SQLite: shop.db / DB_PATH")]
    UI -.->|"vite build -> dist/"| API
```

Vòng đời một phiếu giặt:

```mermaid
stateDiagram-v2
    [*] --> received: POST /api/orders (Mới nhận)
    received --> washing: Chuyển sang Đang giặt
    received --> cancelled: Huỷ phiếu
    washing --> ready: Chuyển sang Chờ trả
    ready --> delivered: Chuyển sang Đã trả (ghi delivered_date)
    delivered --> [*]
    cancelled --> [*]
```

Ba điều agent giải thích mà tôi đã tự đối chiếu:

| Điều agent nói | Tôi kiểm bằng cách | Đúng hay sai |
|---|---|---|
| Server chạy ở cổng mặc định `4310`, không phải `3000` | Xem `server.js:9` (`process.env.PORT \|\| 4310`) và chạy `npm start` thấy log `Dang chay o http://localhost:4310` | Đúng |
| Dữ liệu lưu bằng SQLite (`shop.db`) chứ không phải `data.json` | Xem `server.js:4,10` dùng `DatabaseSync` từ `node:sqlite`, sau khi chạy server xuất hiện tệp `shop.db` | Đúng |
| Bị lệch điều kiện giảm giá 10% tại mốc 5 kg giữa UI và server | Đối chiếu `src/App.jsx:28` (`w >= 5`) với `server.js:59` (`weight > 5`) và chạy `tests/bug-7.test.js` thấy trả về `100000` thay vì `90000` | Đúng |

## README cũ sai ở đâu

1. **Lệnh chạy sai:** `README.md` dòng 8 ghi `npm run server`, nhưng `package.json` chỉ có `start`, `dev`, `build`. Cần chạy `npm run build` rồi `npm start`.
2. **Cổng sai:** `README.md` dòng 10 ghi `http://localhost:3000`, thực tế `server.js` dòng 9 dùng cổng `4310` (môi trường dev Vite dùng `4311` ở `package.json` dòng 7).
3. **Mốc giảm giá sai:** `README.md` dòng 15 ghi giảm 10% cho đơn từ 10 kg, thực tế bảng giá ở quầy và `src/App.jsx` dòng 28 giảm 10% từ **5 kg**.
4. **Thiếu trạng thái phiếu:** `README.md` dòng 16 chỉ ghi `đang nhận -> đang giặt -> đã trả`, thiếu `ready` (Chờ trả) và `cancelled` (Đã huỷ) trong `server.js` dòng 99-101 và `src/App.jsx` dòng 4-5.
5. **Chức năng đã bỏ vẫn còn ghi:** `README.md` dòng 17 ghi có xuất CSV doanh thu cuối tháng, nhưng route `/api/export` trong `server.js` dòng 115-117 đã bị comment bỏ.
6. **Nơi lưu dữ liệu sai:** `README.md` dòng 21 ghi lưu trong `data.json`, thực tế dùng SQLite (`shop.db` hoặc `DB_PATH`).
7. **Thiếu yêu cầu phiên bản Node.js:** `README.md` không nhắc cần Node.js `>= 22.13.0` (`package.json` dòng 11) để dùng `node:sqlite`.

## Phiếu lỗi #7

- **Cách tái hiện:** Nhập phiếu dịch vụ `Giặt sấy`, số kg `5`. Tạm tính trên UI hiển thị `90.000 đ`, nhưng gọi `POST /api/orders` lưu thành `100.000 đ`. Đã viết test tái hiện tại `tests/bug-7.test.js` và chạy thấy trượt. (Lưu ý: không kết nối được Chrome remote debugging trong môi trường này nên chưa tự chụp ảnh trình duyệt; cần bổ sung ảnh vào `docs/evidence/` trước khi nộp nếu giảng viên yêu cầu ảnh màn hình.)
- **Nguyên nhân (lời của tôi):** Trong `server.js` hàm `calc`, điều kiện giảm 10% viết là `weight > 5` (chỉ giảm khi **lớn hơn** 5 kg), trong khi bảng giá tiệm và phần tạm tính ở `src/App.jsx` là `w >= 5` (**từ** 5 kg trở lên). Do đó đơn đúng 5 kg bị thiếu giảm giá 10%.
- **Đã sửa gì:** Sửa 1 dòng trong `server.js` từ `if (weight > 5)` thành `if (weight >= 5)`. Commit riêng: `dc310b1`.
- **Test đỏ trước, xanh sau:**
  - Trước khi sửa (`node --test tests/bug-7.test.js`):
    ```
    ✖ Bug #7: 5 kg orders receive 10% discount matching the price sheet and UI preview
    AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
    100000 !== 90000
    fail 1
    ```
  - Sau khi sửa (không sửa file test):
    ```
    ✔ Bug #7: 5 kg orders receive 10% discount matching the price sheet and UI preview
    pass 1, fail 0
    ```
- **Phiếu đã lưu sai trước đó: xử lý thế nào, ai quyết:** Phiếu #4 của chị Hạnh (`wash_dry`, `5 kg`, `total: 100000`) được giữ nguyên trong `shop.db`, không tự ý sửa dữ liệu lịch sử. Chủ tiệm (cô Ba) sẽ quyết định hoàn/bớt 10.000 đ cho chị Hạnh hoặc điều chỉnh sổ sách.

## Yêu cầu đổi: giặt gấp

- **Đã đổi gì:** Commit riêng `189642e`:
  - `server.js`: thêm cột `express INTEGER NOT NULL DEFAULT 0` (có migration tự động nếu DB cũ chưa có cột); `calc(service, weight, express)` cộng thêm 30% **sau khi** đã giảm 10% (nếu `weight >= 5`); `POST /api/orders` nhận `express` (`true`/`false`, mặc định `false`, trả `400` nếu sai kiểu); `pickupDate` là `day(0)` nếu gấp và `day(2)` nếu thường; `toJson` trả thêm trường `express` dạng boolean.
  - `src/App.jsx`: thêm checkbox **Giặt gấp (+30%)**, cập nhật công thức tạm tính khớp server, hiển thị nhãn **GẤP** trên thẻ phiếu.
  - `src/style.css`: thêm style cho checkbox và nhãn `.express-badge`.
  - `tests/express.test.js`: kiểm 3 kg gấp (`78000`), 5 kg gấp (`117000`), mặc định `express: false` hẹn +2 ngày, validate `express` sai kiểu, và migration DB cũ giữ nguyên giá.
- **Dữ liệu cũ được giữ bằng cách nào, tôi đã thử ra sao:**
  - Trước khi chạy bản mới trên `shop.db`, đã sao lưu sang `shop.db.bak`.
  - Khi server khởi động, kiểm tra `PRAGMA table_info(orders)`; nếu thiếu cột `express` thì chạy `ALTER TABLE orders ADD COLUMN express INTEGER NOT NULL DEFAULT 0`.
  - Đã thử khởi động server mới trỏ `DB_PATH` vào `shop.db` cũ: cả 4 phiếu cũ giữ nguyên `total` (Chị Hạnh `100000`, Bác Tâm `126000`, Chị Mai `60000`, Anh Dũng `45000`) và đều có `express: false`. Ngoài ra có test tự động riêng `Migration: legacy database without express column keeps old orders and totals` trong `tests/express.test.js`.
- **Cách quay lại bản trước:**
  1. Dừng server.
  2. Chép đè `shop.db.bak` trở lại `shop.db` (hoặc dùng DB trước khi nâng cấp).
  3. Checkout commit `dc310b1` (hoặc `e4b4927`), chạy lại `npm run build` rồi `npm start`.

## Rủi ro và nợ kỹ thuật (chưa làm)

1. **Nhân đôi logic tính tiền:** Công thức `calc` vẫn nằm ở cả `server.js` và `src/App.jsx`. Rủi ro bị lệch giá/giảm giá nếu sau này chỉ sửa một nơi. Đề xuất: tách hàm dùng chung (`shared/pricing.js`) ở đợt refactor sau.
2. **Validate đầu vào chưa chặt:** `POST /api/orders` chưa ép kiểu/trim `b.phone`, hàm `body(req)` không giới hạn kích thước payload và nuốt lỗi parse JSON thành `{}`.
3. **Seed data cũ vẫn chứa lỗi giá chị Hạnh:** Dòng seed trong `server.js` giữ nguyên `100000` cho chị Hạnh để không phá lịch sử ban đầu; cần thống nhất với chủ tiệm khi reset dữ liệu mẫu.
4. **Phục vụ file tĩnh đơn giản:** Chưa map MIME type cho `.svg`, `.png`, `.ico`, `.json` và kiểm tra path traversal chỉ dựa vào `file.indexOf('..') >= 0`.
5. **Chưa có cơ chế ảnh chụp tự động trong `docs/evidence/`:** Cần mở `http://localhost:4310` trên Chrome để chụp ảnh giao diện (màn hình có nhãn `GẤP`, tạm tính 5 kg = `90.000 đ`, 5 kg gấp = `117.000 đ`) đưa vào `docs/evidence/` trước khi nộp bài.
