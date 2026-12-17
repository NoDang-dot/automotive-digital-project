# DATA SOURCES — Đồ án Công nghệ ô tô số UTH

**Đề tài:** Xây dựng hệ thống quản lý hành trình, quyết toán chi phí và phân tích hiệu suất kinh tế giữa xe xăng và xe điện cá nhân.  
**Phạm vi:** Nguồn dữ liệu cho mô hình TCO, chi phí vận hành, chính sách và phát thải.  
không thay thế workbook gốc.

## 1\. Nguồn tham khảo được liệt kê trong báo cáo

|ID|Tài liệu / cơ quan|Nội dung được dùng hoặc phạm vi tham khảo|Liên kết|Ghi chú kiểm soát|
|-|-|-|-|-|
|S01|Lau, Y. H. (2025), “Comparative Analysis of Gasoline and Electric Vehicles: Economic, Environmental, and Consumer Perspectives”, *Finance \& Economics*, 3(3), 4692.|Nền tảng so sánh kinh tế, môi trường và người tiêu dùng giữa xe xăng và xe điện.|https://doi.org/10.61173/swdd7p27|Báo cáo TV4 ghi DOI là nguồn trích dẫn chính; liên kết ResearchGate tương ứng bị lỗi 403 tại thời điểm nhóm kiểm tra.|
|S02|Abate, A. G., Zhang, X., Liu, X., \& Keles, D. (2025), “Cost-benefit analysis of an AI-driven operational digital platform for integrated electric mobility, renewable energy, and grid management”, arXiv:2506.20631.|Bối cảnh phân tích chi phí – lợi ích và nền tảng vận hành di động điện.|https://doi.org/10.48550/arXiv.2506.20631|Nguồn học thuật tham khảo; không mặc định là nguồn cho giá xe/giá năng lượng Việt Nam.|
|S03|Lê Thượng Hiền \& Nguyễn Thị Tuyên (2026), “Tối ưu hóa tổng chi phí sở hữu (TCO) của xe điện trong môi trường đô thị tắc nghẽn: Một nghiên cứu trường hợp tại Hà Nội, Việt Nam”, *Tạp chí Cơ khí Việt Nam*, số 337+338.|Bối cảnh TCO xe điện trong điều kiện đô thị Việt Nam.|https://vjol.info.vn/tccokhiVN/vi/article/view/133508|Cần kiểm tra toàn văn và phương pháp trước khi dùng làm căn cứ định lượng.|
|S04|Nguyen, H. T. T., Akimov, A., et al. (2026), “Can educational and policy interventions enhance EV adoption in Vietnam? Consumer insights”, *Energy Policy*, 216, 115370.|Bối cảnh người tiêu dùng và chính sách thúc đẩy xe điện tại Việt Nam.|https://www.sciencedirect.com/science/article/pii/S0301421526003046|Tham khảo bối cảnh chấp nhận xe điện; không tự suy ra giá/chi phí xe.|
|S05|International Energy Agency (2025), *Global EV Outlook 2025*.|Bối cảnh thị trường, công nghệ và xu hướng xe điện toàn cầu.|https://www.iea.org/reports/global-ev-outlook-2025|Dữ liệu toàn cầu không thay thế dữ liệu giá và chính sách tại Việt Nam.|
|S06|International Council on Clean Transportation (2026), “Electric cars are 33% cheaper to drive than gasoline, while electric trucks approach cost parity with diesel”, 07/09/2026.|Tham khảo so sánh chi phí sử dụng xe điện và xe động cơ đốt trong.|https://theicct.org/pr-electric-cars-cheaper-drive-gasoline/|Kết quả phụ thuộc thị trường và giả định nghiên cứu; không áp trực tiếp tỷ lệ 33% cho mô hình Việt Nam.|
|S07|Bộ Công Thương (2026), Quyết định 2892/QĐ-BCT ngày 31/10/2026 về giá bán điện bình quân.|Báo cáo TV4 ghi giá điện bình quân 2.159,9037 đồng/kWh trước VAT, hiệu lực 01/11/2026.|https://www.evn.com.vn/|Cần đối chiếu văn bản quyết định và biểu giá áp dụng đúng đối tượng. Giá điện bình quân không đồng nghĩa giá sạc tại nhà hoặc trạm công cộng.|
|S08|Petrolimex (2026), bảng giá xăng kỳ 10/12/2026.|Báo cáo TV4 ghi E10 RON95 mức 5 là 21.030 đồng/lít.|Bài dẫn trong báo cáo: https://thitruongtaichinh.vn/gia-xang-tang-nhe-dau-diesel-giam-gan-1-000-dong-lit-87665.html|Cần đối chiếu thông báo giá chính thức Petrolimex đúng thời điểm và khu vực; không coi là giá hiện hành ở mọi ngày.|
|S09|Chính phủ (2025), Nghị định 364/2025/NĐ-CP về phí sử dụng đường bộ.|Báo cáo TV4 dùng 130.000 đồng/tháng cho xe dưới 9 chỗ, tương đương 1.560.000 đồng/năm.|Tra cứu văn bản tại https://vanban.chinhphu.vn/|Cần xác minh điều khoản, đối tượng, thời điểm hiệu lực 01/01/2026 và trường hợp miễn/giảm.|
|S10|Chính phủ (2023), Nghị định 67/2023/NĐ-CP về bảo hiểm bắt buộc TNDS của chủ xe cơ giới.|Báo cáo TV4 nêu mức phí xe không kinh doanh vận tải 5 chỗ là 480.700 đồng/năm đã gồm VAT.|Tra cứu văn bản tại https://vanban.chinhphu.vn/|Đây là bảo hiểm TNDS bắt buộc; không đồng nhất với bảo hiểm vật chất xe.|
|S11|VinFast (2026), bảng giá xe tháng 02/2026; báo cáo dẫn VF 5 giá 529 triệu đồng.|Giá mua mẫu xe điện VF 5 Plus trong mô hình.|https://baoquocte.vn/cap-nhat-bang-gia-xe-hang-vinfast-moi-nhat-thang-22026-359353.html|Nguồn được báo cáo dẫn qua báo chí; cần đối chiếu bảng giá/hợp đồng chính thức và cấu hình gồm pin.|
|S12|Hyundai Thành Công (2025), giá Hyundai Accent tháng 12/2025; báo cáo dẫn bản 1.5 AT giá 489 triệu đồng, tiêu hao hỗn hợp khoảng 5,8 L/100 km.|Giá mua và mức tiêu hao công bố của mẫu xe xăng.|https://www.nguoiduatin.vn/gia-xe-hyundai-accent-thang-12-2025-khuyen-mai-toi-64-trieu-dong-204251112065002631.htm|Cần kiểm tra đúng phiên bản, giá niêm yết hay giá khuyến mại và chu trình thử nhiên liệu.|
|S13|Chery Indonesia (2026), “Electric vs. Gasoline Cars: Which Is More Cost-Efficient in 2026?”|Bài viết phổ thông tham khảo cách diễn giải chi phí xe điện/xe xăng.|https://chery.co.id/en/tips-and-tricks/electric-vs-gasoline-cars-which-is-more-cost-efficient|Báo cáo TV4 lưu ý đây là bài tư vấn của hãng xe, không phải nghiên cứu độc lập; không dùng làm căn cứ số liệu.|
|S14|Tạp chí Giao thông (2026), “Giá điện giảm, người dùng xe điện sạc pin ở các trạm có được hưởng lợi?”|Bối cảnh giá điện và cơ chế giá sạc tại trạm.|https://giaothong.tapchixaydung.vn/gia-dien-giam-vay-gia-o-tram-sac-xe-dien-co-giam-183290000000002534.htm|Bài báo tham khảo; giá tại trạm cần xác minh trực tiếp với nhà cung cấp tại ngày mô phỏng.|

