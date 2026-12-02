# To-do List (v2.0)

Ứng dụng quản lý công việc cá nhân và thói quen hằng ngày dành cho Windows, thiết kế theo giao diện tối **GitHub Dark** tối giản, khởi động nhanh và hoạt động hoàn toàn ngoại tuyến (offline).

## Tính năng chính

### 1. Cột trái — Việc hằng ngày (Daily)
* **Tự động reset theo ngày:** Các đầu việc lặp lại mỗi ngày tự động bỏ dấu tích khi bước sang ngày mới (`00:00`).
* **Nhắc nhở việc còn sót hôm qua:** Hiển thị thông báo đầu cột trái nếu ngày hôm trước còn việc hằng ngày chưa hoàn thành.
* **Kéo thả sắp xếp thứ tự:** Nhấn giữ biểu tượng `⋮⋮` để kéo lên/xuống sắp xếp thứ tự công việc theo ý muốn.

### 2. Cột phải — Việc cần làm
* **Phân loại & sắp xếp tự động:** Tự động đưa các việc mức **Cao** lên đầu, tiếp theo là **Trung bình** và **Thấp**; các việc cùng mức ưu tiên sẽ xếp ngày hạn chót gần hơn lên trước.
* **Đếm ngược ngày thi / hạn chót:** Tùy chọn gắn ngày mục tiêu cho từng việc, tự động tính số ngày còn lại và đổi màu cảnh báo khi sát hạn.
* **Ngăn Đã hoàn thành (cơ chế Thùng rác 30 ngày):** Lưu trữ các việc vừa hoàn thành ở thanh thu gọn cuối trang, hỗ trợ khôi phục lại danh sách chính và tự động xóa vĩnh viễn sau **30 ngày**.

### 3. Phím tắt & Thao tác nhanh
| Thao tác / Phím tắt | Chức năng |
| :--- | :--- |
| **`D`** | Đưa con trỏ vào ô thêm nhanh **Việc hằng ngày** |
| **`N`** | Đưa con trỏ vào ô thêm nhanh **Việc cần làm** |
| **`Ctrl + Z`** | Hoàn tác việc vừa tích hoàn thành hoặc xóa nhầm (trong 4 giây) |
| **Nhấp đúp chuột** | Sửa trực tiếp nội dung công việc tại chỗ (`Enter` để lưu, `Esc` để hủy) |
| **Kéo thả (`⋮⋮`)** | Thay đổi thứ tự danh sách **Hằng ngày** |

## Công nghệ sử dụng
* **Frontend:** HTML5, CSS3, Vanilla JavaScript
* **Desktop Wrapper:** Python (`pywebview`)
* **Đóng gói ứng dụng:** `PyInstaller`

## Cấu trúc thư mục

```text
To-do_list/
├── main.py          # Khởi tạo cửa sổ desktop bằng pywebview
├── index.html       # Cấu trúc giao diện 2 cột
├── style.css        # Giao diện Dark Mode & hiệu ứng chuyển động
├── app.js           # Xử lý logic, đếm ngược, kéo thả và lưu trữ
├── app.ico          # Biểu tượng ứng dụng cho file thực thi Windows
├── .gitignore       # Loại trừ file build và dữ liệu cá nhân
└── README.md        # Tài liệu hướng dẫn
```

## Chạy từ mã nguồn & Đóng gói file `.exe`

### Yêu cầu môi trường
* Python 3.9 trở lên
* Cài đặt các thư viện cần thiết:
  ```powershell
  pip install pywebview pyinstaller
  ```

### Chạy thử trực tiếp bằng Python
```powershell
python main.py
```

### Đóng gói thành file `To-do_List.exe` độc lập
Chạy lệnh sau tại thư mục gốc của dự án để xuất file `.exe` kèm biểu tượng `app.ico` và tự động dọn dẹp các thư mục tạm:

```powershell
pyinstaller --noconsole --onefile --icon=app.ico --name "To-do_List" --distpath . --add-data "index.html;." --add-data "style.css;." --add-data "app.js;." main.py; Remove-Item build, __pycache__, To-do_List.spec -Recurse -Force -ErrorAction SilentlyContinue
```

## Lưu trữ dữ liệu
Toàn bộ danh sách công việc được lưu cục bộ trong thư mục **`To-do_List_Data`** (tự động tạo nằm cạnh file `To-do_List.exe` khi chạy lần đầu), đảm bảo dữ liệu không bị mất khi tắt máy và không phụ thuộc vào kết nối mạng.