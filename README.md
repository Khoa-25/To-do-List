# To-do List (v3.1)

Ứng dụng quản lý công việc cá nhân, thói quen hằng ngày và lịch trình sự kiện tối giản, giao diện tối (Dark Mode) hiện đại, lưu trữ dữ liệu cục bộ trên trình duyệt (`localStorage`) và hoạt động mượt mà không cần cài đặt backend.

## ✨ Tính năng nổi bật

### 1. Quản lý Sự kiện (Events) & Việc cần làm (Tasks)
* **Phân loại tách biệt:** Chuyển đổi linh hoạt giữa chế độ **Việc làm** và **Sự kiện** ngay trên thanh nhập liệu.
* **Ghim & Sắp xếp thông minh:**
  * **Sự kiện** luôn được ghim lên đầu danh sách và tự động sắp xếp theo mốc thời gian gần nhất.
  * **Việc cần làm** tự động phân loại theo mức độ ưu tiên (**Cao** → **Trung bình** → **Thấp**) và hạn chót gần nhất.
* **Chuyển đổi nhanh 1 chạm:** Hỗ trợ nút `⇄ Sự kiện` khi rê chuột để chuyển đổi nhanh các đầu việc có ngày sang dạng Sự kiện.
* **Xem chi tiết ngày giờ:** Nhấp vào từng dòng sự kiện hoặc việc có hạn chót để mở/ẩn ngăn hiển thị ngày giờ chính xác (`dd/mm/yyyy HH:mm`).

### 2. Hệ thống Đếm ngược 4 cấp độ & Lịch chọn ngày Dark Mode
* **Cảnh báo trực quan theo thời gian thực:**
  * **> 3 ngày:** Màu tím đặc trưng (đối với Sự kiện) hoặc xanh xám dịu (đối với Việc làm).
  * **≤ 3 ngày (và > 36 giờ):** Chuyển sang **vàng hổ phách phát sáng** để nhắc nhở chuẩn bị.
  * **≤ 36 giờ:** Đếm lùi chi tiết theo giờ/phút với **màu đỏ san hô phát sáng**.
  * **Quá hạn / Đã diễn ra:** Hiển thị trạng thái `Quá hạn` hoặc `Đã diễn ra`.
* **Nhập ngày giờ thông minh & Bảng lịch tùy chỉnh:** Hỗ trợ nhập nhanh `dd/mm/yyyy` kèm khung giờ `hh:mm` (tùy chọn), dán trực tiếp chuỗi ngày giờ, kiểm tra ngày quá hạn tức thì và tích hợp bảng lịch mini Dark Mode đồng bộ giao diện.

### 3. Việc hằng ngày (Daily Habits)
* Tự động làm mới trạng thái mỗi ngày mới và hiển thị tiến độ hoàn thành (`x/y`).
* **Nhắc nhở thông minh:** Tự động hiển thị thông báo các đầu việc hằng ngày chưa hoàn thành từ hôm qua.
* **Kéo thả sắp xếp:** Dễ dàng thay đổi thứ tự ưu tiên các thói quen hằng ngày bằng thao tác kéo thả (`⋮⋮`).

### 4. Lưu trữ tự động 30 ngày & Hoàn tác (Undo)
* **Ngăn Đã hoàn thành:** Lưu lại các công việc đã xong và tự động dọn dẹp vĩnh viễn sau **30 ngày**.
* **Ngăn Sự kiện đã qua:** Các sự kiện sau khi diễn ra **24 giờ** sẽ tự động chuyển xuống ngăn lưu trữ riêng và tự xóa sau **30 ngày**, giúp danh sách chính luôn gọn gàng.
* **Hoàn tác tức thì:** Hỗ trợ khôi phục lại thao tác xóa hoặc hoàn thành nhầm trong vòng 4 giây bằng nút bấm hoặc phím tắt `Ctrl + Z`.

### 5. Focus Timer (Bộ đếm Học & Giải lao toàn màn hình)
* Tích hợp sẵn các chu kỳ tập trung khoa học: **25/5p**, **52/17p**, **90/20p** hoặc tùy chỉnh tự do.
* Tự động chuyển pha từ **Đang học** sang **Giải lao** kèm âm báo nhẹ nhàng, gợi ý thư giãn theo thời lượng nghỉ và tùy chọn tự động lặp vòng.

## ⌨️ Phím tắt hỗ trợ

| Phím tắt | Chức năng |
| :--- | :--- |
| `N` | Nhập nhanh **Việc cần làm / Sự kiện** mới |
| `D` | Nhập nhanh **Việc hằng ngày** mới |
| `Ctrl + Z` / `Cmd + Z` | **Hoàn tác** thao tác xóa hoặc hoàn thành gần nhất |
| `Double-click` vào tiêu đề | **Chỉnh sửa trực tiếp** tên công việc / sự kiện |
| `Space` *(trong Timer)* | Tạm dừng / Tiếp tục bộ đếm thời gian |
| `Esc` | Đóng bảng lịch chọn ngày hoặc thoát màn hình Timer |

## 🚀 Cài đặt & Sử dụng

Dự án sử dụng thuần HTML, CSS và Vanilla JavaScript, không phụ thuộc thư viện ngoài:

1. Tải mã nguồn về máy hoặc clone repository:
   ```bash
   git clone <đường-dẫn-repo-của-bạn>
   ```
2. Mở trực tiếp file `index.html` bằng bất kỳ trình duyệt hiện đại nào (Chrome, Edge, Firefox, Safari...) hoặc đóng gói thành ứng dụng desktop qua WebView2 / Electron.

## 📁 Cấu trúc thư mục

```text
├── index.html   # Cấu trúc giao diện chính, thanh nhập liệu, ngăn lưu trữ & pop-up Timer
├── style.css    # Giao diện Dark Mode, hiệu ứng đếm ngược 4 nấc & bảng lịch mini
├── app.js       # Logic quản lý tác vụ, sự kiện, lịch tùy chỉnh, lưu trữ & Focus Timer
└── README.md    # Tài liệu hướng dẫn dự án
```