## 2\. Danh mục dữ liệu đầu vào của mô hình TCO

Các giá trị dưới đây được trích theo bảng tham số được tái hiện trong báo cáo TV4. Dùng chúng như **bộ tham số mô phỏng theo mốc tham chiếu 10/12/2026**, không coi là giá thị trường hiện tại nếu chưa kiểm tra lại nguồn gốc.

|Nhóm|Trường dữ liệu|Giá trị trong báo cáo|Đơn vị|Phân loại|Nguồn / căn cứ được báo cáo ghi|Trạng thái kiểm soát|
|-|-|-:|-|-|-|-|
|Xe xăng|Mẫu xe|Hyundai Accent 1.5 AT|—|Công bố (định danh)|S12|Phiên bản cần xác nhận|
|Xe xăng|Giá mua|489.000.000|đồng|Công bố|S12|Cần đối chiếu giá niêm yết/khuyến mại|
|Xe xăng|Lệ phí trước bạ|12%|%|Công bố theo giả định địa bàn|Mức thu tại Hà Nội trong báo cáo|Phụ thuộc địa phương và chính sách; không áp dụng mặc định toàn quốc|
|Xe xăng|Phí biển số|20.000.000|đồng|Công bố theo địa bàn|Mức thu Hà Nội/TP.HCM được báo cáo ghi|Cần xác minh phân vùng, thời điểm và loại xe|
|Xe xăng|Tiêu hao công bố|5,8|L/100 km|Công bố|S12|Chu trình thử khác điều kiện thực tế|
|Xe xăng|Hệ số tiêu hao thực tế K|1,20|lần|Giả định|Điều chỉnh điều kiện đô thị|Không phải thông số nhà sản xuất|
|Xe xăng|Giá E10 RON95|21.030|đồng/lít|Công bố theo ngày|S08, kỳ 10/12/2026|Chỉ đúng mốc tham chiếu nêu trong báo cáo|
|Xe xăng|Bảo dưỡng năm đầu|8.000.000|đồng/năm|Giả định|Ước lượng bảo dưỡng định kỳ và sửa nhỏ|Cần báo giá/lịch bảo dưỡng thực tế|
|Xe xăng|Bộ lốp / tuổi thọ|8.000.000 / 50.000|đồng / km|Giả định|Lốp phổ thông|Cần xác định kích thước và báo giá|
|Xe xăng|Tỷ lệ bảo hiểm|1,2%|%/năm|Công bố/ước tính kết hợp|Bảo hiểm vật chất 1,0–1,5% + TNDS S10|Cần tách TNDS và bảo hiểm vật chất; 1,2% không phải mức phí TNDS|
|Xe xăng|Phí đường bộ|1.560.000|đồng/năm|Công bố theo báo cáo|S09|Cần xác minh văn bản và đối tượng|
|Xe xăng|Đăng kiểm / chu kỳ|380.000 / 2|đồng / năm|Công bố theo báo cáo|Phí kiểm định + lệ phí|Cần đối chiếu biểu phí và chu kỳ áp dụng|
|Xe xăng|Gửi xe|1.000.000|đồng/tháng|Giả định|Chi phí đô thị|Phụ thuộc địa điểm và người dùng|
|Xe xăng|Tỷ lệ bán lại sau 5 năm|55%|% giá mua|Giả định|Dữ liệu rao bán xe cũ|Chưa có mẫu dữ liệu/nguồn độc lập kèm theo|
|Xe xăng|Khấu hao tính bảo hiểm|12%|%/năm|Giả định|Giá trị còn lại dùng tính bảo hiểm|Không đồng nhất với tỷ lệ bán lại|
|Xe điện|Mẫu xe|VinFast VF 5 Plus|—|Công bố (định danh)|S11 và thông số VF 5 Plus|Cần xác nhận đúng phiên bản|
|Xe điện|Giá mua gồm pin|529.000.000|đồng|Công bố|S11|Cần xác nhận chính sách giá/cấu hình tại ngày áp dụng|
|Xe điện|Lệ phí trước bạ|0%|%|Công bố theo chính sách được báo cáo viện dẫn|Miễn lệ phí trước bạ xe điện|Cần kiểm tra thời hạn hiệu lực và điều kiện pháp lý tại ngày tính|
|Xe điện|Phí biển số|20.000.000|đồng|Công bố theo địa bàn|Mức thu Hà Nội/TP.HCM được báo cáo ghi|Cần xác minh phân vùng và thời điểm|
|Xe điện|Dung lượng pin khả dụng|37,23|kWh|Công bố|Thông số VF 5 Plus|Cần dẫn trang thông số kỹ thuật chính thức|
|Xe điện|Quãng đường/lần sạc|326|km (NEDC)|Công bố|Thông số VF 5 Plus|Chu trình NEDC; không phải quãng đường thực tế bảo đảm|
|Xe điện|Tiêu hao quy đổi|11,42|kWh/100 km|Suy ra|37,23 kWh / 326 km × 100|Giá trị toán học từ hai thông số trên|
|Xe điện|Hệ số tiêu hao thực tế K|1,20|lần|Giả định|Điều hòa, tắc đường, điều kiện thực tế|Cần hiệu chỉnh bằng dữ liệu hành trình thực tế|
|Xe điện|Giá điện sinh hoạt|3.732|đồng/kWh|Công bố theo cách tính trong báo cáo|Bậc 4: 3.456 đồng/kWh + VAT, tham chiếu S07|Cần kiểm tra biểu giá bán lẻ đúng bậc, thuế và kỳ áp dụng; không thay bằng giá điện bình quân|
|Xe điện|Giá điện trạm công cộng|3.858|đồng/kWh|Công bố theo báo cáo|Giá sạc V-Green|Cần xác minh bảng giá nhà cung cấp và ngày hiệu lực|
|Xe điện|Tỷ lệ sạc công cộng|30%|%|Giả định|Hành vi sạc hỗn hợp|Không phải thống kê người dùng|
|Xe điện|Hiệu suất sạc|90%|%|Giả định|Tổn thất sạc|Cần đo hoặc trích nguồn kỹ thuật phù hợp|
|Xe điện|Bảo dưỡng năm đầu|4.000.000|đồng/năm|Giả định|Ước lượng khoảng 50% xe xăng|Cần báo giá/lịch bảo dưỡng|
|Xe điện|Bộ lốp / tuổi thọ|8.000.000 / 45.000|đồng / km|Giả định|Mô-men lớn, giả định mòn nhanh hơn|Cần báo giá và dữ liệu sử dụng|
|Xe điện|Tỷ lệ bảo hiểm|1,2%|%/năm|Công bố/ước tính kết hợp|Như xe xăng trong mô hình|Cần tách từng loại bảo hiểm và báo giá thực tế|
|Xe điện|Phí đường bộ|1.560.000|đồng/năm|Công bố theo báo cáo|S09|Cần xác minh phạm vi áp dụng|
|Xe điện|Đăng kiểm / chu kỳ|380.000 / 2|đồng / năm|Công bố theo báo cáo|Phí kiểm định + lệ phí|Cần đối chiếu biểu phí và chu kỳ|
|Xe điện|Gửi xe|1.000.000|đồng/tháng|Giả định|Chi phí đô thị|Phụ thuộc địa điểm/người dùng|
|Xe điện|Chi phí thay pin|150.000.000|đồng|Giả định|Báo cáo ghi chưa có giá công bố|Không trình bày là báo giá VinFast|
|Xe điện|Năm thay pin|Năm thứ 8|năm|Giả định|Ngoài kỳ tính 5 năm|Kịch bản giả định|
|Xe điện|Tỷ lệ bán lại sau 5 năm|45%|% giá mua|Giả định|Bất định cao do công nghệ pin|Chưa có dữ liệu thị trường độc lập|
|Xe điện|Khấu hao tính bảo hiểm|15%|%/năm|Giả định|Giá trị còn lại dùng tính bảo hiểm|Không đồng nhất với tỷ lệ bán lại|
|Sử dụng chung|Quãng đường|15.000|km/năm|Giả định mô phỏng|Kịch bản cơ sở của nhóm|Thay bằng dữ liệu hành trình thực tế khi có|
|Sử dụng chung|Thời gian sở hữu|5|năm|Giả định mô phỏng|Kịch bản cơ sở của nhóm|Người dùng có thể thay đổi|
|Sử dụng chung|Lãi suất chiết khấu|8%|%/năm|Giả định mô phỏng|Tham số mô hình|Cần nêu căn cứ chọn tỷ lệ trong báo cáo|
|Sử dụng chung|Lạm phát năng lượng|4%|%/năm|Giả định mô phỏng|Tham số mô hình|Không phải dự báo chính thức|
|Sử dụng chung|Tăng chi phí bảo dưỡng|6%|%/năm|Giả định mô phỏng|Hao mòn + lạm phát|Không phải chỉ số thống kê chính thức|

