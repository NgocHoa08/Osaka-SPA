# Osaka Spa — Website & Hệ thống Quản trị Đặt lịch

Website và hệ thống quản trị đặt lịch cho **Osaka Spa** (3 cơ sở tại Hà Nội: Nghĩa Tân, Lĩnh Nam, Phú Đô).

## Công nghệ sử dụng
- **Frontend**: React 19, TypeScript, Vite (`src/`, `vercel.json`)
- **Backend**: ASP.NET Core Minimal API (`.NET 11`), Entity Framework Core 11, JWT Auth, SSE Realtime Stream, MailKit 5 (`backend/OsakaSpa.Api`)
- **Database**: Microsoft SQL Server (`MSSQL`)

## Tính năng chính
- **Trang khách hàng**: Trang chủ, danh mục & landing dịch vụ, bảng giá lọc theo nhóm/giới tính/giá, cẩm nang làm đẹp, tìm kiếm tiếng Việt không dấu, tra cứu & hủy lịch hẹn, xuất lịch `.ics`.
- **Đặt lịch chống trùng giờ**: tính khung giờ trống theo sức chứa từng cơ sở, khóa giao dịch chống overbooking, chiết khấu nhóm tự động (2–3 người giảm 5%, 4+ người giảm 10%).
- **Trang quản trị (`/admin`)**:
  - Nhận đơn đặt lịch & yêu cầu tư vấn **thời gian thực (SSE)** kèm nhãn `MỚI` và chuông báo.
  - Phân quyền **Quản trị tổng (`SuperAdmin`)** và **Quản lý từng cơ sở (`BranchAdmin`)** — cô lập dữ liệu từng cơ sở ở backend.
  - Trình soạn thảo **Bài viết Cẩm nang** hỗ trợ chỉnh sửa **Heading 1 (`H1`), Heading 2 (`H2`), `H3`**, danh sách, trích dẫn và xem trước trực tiếp.
  - **Cấu hình Mail (SMTP)**: nhận email đơn đặt hàng mới theo từng cơ sở, tự động gửi email tiếp nhận / xác nhận / hủy cho khách, kiểm tra SMTP và xem nhật ký gửi thư.

## Chạy ở máy local

```bash
# 1. Cài đặt gói frontend
npm install

# 2. Chạy Backend .NET 11 (tự động migrate & seed database OsakaSpa trên .\SQLEXPRESS)
npm run api

# 3. Chạy Frontend React (cửa sổ terminal khác)
npm run dev
```

Truy cập:
- Website: `http://localhost:5173`
- Quản trị: `http://localhost:5173/admin`
- API: `http://localhost:5000`

### Tài khoản mặc định (hãy đổi mật khẩu khi lên Production)
| Tài khoản | Mật khẩu | Vai trò | Cơ sở |
| :--- | :--- | :--- | :--- |
| `admin` | `OsakaSpa@2026` | `SuperAdmin` | Toàn hệ thống |
| `nghiatan` | `NghiaTan@2026` | `BranchAdmin` | Cơ sở Nghĩa Tân |
| `linhnam` | `LinhNam@2026` | `BranchAdmin` | Cơ sở Lĩnh Nam |
| `phudo` | `PhuDo@2026` | `BranchAdmin` | Cơ sở Phú Đô |

## Hướng dẫn Deploy (Cách 1: Frontend Vercel + Backend .NET 11 Docker)

### Bước 1: Deploy Frontend lên Vercel
1. Vào [vercel.com](https://vercel.com) → **Add New Project** → chọn repo `NgocHoa08/Osaka-SPA`.
2. Giữ nguyên cấu hình mặc định (Vercel tự nhận `vercel.json`: Framework `Vite`, Build `npm run build`, Output `dist`).
3. Thêm biến môi trường (sau khi có URL Backend ở Bước 2):
   - `VITE_API_URL` = `https://<domain-backend-cua-ban>` (không có dấu `/` cuối)
4. Bấm **Deploy**.

### Bước 2: Deploy Backend `.NET 11` + PostgreSQL lên Render (1-click Blueprint)
1. Vào [dashboard.render.com](https://dashboard.render.com) → **New +** → **Blueprint** → chọn repo **`NgocHoa08/Osaka-SPA`**.
2. Render tự đọc file [render.yaml](render.yaml) và tạo sẵn:
   - Database **PostgreSQL** (`osaka-spa-db`, region Singapore)
   - Web Service **Docker `.NET 11`** (`osaka-spa-api`, region Singapore, tự sinh `Jwt__Key`, tự nối `DATABASE_URL` và mở CORS cho `https://*.vercel.app`)
3. Bấm **Apply** và chờ build Docker (~2–3 phút) → copy URL backend dạng `https://osaka-spa-api.onrender.com`.
   - *(Gợi ý: gói Render Free Postgres hết hạn sau 30 ngày; để dùng miễn phí lâu dài không hết hạn, bạn có thể thay biến `DATABASE_URL` sang chuỗi kết nối PostgreSQL của **Neon** hoặc **Supabase**, hoặc dùng chuỗi kết nối **MSSQL** qua `ConnectionStrings__DefaultConnection` — backend tự nhận diện cả hai.)*
- **Cách B — VPS Linux với Docker Compose**:
  ```bash
  MSSQL_SA_PASSWORD="MatKhauManh!2026" \
  JWT_KEY="ChuoiBiMatDaiItNhat32KyTuChoProduction!" \
  CORS_ALLOWED_ORIGINS="https://<ten-du-an>.vercel.app" \
  docker compose up -d --build
  ```

### Bước 3: Hoàn tất cấu hình trên `/admin`
1. Mở `https://<ten-du-an>.vercel.app/admin` → đăng nhập `admin` và **Đổi mật khẩu**.
2. Mở tab **Cấu hình Mail** → cập nhật `Địa chỉ website` thành `https://<ten-du-an>.vercel.app`, cấu hình Gmail App Password & email nhận đơn từng cơ sở → bấm **Gửi email thử** để xác nhận.

## Kiểm thử
```bash
npm test          # 35 frontend unit tests (Vitest)
npm run build     # TypeScript + Vite production build
npm run test:api  # 29 backend .NET 11 tests (xUnit)
npm run e2e       # 63 full-stack Playwright E2E checks
```
