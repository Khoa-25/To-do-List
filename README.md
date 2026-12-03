# To-do List (v3.3)

Ứng dụng quản lý công việc cá nhân và bộ đếm thời gian tập trung chạy trực tiếp trên trình duyệt (HTML/CSS/JS thuần, lưu trữ offline qua `localStorage`).

## Tính năng chính

### 1. Việc hằng ngày (Cột trái)
* **Tự động làm mới mỗi ngày:** Reset trạng thái hoàn thành sang ngày mới.
* **Nhắc nhở hôm qua:** Hiển thị thông báo đầu ngày nếu hôm qua còn việc hằng ngày chưa hoàn thành.
* **Kéo thả sắp xếp:** Thay đổi thứ tự ưu tiên bằng tay nắm kéo thả (`⋮⋮`).

### 2. Việc cần làm & Sự kiện (Cột phải)
* **Phân loại Việc làm / Sự kiện:**
  * **Việc làm:** Phân mức ưu tiên (**Cao**, **Trung bình**, **Thấp**), có thể kèm hạn chót hoặc để trống.
  * **Sự kiện:** Ghim trên cùng danh sách, bắt buộc nhập ngày, tự động chuyển xuống ngăn *Sự kiện đã qua* sau 24 giờ diễn ra. Có nút chuyển nhanh từ Việc làm có ngày sang Sự kiện (`⇄ Sự kiện`).
* **Nhập ngày giờ & Lịch Dark Mode:** Hỗ trợ nhập nhanh theo từng ô `dd/mm/yyyy` + `hh:mm` (tùy chọn), dán chuỗi ngày giờ, hoặc chọn trực tiếp từ bảng lịch mini.
* **Đếm ngược 4 cấp độ:** Tự động đổi màu theo độ gấp (`> 3 ngày` → `≤ 3 ngày` → `≤ 36 giờ` → `Quá hạn / Đã diễn ra`). Bấm vào từng mục để xem ngày giờ chi tiết.
* **Lưu trữ 30 ngày & Hoàn tác:** Mục đã hoàn thành và sự kiện đã qua được giữ lại 30 ngày trước khi tự xóa vĩnh viễn. Hỗ trợ hoàn tác nhanh (`Ctrl + Z`) khi vừa tích xong hoặc xóa nhầm.
* **Sửa nhanh tại chỗ:** Nhấp đúp chuột vào tên bất kỳ mục nào để chỉnh sửa trực tiếp.

### 3. Bộ đếm Học & Giải lao (Focus Timer)
* **Quản lý Preset linh hoạt:** Tích hợp sẵn `25/5p`, `52/17p`, `90/20p` cùng nút `? Gợi ý` đóng/mở gọn gàng. Cho phép lưu thêm các mốc thời gian tự tạo (`+ Lưu mẫu này`), xóa lẻ từng mẫu bất kỳ và khôi phục lại các mẫu mặc định bị thiếu (`↺ Khôi phục mặc định`).
* **Chuyển phiên tự động:** Hết giờ học tự chuyển sang giải lao với 2 âm báo riêng biệt, kèm gợi ý thư giãn và tùy chọn tự động lặp vòng.
* **Chế độ thu nhỏ (Mini-Timer):** Thu gọn đồng hồ thành thẻ nổi ở góc dưới bên phải để vừa theo dõi giờ vừa thao tác trên danh sách việc.

## Phím tắt

| Phím | Chức năng |
| :--- | :--- |
| `D` | Focus ô thêm **Việc hằng ngày** |
| `N` | Focus ô thêm **Việc cần làm / Sự kiện** |
| `Ctrl + Z` | Hoàn tác thao tác hoàn thành hoặc xóa gần nhất |
| `Space` | Tạm dừng / Tiếp tục khi Timer đang mở toàn màn hình |
| `M` | Thu nhỏ Timer xuống góc hoặc phóng to lại toàn màn hình |
| `Esc` | Đóng bảng lịch hoặc thoát popup Timer |

## Cấu trúc thư mục

```text
├── index.html   # Giao diện chính và cấu trúc popup Timer
├── style.css    # Giao diện Dark Mode, nhãn đếm ngược và Mini-Timer
├── app.js       # Xử lý dữ liệu localStorage, lịch, đếm ngược và phím tắt
└── README.md    # Tài liệu hướng dẫn
```

## Cách chạy

Mở trực tiếp file `index.html` bằng trình duyệt bất kỳ (Chrome, Edge, Firefox) hoặc chạy qua Live Server. Không cần cài đặt thư viện hay backend.