## 3\. Dữ liệu phát thải — ranh giới và hạn chế

|Trường|Giá trị|Đơn vị|Phân loại|Ý nghĩa / hạn chế|
|-|-:|-|-|-|
|Hệ số phát thải xăng|2,31|kg CO₂/lít|Giả định mô phỏng|Hệ số nhóm dùng cho phép tính phát thải vận hành; cần nguồn chính thức và xác định rõ ranh giới.|
|Hệ số phát thải điện lưới|0,65|kg CO₂/kWh|Giả định mô phỏng|Không được gọi là hệ số chính thức của Việt Nam nếu chưa xác minh.|
|Phát thải ICE|160,776|g CO₂/km|Kết quả mô hình|TTW theo bộ giả định tiêu hao/hệ số của nhóm.|
|Phát thải BEV tại ống xả|0|g CO₂/km|Theo phạm vi TTW|Không có phát thải tại ống xả trong vận hành xe điện.|
|Phát thải điện lưới BEV|98,973333|g CO₂/km|Kết quả mô hình|Phát thải gián tiếp từ điện theo EF lưới giả định; không phải TTW của xe.|

**Không được kết luận so sánh Well-to-Wheel (WTW) đầy đủ** bằng cách đặt phát thải TTW của xe xăng cạnh phát thải điện lưới của xe điện. Muốn so sánh WTW cần bổ sung phát thải khai thác, lọc, vận chuyển nhiên liệu và chuỗi cung ứng điện, thống nhất ranh giới hệ thống và năm tham chiếu. Sản xuất xe/pin thuộc đánh giá vòng đời rộng hơn.

