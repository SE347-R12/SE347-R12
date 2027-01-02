---
title: "Chương 08 · Hướng dẫn chạy thử trên máy cá nhân & Xử lý sự cố lúc Demo"
order: 8
section: "Deploy & Bảo vệ"
summary: "Hướng dẫn từng bước cài Node/pnpm và chạy web trên máy cá nhân cho người mới, checklist 5 phút trước giờ bảo vệ, và cách cứu nguy nếu gặp sự cố."
readTime: 5
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Bạn không cần nhớ thuộc lòng dòng lệnh. Khi cần mở lại dự án trên máy cá nhân hoặc chuẩn bị máy chiếu trước giờ báo cáo, chỉ cần làm đúng theo sổ tay này.

---

## 1. Chạy dự án trên máy cá nhân (Chỉ 4 bước)

Mở Terminal (PowerShell hoặc VS Code Terminal) tại thư mục `SE347-R12` và chạy lần lượt:

```bash
# Bước 1: Kéo bản code + tin tức mới nhất từ GitHub về máy
git pull

# Bước 2: Cài đặt thư viện (chỉ cần chạy lần đầu hoặc khi có gói mới)
pnpm install

# Bước 3: Mở chế độ xem thử lúc phát triển (truy cập http://localhost:4321)
pnpm run dev
```

Nếu muốn kiểm tra giống hệt bản đang chạy ngoài Internet (kể cả thanh tìm kiếm Pagefind):

```bash
pnpm test          # Chạy bộ test tự động kiểm tra logic crawler
pnpm run check     # Kiểm tra xem code TypeScript & Astro có lỗi nào không
pnpm run build     # Đóng gói toàn bộ web + tạo chỉ mục Pagefind
pnpm run preview   # Mở bản đã đóng gói hoàn chỉnh
```

Trên Windows, hãy build bằng adapter Node rồi mở ở cổng 4322 (PowerShell):

```powershell
$env:DEPLOY_TARGET='node'
pnpm run build
pnpm astro preview stop
pnpm astro preview --port 4322
```

Mỗi lần build lại phải khởi động lại preview. Nếu không, Tech Wire chỉ hiện `From the archive`, vì server cũ không đọc được yêu cầu từ trang mới.

*(Lưu ý: Máy cần cài **Node.js phiên bản 22 trở lên** vì Astro 7 yêu cầu Node 22+.)*

---

## 2. Checklist 5 phút trước giờ lên bảo vệ

1. Mở sẵn **4 tab trình duyệt** trên máy chiếu trước khi bắt đầu nói:
   - Tab 1: `https://astrapressse347.netlify.app/demo` (Phòng Điều khiển Dev & Seminar)
   - Tab 2: `https://astrapressse347.netlify.app/?demo=1` (Trang bìa quả địa cầu 3D kèm Demo Overlay)
   - Tab 3: `https://astrapressse347.netlify.app/news/?demo=1` (Tòa soạn + bộ lọc React + Tech Wire gần cuối trang)
   - Tab 4: `https://github.com/SE347-R12/SE347-R12/actions` (Trang GitHub Actions để bấm demo chạy Robot cào tin)
2. Từ `/demo`, kiểm tra công tắc **`Demo Overlay`** để bật thanh nổi chứa **`X-Ray Islands`** và **`Perf HUD`** trước khi chuyển qua giao diện bạn đọc.
3. Mở sẵn **DevTools (phím F12) → tab Network → chọn bộ lọc `JS`** ở một tab phụ để khi tới Phần 1 & Phần 4 chỉ việc chuyển tab và bấm F5 chứng minh dung lượng JavaScript.

---

## 3. Bảng xử lý nhanh 5 sự cố có thể gặp lúc Demo

| Tình huống bất ngờ | Nguyên nhân | Cách xử lý trong 5 giây |
|---|---|---|
| **Mất Wi-Fi phòng học** | Mạng trường chập chờn | Đã có bản chạy sẵn ở máy cá nhân ở cổng 4322 (xem mục 1). Ảnh bài báo và tin Hacker News vẫn cần mạng, phần còn lại chạy bình thường. |
| **Máy chiếu / laptop giật khi xoay 3D** | Laptop không có GPU rời hoặc mở quá nhiều tab | Bấm **`Newsroom`** trên menu để trình diễn các trang đọc báo. Code đã giới hạn độ phân giải quả cầu và ngừng vẽ khi đứng yên. |
| **Khối Tech Wire ghi `From the archive`** | API Hacker News phản hồi chậm quá 2,2 giây, hoặc preview local chưa khởi động lại sau khi build | Khởi động lại preview nếu đang chạy local. Nếu do API chậm, chỉ luôn cho thầy xem cơ chế *Graceful Fallback* (timeout + tự lấy snapshot cục bộ) để web không bao giờ lỗi trắng 500. |
| **Tìm kiếm `/search` không ra kết quả khi chạy `pnpm run dev`** | `astro dev` chưa chạy bước `pagefind` | Trên bản **Netlify live** hoặc khi chạy `pnpm run build && pnpm run preview`, Pagefind luôn hoạt động đầy đủ. |
| **Ảnh gốc từ báo ngoài bị chặn / chết link** | Hotlink bên thứ ba hết hạn hoặc chặn referrer | Trình duyệt tự chuyển sang ảnh dự phòng cục bộ một lần (`fallback-news.svg`), không lặp request và giữ nguyên khung thẻ để không vỡ bố cục. |
| **Chuyển trang hơi chậm khi mạng yếu** | Tải route mới qua View Transitions | Thanh tiến trình mảnh 2px đầu trang chỉ hiện sau 150ms và tự đặt lại tối đa sau 10 giây nếu điều hướng bị hủy. |
| **`git push` bị từ chối ở máy mới** | Trên GitHub vừa có commit tự động của Bot cào tin | Chạy `git pull --rebase origin main` rồi `git push` lại là xong. |
