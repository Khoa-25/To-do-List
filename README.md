# To-do List (v4.2.1)

Ứng dụng quản lý công việc cá nhân và bộ đếm thời gian tập trung chạy trực tiếp trên trình duyệt hoặc đóng gói thành ứng dụng desktop độc lập qua `pywebview` với hệ thống lưu trữ offline và sao lưu tự động.

## Tính năng chính

### 1. Lịch định kỳ — Hằng ngày / Hằng tuần / Hằng tháng / Tất cả (Cột trái)
- **Mở rộng lịch lặp lại (Hằng ngày / Hằng tuần / Hằng tháng):** Thay vì chỉ có việc hằng ngày như v4.1.0, bổ sung thêm việc **Hằng tuần** (`T2`–`CN`) và **Hằng tháng** (`1`–`31`) với bộ chọn thứ và ngày trong tháng linh hoạt, kèm nút **Bỏ chọn tất cả** để làm mới nhanh lựa chọn ngày. Lịch hằng tháng hiển thị rút gọn theo dạng số (`04, 10, 17`).
- **Nhận diện trực quan `Hôm nay` & `Ngày mai`:** Đóng khung và tô màu trực tiếp lên từng mốc thứ/ngày trùng **Hôm nay** (xanh lá) và **Ngày mai** (vàng hổ phách), đi kèm dải chú thích màu cố định ngay dưới pill ngày ở đầu cột trái.
- **Tab `Tất cả` gom nhóm `Hôm nay` lên đầu:** Tự động đưa toàn bộ việc định kỳ cần làm trong **Hôm nay** (kèm bộ đếm tiến độ) lên đầu danh sách, tách biệt với các lịch **Hằng tuần** và **Hằng tháng** của những ngày khác bên dưới; không lặp lại khung nhập liệu.
- **Tự động làm mới mỗi ngày & Nhắc nhở hôm qua:** Reset trạng thái hoàn thành sang ngày mới và hiển thị nhắc nhở đầu ngày nếu hôm qua còn việc định kỳ chưa hoàn thành.
- **Kéo thả sắp xếp đồng bộ:** Thay đổi thứ tự các mục định kỳ bằng tay nắm kéo thả (`⋮⋮`) đồng bộ hai chiều giữa các tab con và từng nhóm trong tab `Tất cả`.

### 2. Việc cần làm & Sự kiện (Cột phải)
- **Phân loại Việc làm / Sự kiện & Chuyển đổi hai chiều (`⇄`):**
  - **Sự kiện:** Ghim trên cùng danh sách dưới nhóm *Sự kiện sắp tới*, bắt buộc nhập ngày, tự động chuyển xuống ngăn *Sự kiện đã qua* sau 24 giờ diễn ra hoặc bấm nút `✓` để chuyển ngay. Hỗ trợ chuyển đổi nhanh thành Việc cần làm qua biểu tượng `⇄`.
  - **Việc làm:** Phân mức ưu tiên (**Cao**, **Trung bình**, **Thấp**), có thể kèm hạn chót hoặc để trống, và hỗ trợ chuyển nhanh thành Sự kiện qua biểu tượng `⇄`.
  - Khi chuyển đổi qua lại giữa *Việc làm* và *Sự kiện*, mục được đưa về trạng thái chưa phân nhóm để giữ hai hệ thống nhóm độc lập (bấm `Ctrl + Z` để hoàn tác về nguyên trạng).
  - Tự động hiển thị đường phân tách rõ ràng giữa *Sự kiện sắp tới* và *Danh sách việc cần làm* khi có cả hai nhóm.