## 4\. Dữ liệu phát sinh từ hệ thống ứng dụng

Các bản ghi này không phải dữ liệu công khai lấy từ nguồn bên ngoài; chúng do người dùng nhập hoặc được hệ thống tính từ dữ liệu người dùng:

|Nhóm dữ liệu|Bảng CSDL dự kiến|Nguồn tạo dữ liệu|Kiểm soát cần có|
|-|-|-|-|
|Tài khoản|`users`|Người dùng đăng ký / quản trị tạo|Không đưa mật khẩu thô vào log hoặc file data; lưu hash, phân quyền và bảo vệ dữ liệu cá nhân.|
|Phương tiện|`vehicles`|Người dùng khai báo xe|Kiểm tra loại nhiên liệu, dung tích/pin, đơn vị, biển số và quyền sở hữu.|
|Hành trình|`trips`|Người dùng nhập hoặc tích hợp nguồn định vị nếu được triển khai|Lưu thời gian, quãng đường, đơn vị, phương pháp ghi nhận; phân biệt nhập tay và đo tự động.|
|Chi phí|`expenses`|Người dùng nhập hóa đơn/khoản chi|Lưu loại chi, số tiền, ngày, phương tiện/chuyến liên quan; tránh ghi nhận trùng.|
|Quyết toán|`settlements`|Hệ thống tổng hợp từ hành trình và chi phí|Ghi kỳ quyết toán, công thức, trạng thái và người xác nhận.|
|Kịch bản|`scenarios`|Người dùng chọn/thay đổi giả định TCO|Lưu snapshot tham số, đơn vị, phiên bản engine và thời điểm chạy.|
|Lịch sử quyết toán|`settlement\_history`|Hệ thống ghi nhận thay đổi/trạng thái|Có dấu thời gian, tác nhân và nội dung thay đổi để truy vết.|

## 5\. Quy ước lưu trữ đề xuất trong repository

```text
data/
  raw/
    vehicle\_data.csv          # Dữ liệu xe và thông số gốc, giữ nguyên nguồn
    energy\_prices.csv         # Giá xăng, điện theo ngày/khu vực/nhà cung cấp
    policy\_data.csv           # Phí, thuế, chính sách kèm ngày hiệu lực
  assumptions/
    tco\_assumptions.json      # Các giả định đầu vào và đơn vị
    emission\_factors.json     # Hệ số phát thải, ranh giới và nguồn
  processed/
    experimental\_output.json # Kết quả engine; không ghi đè dữ liệu nguồn
  DATA\_SOURCES.md
```

