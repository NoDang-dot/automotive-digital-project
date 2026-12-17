# Đồ án Công nghệ ô tô số — UTH

**Đề tài:** Xây dựng hệ thống quản lý hành trình, quyết toán chi phí và phân tích hiệu suất kinh tế giữa xe xăng và xe điện cá nhân.  
**SSOT:** v1.0 (đã duyệt 6 quyết định bổ sung).  
**Stack:** React + Vite, Node.js 24 + Express, MySQL 8/InnoDB, JavaScript TCO engine, Python đối chiếu độc lập.

## 1. Cấu trúc

```text
automotive-digital-project/
├── backend/
│   ├── src/app.cjs                  # REST API, JWT, MySQL
│   ├── src/services/tco-engine.mjs  # Engine chuẩn JavaScript
│   ├── sql/schema.sql               # 7 bảng SSOT
│   ├── sql/migration-001-add-settlement-history.sql
│   ├── seeds/seed-demo.mjs
│   └── tests/tco-engine.test.mjs
├── frontend/
│   ├── src/App.jsx                  # 4 module giao diện
│   ├── src/Dashboard.jsx            # Dashboard, Chart.js, Excel/PDF
│   ├── src/Expenses.jsx             # Chi phí/quyết toán
│   └── public/fonts/DejaVuSans.ttf  # Font PDF tiếng Việt offline
├── model/
│   ├── scenarios.json              # Tham số mô phỏng tập trung
│   └── tco_engine.py               # Python độc lập để cross-check
├── scripts/
│   ├── generate-experimental.mjs
│   ├── generate-experimental.py
│   └── generate-charts.py
├── experimental_output.json
└── docs/
    ├── api/API.md
    ├── charts/                     # PNG 300 DPI
    └── README-architecture.md
```

## 2. Yêu cầu môi trường

- Node.js **24.x** theo SSOT. Môi trường tạo và kiểm thử bộ mã hiện tại là Node.js 22.16.0; cần chạy lại trên Node 24 trước nghiệm thu cuối.
- MySQL 8.0.16 trở lên (InnoDB, CHECK constraint).
- Python 3.10 trở lên; `matplotlib`, `numpy`.
- Trình duyệt hiện đại.

## 3. Cài đặt

Từ thư mục gốc dự án:

```bash
cp .env.example .env
# Chỉnh DB_PASSWORD và JWT_SECRET trong .env
npm install
cd frontend
npm install
cd ..
```

Đặt `JWT_SECRET` thành chuỗi ngẫu nhiên mạnh tối thiểu 32 ký tự. Không dùng secret mẫu trong môi trường thật.

## 4. Tạo cơ sở dữ liệu

```bash
mysql -u root -p < backend/sql/schema.sql
```

Nếu cơ sở dữ liệu cũ đã tồn tại, **không chạy đè schema.sql**. Sao lưu trước, đối chiếu 7 bảng và chạy migration tương ứng sau khi kiểm tra trùng `trip_id`/ràng buộc hiện có.

## 5. Tạo dữ liệu demo

```bash
npm run seed
```

Tài khoản demo được seed:

- `demo@automotive.local` / `Demo12345!`
- `demo2@automotive.local` / `Demo12345!`

Đổi mật khẩu demo trước khi đưa lên môi trường dùng thật. Dữ liệu seed là dữ liệu mô phỏng, không phải dữ liệu giao dịch thật.

## 6. Chạy backend và frontend

Terminal 1:

```bash
npm run start:api
```

Backend: `http://localhost:3000`; kiểm tra `GET http://localhost:3000/api/health`.

Terminal 2:

```bash
cd frontend
npm run dev
```

Frontend: `http://localhost:5173`. Vite proxy `/api` tới backend `localhost:3000`.

## 7. Chạy kiểm thử

```bash
npm test
```

Bộ kiểm thử TCO JavaScript gồm 21 unit tests; Python có 6 test độc lập. Đây là kết quả chạy được trong môi trường hiện tại (Node 22.16.0), không thay thế kiểm thử MySQL/HTTP/JWT/React.

Khi đã cài dependencies, nạp schema và chạy backend, có thể chạy `npm run test:integration` trên **database thử nghiệm dùng một lần** để kiểm tra đăng nhập, phân quyền, 120 km mẫu, FINAL, dashboard và hai yêu cầu chốt đồng thời.

Kiểm chứng chéo độc lập và tạo JSON:

```bash
npm run generate:verified
```

Tạo biểu đồ 300 DPI:

```bash
npm run charts
npm run summary
```

Hoặc chạy toàn bộ nhóm kiểm thử đã có:

```bash
npm run verify
```

## 8. Dữ liệu mô hình và quy tắc đọc kết quả

`model/scenarios.json` là nguồn đầu vào duy nhất. `backend/src/services/tco-engine.mjs` là engine chuẩn. `model/tco_engine.py` được viết độc lập để kiểm chứng. `experimental_output.json` được sinh từ engine JavaScript; script Python chạy lại engine và so sánh TCO/NPV với sai lệch yêu cầu nhỏ hơn 1 VNĐ.

Kịch bản cơ sở 5 năm tái lập được số TV4:

- ICE TCO danh nghĩa: 566.587.747,98 VNĐ.
- BEV TCO danh nghĩa: 485.759.842,51 VNĐ.
- Chênh lệch BEV − ICE: −80.827.905,46 VNĐ.
- ICE NPV: 598.001.440,78 VNĐ.
- BEV NPV: 526.661.532,00 VNĐ.

Số làm tròn đến đồng lần lượt khớp mốc báo cáo TV4: 566.587.748; 485.759.843; 598.001.441; 526.661.532.

Giá xăng, điện, chi phí bảo dưỡng, lốp, tỷ lệ thanh lý, hệ số tiêu hao thực tế, hiệu suất sạc và hệ số CO₂ mang nhãn **Giả định mô phỏng** khi không có nguồn công bố được xác minh độc lập. Giá tham chiếu được kế thừa báo cáo TV4 ngày 10/12/2026, không được tuyên bố là giá hiện hành.

## 9. Giới hạn nghiệm thu hiện tại

- Chưa chạy MySQL thật trong môi trường này; schema, seed và API DB cần được chạy ở máy có MySQL 8.
- Chưa cài npm dependencies nên chưa chạy HTTP integration test và Vite production build.
- TV1/TV2 bản mã nguồn gốc chưa được cung cấp; frontend/backend trong gói này là triển khai bổ sung theo SSOT, chưa phải merge/đối chiếu với code gốc TV1/TV2.
- Notebook TV4 tham chiếu `tco_engine.py` và `scenarios.json` không có trong upload; hai tệp này đã được dựng lại theo SSOT và báo cáo Word. Mốc 3/5/8 năm được tái lập, nhưng không thể xác nhận byte-for-byte với engine gốc bị thiếu.
- Chưa chạy đủ 84 trường hợp mục tiêu; xem `docs/test-cases-84.csv` để biết trạng thái từng nhóm.

## 10. Tài liệu API

Xem `docs/api/API.md` để biết toàn bộ 34 endpoint, payload và quy ước HTTP.
