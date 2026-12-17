# Kết quả thực nghiệm — Engine TCO SSOT v1.0

Ngày tham chiếu dữ liệu kế thừa báo cáo TV4: 2026-12-10. Giá và tham số không có nguồn độc lập đã xác minh được đánh dấu **Giả định mô phỏng**.

## 1. Kịch bản cơ sở 5 năm

| Chỉ tiêu | Hyundai Accent 1.5 AT | VinFast VF 5 Plus |
|---|---:|---:|
| Chi phí đầu tư ban đầu | 567.680.000 | 549.000.000 |
| Chi phí năng lượng/km | 1.464 | 574 |
| TCO danh nghĩa | 566.587.748 | 485.759.843 |
| TCO quy đổi NPV | 598.001.441 | 526.661.532 |
| TCO/km | 7.555 | 6.477 |

Chênh lệch TCO (BEV − ICE): **-80.827.905 VNĐ**; BEV thấp hơn **14.27%** trong kịch bản cơ sở.
Đầu tư ban đầu BEV thấp hơn ICE 18.680.000 VNĐ nên hoàn vốn đầu tư là **ngay tại thời điểm mua** (0 năm, 0 km).

## 2. Thời gian sở hữu

| Thời gian | TCO ICE – giữ tỷ lệ TV4 | TCO BEV – giữ tỷ lệ TV4 | Δ BEV − ICE |
|---:|---:|---:|---:|
| 3 năm | 456.760.546 | 416.142.303 | -40.618.243 |
| 5 năm | 566.587.748 | 485.759.843 | -80.827.905 |
| 8 năm | 740.724.901 | 741.997.951 | 1.273.050 |

### Đường cong thanh lý 10 năm (Giả định mô phỏng riêng)

| Năm | TCO ICE | TCO BEV |
|---:|---:|---:|
| 1 | 179.553.320 | 134.724.890 |
| 3 | 383.410.546 | 336.792.303 |
| 5 | 566.587.748 | 485.759.843 |
| 8 | 838.524.901 | 847.797.951 |
| 10 | 1.011.255.586 | 963.323.384 |

Đường cong 10 năm không ghi đè kịch bản gốc TV4. Kịch bản gốc giữ tỷ lệ thanh lý cố định 55% ICE và 45% BEV để tái lập.

## 3. Hòa vốn khi BEV chịu trước bạ 12%

- Chênh lệch đầu tư ban đầu: 44.800.000 VNĐ.
- Hoàn vốn giản đơn theo tiết kiệm năm 1: 2.6991 năm.
- Hoàn vốn nội suy theo dòng tiền năm: 2.5683 năm (năm nguyên thứ 3).
- Quãng đường hòa vốn theo dòng tiền: 38.524 km; riêng ước lượng biến đổi/km: 51.382 km.

## 4. Độ nhạy một biến

| Hạng | Tham số | Swing (VNĐ) |
|---:|---|---:|
| 1 | Tỷ lệ bán lại xe điện | 105.800.000 |
| 2 | Tỷ lệ bán lại xe xăng | 97.800.000 |
| 3 | Quãng đường/năm | 56.758.412 |
| 4 | Giá xăng | 47.566.838 |
| 5 | Bảo dưỡng xe xăng | 27.058.046 |
| 6 | Giá điện | 18.654.298 |
| 7 | Lãi suất chiết khấu | 13.410.315 |

Các mốc Swing tái lập được: giá trị thanh lý BEV 105.800.000 VNĐ; ICE 97.800.000 VNĐ. Ma trận có 27 tổ hợp độc lập (3 mức giá xăng × 3 mức giá điện × 3 mức quãng đường/năm).

## 5. Kịch bản tổng hợp đã duyệt

| Kịch bản | TCO ICE | TCO BEV | Δ BEV − ICE | Kết luận |
|---|---:|---:|---:|---|
| Thuận lợi cho BEV | 693.504.843 | 457.293.980 | -236.210.863 | BEV thấp hơn |
| Bất lợi cho BEV | 507.093.104 | 589.241.138 | 82.148.035 | ICE thấp hơn |

Các kết quả tổng hợp dùng đúng bộ đầu vào đã duyệt trong `model/scenarios.json`. Không ép số kết quả trùng bảng tổng hợp cũ TV4 khi mô tả đầu vào của kịch bản cũ không đầy đủ để tái lập.

## 6. Phát thải CO₂

| Chỉ tiêu | ICE | BEV |
|---|---:|---:|
| TTW (kg CO₂/năm) | 2,411.64 | 0.00 |
| TTW (g CO₂/km) | 160.78 | 0.00 |
| Điện lưới gián tiếp (kg CO₂/năm) | — | 1,484.60 |
| Điện lưới gián tiếp (g CO₂/km) | — | 98.97 |

Trong 5 năm: ICE TTW 12,058.20 kg; BEV TTW 0 kg; BEV điện lưới gián tiếp 7,423.00 kg. Hệ số xăng 2,31 kg/L và hệ số lưới 0,65 kg/kWh đều là **Giả định mô phỏng**. Không gọi kết quả này là WTW.

## 7. Kiểm chứng

- JavaScript: 21/21 unit tests PASS trên Node.js 22.16.0.
- Python: 6/6 unit tests PASS.
- Cross-check Python ↔ JavaScript: TCO ICE, TCO BEV, NPV ICE, NPV BEV và 7 dòng Swing sai lệch 0,00 VNĐ.
- Đã xuất 9 biểu đồ PNG 300 DPI từ `experimental_output.json`.
- Chưa kiểm chứng MySQL thật, HTTP/JWT, Vite production build do môi trường hiện tại không có MySQL server/client và npm dependencies chưa được cài.
- Chưa chạy đủ 84 ca kiểm thử end-to-end; xem `docs/test-cases-84.csv` để biết trạng thái từng trường hợp.
