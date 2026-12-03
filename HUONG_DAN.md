# FC NEW GEN – Đưa lên GitHub và Vercel

## Bước 1 – Đưa code lên GitHub
1. Giải nén file zip trên máy (sẽ ra các file: `api`, `src`, `package.json`, `index.html`, ...).
2. Vào https://github.com/new → đặt tên repo (vd `fc-new-gen`) → **Create repository**.
3. Ở trang repo mới, bấm **uploading an existing file**.
4. Mở thư mục đã giải nén, **chọn tất cả file và thư mục bên trong** (không phải file zip) rồi kéo thả vào GitHub.
   Phải thấy `package.json` ngay ở ngoài cùng của repo.
5. Bấm **Commit changes**.

## Bước 2 – Tạo project trên Vercel
1. Vào https://vercel.com/new → đăng nhập bằng GitHub → **Import** repo vừa tạo.
2. Framework Preset: **Vite** (tự nhận). Bấm **Deploy**.

## Bước 3 – Tạo database (để lưu trận đấu, cầu thủ, bình luận)
1. Trong project Vercel → tab **Storage** → **Create Database** → chọn **Upstash → Redis** (gói Free).
2. Gắn vào project, tích cả 3 môi trường (Production, Preview, Development) → **Connect**.

## Bước 4 – Đặt mật khẩu admin
1. **Settings → Environment Variables** → thêm:
   - `ADMIN_PASSWORD` = mật khẩu admin do bạn tự đặt
   - (tuỳ chọn) `SESSION_SECRET` = một chuỗi bí mật bất kỳ
2. Tích cả 3 môi trường → **Save**.

## Bước 5 – Redeploy (bắt buộc)
Tab **Deployments** → dấu **⋯** ở bản trên cùng → **Redeploy**. Chờ trạng thái **Ready**.

## Bước 6 – Kiểm tra và dùng
- Mở `https://<link-của-bạn>/api/health` → phải thấy `"redis":true,"adminPasswordSet":true`.
- Trang admin: `https://<link-của-bạn>/#/admin` (nhập `ADMIN_PASSWORD`).
- Vào admin: thêm cầu thủ → thêm trận → cầu thủ đăng nhập ở mục **Cá Nhân**.

## Quy ước tài khoản cầu thủ
Username = họ tên viết liền không dấu (Phan Thiên Ân → `phanthienan`), mật khẩu mặc định `fcnewgen123`. Cầu thủ tự đổi được trong mục Cá Nhân.

## Chạy thử trên máy (không bắt buộc)
```
npm install
npm run dev     # http://localhost:5173, admin: #/admin, mật khẩu local: fcnewgenadmin
```

## Cập nhật lên bản mới
Nếu repo đã có bản cũ: giải nén zip mới, xóa hết file cũ trong repo rồi upload file mới (hoặc kéo thả đè lên). Vercel tự deploy lại, **không cần đổi biến môi trường hay Redis**, dữ liệu cũ vẫn còn.

## Về cảnh báo trong Build Logs
- `Unknown env config "cache-dir"` do chính Vercel gắn, không phải lỗi của dự án, có thể bỏ qua.
- Cảnh báo `esbuild … install-scripts` đã được loại bỏ ở bản này (bỏ thư viện tsx/express không cần thiết).

## Về giao diện (taste-skill)
Thư mục `public/assets` chứa hai phần lấy từ bộ taste-skill: hiệu ứng quả cầu sáng (`effects`) ở khung đầu trang và bộ đếm số (`moments/counter-rolls`). Nếu hai phần này không tải được, trang vẫn hiển thị bình thường với nền CSS và số tĩnh.

## Tab Đội Hình
- Ba chế độ: Tiêu biểu (điểm cao nhất), Ngẫu nhiên (vẫn theo vị trí yêu thích), Đội hình của tuần (thứ Hai đến Chủ nhật, có nút chuyển tuần).
- Chọn Sân 5 hoặc Sân 7 và sơ đồ; kéo thả cầu thủ trên sân, hoặc chạm để đổi chỗ.
- "Điểm" là điểm tự động tính từ bàn thắng, kiến tạo, kết quả trận và số bàn thua khi cầu thủ ra sân, không phải AI học máy; cầu thủ ít trận được điều chỉnh để không bị đẩy lên quá cao.

## Loại trận và ghi bàn
- **Kèo**: đối thủ là đội ngoài, chỉ ghi tên đội.
- **Derby**: đối thủ là đội ngoài nhưng có cầu thủ của CLB; bàn của người ngoài ghi chung là "Đối thủ". Trận Derby được tính chung vào Kèo (bộ lọc Kèo, bảng cầu thủ và Phong độ đội), thẻ trận vẫn gắn nhãn Derby.
- **Nội bộ**: hai đội đều là cầu thủ của CLB.
- Mỗi bàn có thể là Bàn thắng, Penalty (P) hoặc Phản lưới (OG). Phản lưới được tính cho đội còn lại, không tính bàn hay kiến tạo cho ai; hiện "Tên (OG)" ở đội phản lưới, đội đối thủ hiện "OG".