- **Gắn nhóm, lọc nhanh & kéo thả sắp xếp tab nhóm:** Hỗ trợ gắn nhóm tùy chọn (môn học, dự án, chủ đề) với danh sách gợi ý tách biệt cho *Việc làm* và *Sự kiện*, tự động phân màu nhận diện và hiển thị thanh chip lọc nhanh (`Tất cả` hoặc từng nhóm) ngay đầu danh sách. Cho phép kéo thả ngang trực tiếp các tab nhóm để đổi vị trí hiển thị và tự động lưu lại thứ tự.
- **Chế độ sắp xếp & Kéo thả linh hoạt:** Chuyển đổi nhanh chế độ sắp xếp ngay trên tiêu đề từng khu vực (*Sự kiện sắp tới*: **Theo hạn** / **Tự sắp xếp**; *Danh sách việc cần làm*: **Theo ưu tiên** / **Theo hạn gần nhất** / **Tự sắp xếp**) và hỗ trợ kéo thả (`⋮⋮`) để sắp xếp thủ công toàn bộ mục.
- **Chỉnh sửa trực tiếp tại dòng (`✎`) & Đổi nhanh ưu tiên:** Bấm nút `✎` ở cụm thao tác cuối dòng để sửa lại tên, nhóm, ngày giờ hoặc mức độ ưu tiên ngay tại chỗ (nhấp đúp chuột để sửa nhanh tên), hoặc bấm trực tiếp vào nhãn ưu tiên để xoay vòng mức độ ưu tiên tại chỗ mà không làm nhảy thứ tự dòng.
- **Nhập ngày giờ & Lịch Dark Mode:** Hỗ trợ nhập nhanh theo từng ô `dd/mm/yyyy` + `hh:mm` (tùy chọn), dán chuỗi ngày giờ, hoặc chọn trực tiếp từ bảng lịch mini.
- **Đếm ngược 5 cấp độ:** Tự động đổi màu theo độ gấp (`> 7 ngày` → `4–7 ngày` → `≤ 3 ngày` → `≤ 36 giờ` → `Quá hạn / Đã diễn ra`). Bấm vào từng mục để xem ngày giờ chi tiết.
- **Lưu trữ 30 ngày & Hoàn tác:** Mục đã hoàn thành và sự kiện đã qua được giữ lại 30 ngày trước khi tự xóa vĩnh viễn. Hỗ trợ hoàn tác nhanh (`Ctrl + Z`) khi vừa tích xong, chuyển đổi loại mục, đổi ưu tiên hoặc xóa nhầm.

### 3. Bộ đếm Học & Giải lao (Focus Timer)
- **Quản lý Preset linh hoạt:** Tích hợp sẵn `25/5p`, `52/17p`, `90/20p` cùng nút `? Gợi ý` đóng/mở gọn gàng. Cho phép lưu thêm các mốc thời gian tự tạo (`+ Lưu mẫu này`), xóa lẻ từng mẫu bất kỳ và khôi phục lại các mẫu mặc định bị thiếu (`↺ Khôi phục mặc định`).
- **Chuyển phiên tự động:** Hết giờ học tự chuyển sang giải lao với 2 âm báo riêng biệt, kèm gợi ý thư giãn và tùy chọn tự động lặp vòng.
- **Chế độ thu nhỏ (Mini-Timer):** Thu gọn đồng hồ thành thẻ nổi ở góc dưới bên phải để vừa theo dõi giờ vừa thao tác trên danh sách việc.

### 4. Lưu trữ kép & Sao lưu tự động (Desktop Mode)
- **Đồng bộ JSON & Xoay vòng backup cục bộ:** Mọi thay đổi được đồng bộ tự động ra `To-do_List_Data/todo_data.json` và lưu xoay vòng 20 bản dự phòng gần nhất trong `To-do_List_Data/backups/`.
- **Sao lưu đám mây qua GitHub:** Hỗ trợ tự động đẩy dữ liệu lên kho lưu trữ GitHub cá nhân khi cấu hình trong `To-do_List_Data/backup_config.json`.

## Phím tắt (Panel `⌨ Phím tắt`)

| Phím | Chức năng |
| :--- | :--- |
| `D` | Focus ô thêm **Việc định kỳ** (tự chuyển về tab **Hằng ngày** nếu đang ở tab **Tất cả**) |
| `N` | Chuyển sang chế độ **Việc làm** và focus ô nhập |
| `E` | Chuyển sang chế độ **Sự kiện** và focus ô nhập |
| `Ctrl + Z` | Hoàn tác thao tác hoàn thành, chuyển đổi, đổi ưu tiên hoặc xóa gần nhất |
| `Space` | Tạm dừng / Tiếp tục khi Timer đang mở toàn màn hình |
| `M` | Thu nhỏ Timer xuống góc hoặc phóng to lại toàn màn hình |
| `Esc` | Đóng bảng lịch, bảng phím tắt hoặc thoát popup Timer |

## Cấu trúc thư mục

```text
├── index.html          # Giao diện chính, bộ lọc nhóm, bảng phím tắt và popup Timer
├── style.css           # Giao diện Dark Mode, bố cục Responsive, khung sửa tại dòng và Mini-Timer
├── app.js              # Xử lý dữ liệu, đồng bộ file desktop, kéo thả nhóm độc lập, lịch và đếm ngược
├── main.py             # Trình khởi chạy pywebview, quản lý JSON cục bộ và GitHub Backup
├── To-do_List_Data/    # Thư mục lưu dữ liệu todo_data.json, backups/ và backup_config.json
├── app.ico             # Biểu tượng ứng dụng Windows đa kích thước
└── README.md           # Tài liệu hướng dẫn