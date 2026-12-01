# To-do List & Countdown

Ứng dụng desktop cá nhân chạy độc lập trên Windows (`.exe`), kết hợp quản lý danh sách công việc hằng ngày với bộ đếm ngược (Countdown) cho các cột mốc quan trọng như lịch thi và hạn nộp đồ án.

## Tính năng đã hoàn thiện

### 1. Quản lý cột mốc & Đếm ngược (Countdown)
- **Tạo & theo dõi sự kiện:** Nhập tên sự kiện kèm ngày giờ cụ thể, tự động sắp xếp cột mốc gần nhất lên đầu.
- **Hiển thị đếm ngược thông minh:**
  - Còn từ 48 giờ trở lên: Hiển thị số ngày còn lại (`Còn X ngày`).
  - Dưới 48 giờ: Tự động chuyển sang đếm chi tiết theo giờ và phút (`Còn Xg Yp`), tự động cập nhật mỗi phút.
- **Cảnh báo trực quan theo mức độ khẩn cấp:** Tự động đổi màu viền thẻ theo thời gian còn lại (Xanh dương: > 7 ngày, Vàng cam: ≤ 7 ngày, Đỏ: < 48 giờ, Xám: Đã diễn ra).
- **Theo dõi tiến độ kép:** Gắn từng công việc nhỏ vào một cột mốc lớn để tự động tính phần trăm hoàn thành (`Hoàn thành X/Y việc`) hiển thị ngay trên thanh tiến độ.
- **Lọc nhanh theo sự kiện:** Bấm trực tiếp vào thẻ cột mốc để lọc các công việc thuộc riêng sự kiện đó.

### 2. Quản lý danh sách công việc (To-do List)
- **Thao tác CRUD đầy đủ:** Thêm mới, đánh dấu hoàn thành và xóa công việc.
- **Phân loại mức độ ưu tiên:** Gắn nhãn ưu tiên `P1` (Cao), `P2` (Trung bình), `P3` (Thấp).
- **Bộ lọc trạng thái:** Chuyển đổi nhanh giữa *Tất cả*, *Chưa xong* và *Đã xong*.
- **Thao tác phím tắt:** Nhấn phím `N` ở bất kỳ đâu (ngoài ô nhập liệu) để mở nhanh ô thêm công việc mới.

### 3. Đóng gói Desktop App & Lưu trữ dữ liệu
- **Chạy độc lập không cần trình duyệt:** Bọc giao diện web thành cửa sổ ứng dụng Windows thông qua `pywebview` và đóng gói thành 1 file duy nhất (`To-do_List.exe`) bằng `PyInstaller`.
- **Lưu dữ liệu bền vững & gọn gàng:** Cấu hình `storage_path` lưu dữ liệu ngầm vào thư mục hệ thống `%LOCALAPPDATA%\To-do_List_Data`, đảm bảo giữ nguyên dữ liệu sau khi tắt app mà không sinh thêm thư mục rác cạnh file `.exe`.

## Tech Stack
- **Giao diện & Logic:** HTML5, CSS3, Vanilla JavaScript (ES6+)
- **Desktop Wrapper:** Python, `pywebview`
- **Đóng gói phần mềm:** `PyInstaller`

## Cấu trúc thư mục

```text
To-do_list/
├── index.html      # Cấu trúc giao diện ứng dụng
├── style.css       # Styling, màu sắc cảnh báo và thanh tiến độ
├── app.js          # Logic CRUD, tính toán countdown, bộ lọc và phím tắt
├── main.py         # Khởi tạo cửa sổ pywebview & cấu hình đường dẫn lưu dữ liệu
└── .gitignore      # Bỏ qua file build tạm và file .exe khi push Git
