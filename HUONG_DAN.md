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

## Tính năng chính
- **Cầu thủ**: dạng Thẻ (kiểu FUT, khung avatar theo Overall 6X–9X) hoặc Bảng thống kê (PL, G, A, G+A). Mục Thủ môn dành cho cầu thủ có vị trí GK.
- **Vị trí**: mỗi cầu thủ chọn 3 vị trí ưu tiên theo thứ tự ở mục Cá Nhân.
- **Overall và phong độ**: máy chủ và trình duyệt tự tính từ kết quả các trận, không hiển thị công thức. Admin đặt Overall khởi điểm của từng cầu thủ (tab Cầu thủ, mặc định 7X), hoặc chọn "Đặt mốc" (ví dụ 8X): Overall lấy mốc đó làm điểm xuất phát, các trận sau đó vẫn tự thăng giáng. Khi thêm/sửa trận, mục 5 cho phép ghi đè điểm trận của từng cầu thủ (để trống = tự tính); phong độ tự cập nhật theo điểm đó. Trong đội hình từng trận, tên rút gọn (T. Ân) kèm vòng tròn điểm: từ 7 xanh lá, dưới 7 cam, dưới 6 đỏ, cao nhất trận xanh dương kèm ngôi sao.
- **Đội Hình (Team of the Week)**: chọn tuần (hoặc từng trận), sân 5 hoặc sân 7 và sơ đồ; có thể kéo thả chỉnh tay.
- **Chia Team**: chọn cầu thủ đi đá, chia hai đội cân bằng, bấm Chia lại để ra tổ hợp khác, chạm hai cầu thủ để đổi chỗ.
- **Nhập trận** (admin): chọn loại trận, ngày, sân 5 hoặc sân 7, đội hình, bàn thắng, kiến tạo, penalty, phản lưới.

- **Đội hình**: có 2 tab. Team of the Week (tự chọn theo phong độ) và Dream Team (tự chọn cầu thủ cho từng vị trí, chọn sân 5 hoặc 7, có nút Xuất ảnh PNG để đăng nhóm).
- **Bình luận**: chỉ người viết mới xóa được bình luận của mình (admin cũng không xóa được).
- **Cài web app**: mục Cá Nhân có phần "Tải web về máy" hướng dẫn cho iPhone và Android. Bản admin cài từ địa chỉ `https://<link-của-bạn>/admin` sẽ mở thẳng trang admin.
- **Vị trí trong trận** (admin): khi thêm/sửa trận, mục 5 cho chỉnh tối đa 3 vị trí thi đấu thực tế của từng cầu thủ; điểm trận tự tính theo vị trí mới.

## Cầu Ngoài
- Trong trận **Derby** và **Nội bộ**, bước chọn đội hình có thêm dòng **Cầu Ngoài** với hai nút A và B (có thể bật cả hai, tức là mỗi đội có một Cầu Ngoài).
- Cầu Ngoài có trong danh sách người ghi bàn và người kiến tạo (cả penalty và phản lưới). Không có tài khoản, không được chấm điểm, không vào bảng cầu thủ.
- Ở kết quả trận hiện là "Cầu Ngoài" (đầy đủ), ví dụ "Cầu Ngoài (P)", "Cầu Ngoài (OG)", "Kiến tạo: Cầu Ngoài".
- Trận Kèo không có Cầu Ngoài.

## Scroll Reveal
Các khối (thẻ, bảng, tiêu đề mục, thanh tab...) hiện dần khi cuộn tới. Tự tắt nếu thiết bị bật giảm chuyển động.

## Đội Hình: Team of the Week, Dream Team, Chia Team
Mục Đội Hình có ba mục nhỏ: Team of the Week, Dream Team và Chia Team.

## Quả Bóng Vàng (bình chọn kín cầu thủ hay nhất tháng)
- **Admin** (tab "Bóng vàng"): chọn tháng, đặt giờ bắt đầu và giờ kết thúc (bỏ trống thì mở ngay, không giới hạn giờ), có thể sửa, khóa, mở lại hoặc xóa đợt bình chọn. Ứng viên là cầu thủ đã ra sân ít nhất một trận trong tháng. Admin không xem được phiếu trước khi công bố.
- **Cầu thủ** đăng nhập, chọn 7 cầu thủ theo thứ tự hạng 1 đến 7 (không chọn chính mình), điểm 15-12-10-8-6-4-2, có thể đổi phiếu cho tới khi đóng. Mục "Luật bầu chọn" nằm trong tab Quả Bóng Vàng, bên cạnh mục "Bầu chọn" (hiện trước).
- **Công bố kết quả** khi một trong ba điều kiện đúng: mọi người đã bình chọn xong, hết giờ bình chọn, hoặc admin khóa. Khi đó hiện cầu thủ thắng giải và bảng xếp hạng đầy đủ của tháng.
- Trang Quả Bóng Vàng dùng theme vàng gold riêng.


## Giao diện
- Thanh điều hướng dưới điện thoại dùng hiệu ứng kính lỏng (liquid glass); thấu kính kính trượt theo mục đang chọn.
- Khối "trận gần nhất" ở đầu trang: mặt sân tím hiện ra, các vạch kẻ sân được vẽ lần lượt, sau đó kết quả hiện dần (khoảng 3 giây, tự chạy).
