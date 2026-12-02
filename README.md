# To-do List v3.0 (Desktop App)

Ứng dụng quản lý công việc cá nhân và thói quen hằng ngày tối giản trên nền tối (Dark Mode), đóng gói chạy độc lập trên máy tính bằng Python (`pywebview`) kết hợp HTML/CSS/JavaScript thuần.

## Tính năng chính

### 1. Quản lý Việc hằng ngày (Daily Habits)
- **Tự động làm mới mỗi ngày:** Các đầu việc lặp lại hằng ngày tự động bỏ dấu tích khi bước sang ngày mới để bắt đầu chu kỳ tiếp theo.
- **Nhắc nhở việc chưa hoàn thành hôm qua:** Hiển thị thông báo đầu ngày nếu hôm qua còn thói quen chưa hoàn thành.
- **Sắp xếp linh hoạt:** Hỗ trợ kéo thả (`⋮⋮`) để thay đổi thứ tự ưu tiên các thói quen hằng ngày.

### 2. Quản lý Việc cần làm (To-do List)
- **Sắp xếp thông minh:** Tự động ưu tiên theo mức độ (`Cao` → `Trung bình` → `Thấp`), cùng mức ưu tiên sẽ xếp công việc có hạn chót gần nhất lên trước.
- **Nhập hạn chót chi tiết & Đếm ngược 4 cấp độ:** Hỗ trợ nhập ngày giờ theo định dạng `dd/mm/yyyy · hh:mm` (hoặc chọn nhanh từ lịch) và tự động đổi màu cảnh báo:
  - **Bình thường (`> 3 ngày`):** Hiển thị theo năm / tháng / ngày còn lại.
  - **Sắp đến hạn (`≤ 3 ngày`):** Nhãn vàng hổ phách.
  - **Khẩn cấp (`≤ 36 giờ`):** Nhãn đỏ san hô, đếm ngược chi tiết theo giờ / phút.
  - **Quá hạn:** Tự động đánh dấu thời gian đã quá hạn.
- **Chỉnh sửa nhanh:** Nhấp đúp (double-click) trực tiếp vào tên công việc để sửa nội dung.
- **Ngăn Đã hoàn thành & Hoàn tác:** Công việc sau khi tích xong được lưu trữ trong 30 ngày trước khi tự động dọn dẹp; hỗ trợ khôi phục hoặc hoàn tác nhanh bằng `Ctrl + Z`.

### 3. Timer Học & Giải lao toàn màn hình (Focus Timer)
- **3 mốc thời gian chuẩn kèm gợi ý đầu việc:**
  - `25 / 5p`: Đọc tài liệu, ôn từ vựng, làm bài ngắn hoặc khởi động đầu giờ.
  - `52 / 17p`: Viết code, làm đồ án, viết báo cáo hoặc việc cần tập trung cao.
  - `90 / 20p`: Học kiến thức mới, giải bài khó, nghiên cứu sâu hoặc ôn thi.
- **Tùy chỉnh linh hoạt:** Cho phép tự nhập số phút học/nghỉ riêng và tự động lưu cấu hình cho lần mở sau.
- **Chế độ tập trung toàn màn hình:** Ẩn toàn bộ danh sách công việc khi bắt đầu đếm ngược, tự động chuyển thẳng từ **Đang học** sang **Giải lao** kèm gợi ý thư giãn phù hợp và âm báo riêng biệt cho từng giai đoạn.

## Phím tắt

| Phím tắt | Chức năng |
| :--- | :--- |
| `N` | Nhập nhanh việc cần làm mới |
| `D` | Nhập nhanh việc hằng ngày mới |
| `Ctrl + Z` | Hoàn tác thao tác hoàn thành / xóa việc gần nhất |
| `Space` | Tạm dừng / Tiếp tục khi đang chạy Timer |
| `Esc` | Đóng cửa sổ Timer |

## Cài đặt và chạy từ mã nguồn

**Yêu cầu:** Python 3.8+

1. Cài đặt thư viện `pywebview`:
   ```bash
   pip install pywebview