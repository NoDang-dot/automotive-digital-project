# Implementation status — Bước 2/3

## Đã tạo

- Cấu trúc dự án phân tầng `backend`, `frontend`, `model`, `scripts`, `docs`.
- MySQL schema 7 bảng theo SSOT v1.0, composite ownership foreign keys, CHECK constraints và migration lịch sử quyết toán.
- Seed script tạo 2 tài khoản, 3 xe, 20 hành trình, 40 khoản chi; có FINAL, DRAFT, chưa quyết toán và chuyến 0 km.
- REST API 34 endpoint: auth, vehicles, trips, expenses/settlement, economics/scenarios, dashboard, health.
- Giao diện React: đăng ký/đăng nhập, quản lý phương tiện, hành trình, khoản chi/quyết toán, Dashboard, TCO.
- Dashboard hiển thị số thực tế tách khỏi mô hình; có biểu đồ độ nhạy, CO₂ TTW/điện lưới, kịch bản tổng hợp và xuất XLSX/PDF/CSV/JSON.
- Engine TCO JavaScript, Python cross-check, dữ liệu JSON, 27 ma trận độ nhạy, kịch bản 3/5/8/10 năm, phát thải và 9 biểu đồ 300 DPI.
- Postman collection, API reference, test matrix 84 ca và log kiểm thử.

## Đã chạy thành công trong môi trường hiện tại

- 21/21 JavaScript unit tests.
- 6/6 Python unit tests.
- Python ↔ JavaScript: TCO ICE, TCO BEV, NPV ICE, NPV BEV và 7 dòng Swing khớp 0,00 VNĐ.
- Sinh `experimental_output.json` và 9 biểu đồ PNG 300 DPI.
- Kiểm tra cú pháp Node.js và parse JSX bằng TypeScript transpiler.
- Kiểm tra cấu trúc: 7 bảng SQL, 34 route, 84 dòng test matrix.

## Chưa thể xác nhận trong môi trường này

- MySQL 8 server/client không có sẵn; chưa thực thi `schema.sql`, seed hoặc transaction `FOR UPDATE` trên MySQL thật.
- Các npm dependencies (Express, mysql2, bcrypt, JWT, React, Vite, Chart.js, xlsx, jsPDF) chưa được cài; chưa chạy HTTP server, Postman, integration smoke test hoặc Vite production build.
- Node hiện có là 22.16.0, thấp hơn yêu cầu Node 24 trong SSOT.
- Chưa chạy đủ 84 ca kiểm thử; 19 ca TV4 được đánh dấu PASS dựa trên các test đã chạy, 65 ca khác là NOT RUN.
- Mã nguồn gốc TV1/TV2 và engine gốc TV4 không có trong upload hiện tại; phần backend/frontend tương ứng là triển khai mới theo SSOT, chưa phải merge trực tiếp với code gốc của các thành viên.

## Việc cần làm trước nghiệm thu tích hợp

1. Cài Node.js 24 và dependencies theo README.
2. Tạo database thử nghiệm MySQL 8, chạy schema và seed.
3. Chạy backend, frontend, `npm run test:integration` và kiểm tra Postman.
4. Đối chiếu schema/API với bản bàn giao thực tế TV1 và TV2, xử lý sai khác trước khi nhập dữ liệu nhóm.
5. Chạy test đồng thời trên hai session MySQL, kiểm tra khóa FINAL, quyền sở hữu, xuất Excel/PDF/CSV/JSON.
6. Ghi minh chứng ảnh/log và cập nhật trạng thái test matrix; không tự chuyển NOT RUN thành PASS.
