# To-do List — v2.1

Ứng dụng quản lý công việc cá nhân giao diện tối (Dark Mode), hoạt động hoàn toàn ngoại tuyến (`localStorage`), hỗ trợ chạy trực tiếp trên trình duyệt hoặc đóng gói thành ứng dụng desktop độc lập trên Windows.

---

## Điểm mới ở phiên bản v2.1

* **Nhập ngày giờ chi tiết (`dd/mm/yyyy · hh:mm`):** Cho phép hẹn giờ cụ thể đến từng phút hoặc bỏ trống giờ (tự động lấy hạn cuối ngày `23:59`), hỗ trợ dán nhanh chuỗi ngày giờ và đồng bộ với bộ chọn lịch.
* **Kiểm tra dữ liệu tức thì:** Phát hiện lỗi ngay tại thời điểm gõ phím, giới hạn khoảng năm trong vòng **10 năm** tính từ năm hiện tại (`2026–2036`), kiểm tra năm nhuận, ngày quá hạn và tô đỏ đúng ngăn nhập sai.
* **Đếm ngược 4 cấp độ trực quan:**
  * **Còn xa hạn (`> 3 ngày`):** Quy đổi sang `# năm # tháng # ngày` (tự động ẩn các đơn vị bằng `0`).
  * **Cảnh báo sớm (`≤ 3 ngày` và `> 36 giờ`):** Hiển thị `Còn # ngày` với nhãn **Vàng hổ phách**.
  * **Khẩn cấp (`≤ 36 giờ`):** Tự động chuyển sang đếm ngược `Còn # giờ` / `Còn # phút` với nhãn **Đỏ phát sáng** và cập nhật theo thời gian thực.
  * **Quá hạn (`≤ 0 giờ`):** Hiển thị `Quá hạn # giờ` hoặc `Quá hạn # ngày`.
* **Tối ưu danh sách ưu tiên:** Sắp xếp thứ tự chọn trực quan theo mức độ **Cao → Trung bình → Thấp** (mặc định *Trung bình*).

---

## Tính năng chính

### 1. Cột Hằng ngày (Daily Tasks)
* Tự động làm mới trạng thái hoàn thành khi bước sang ngày mới.
* Hiển thị thẻ nhắc nhở nếu hôm qua còn việc hằng ngày chưa hoàn thành.
* Hỗ trợ kéo thả (`⋮⋮`) để sắp xếp lại thứ tự ưu tiên trong ngày.

### 2. Cột Việc cần làm (Tasks)
* Tự động sắp xếp theo mức độ ưu tiên (**Cao → Trung bình → Thấp**), các việc cùng mức ưu tiên sẽ xếp theo hạn chót gần nhất.
* **Sửa nhanh tại chỗ:** Nhấp đúp (double-click) vào tên công việc bất kỳ để chỉnh sửa nội dung trực tiếp.

### 3. Lưu trữ & Hoàn tác an toàn
* **Ngăn Đã hoàn thành:** Lưu lại các công việc đã xong để khôi phục khi cần, tự động dọn dẹp vĩnh viễn sau **30 ngày**.
* **Hoàn tác nhanh (`Ctrl + Z`):** Thanh thông báo xuất hiện trong 4 giây ngay sau khi tích hoàn thành hoặc xóa việc để khôi phục tức thì.

---

## Phím tắt & Thao tác

| Phím tắt / Thao tác | Chức năng |
| :--- | :--- |
| `N` | Nhảy nhanh vào ô thêm **Việc cần làm** |
| `D` | Nhảy nhanh vào ô thêm việc **Hằng ngày** |
| `Ctrl + Z` | Hoàn tác thao tác hoàn thành hoặc xóa việc vừa thực hiện |
| `Nhấp đúp chuột` | Sửa trực tiếp tên công việc (`Enter` để lưu, `Esc` để hủy) |
| `/` hoặc `:` | Chuyển nhanh giữa các ngăn `dd / mm / yyyy · hh : mm` |

---

## Cấu trúc dự án

```text
To-do_list/
├── index.html      # Cấu trúc giao diện chính
├── style.css       # Giao diện Dark Mode & hệ thống thẻ trạng thái
├── app.js          # Logic xử lý dữ liệu, bộ đếm thời gian thực & kiểm tra nhập liệu
├── main.py         # Khởi chạy cửa sổ desktop bằng pywebview
├── app.ico         # Biểu tượng ứng dụng Windows
└── README.md       # Tài liệu hướng dẫn