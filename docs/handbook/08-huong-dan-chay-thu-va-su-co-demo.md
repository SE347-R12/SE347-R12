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
pnpm test          # Chạy bộ test crawler và các ví dụ đa framework
pnpm run check     # Kiểm tra kiểu ứng dụng Astro và các spec TypeScript
pnpm run build     # Đóng gói toàn bộ web + tạo chỉ mục Pagefind
pnpm run preview   # Mở bản đã đóng gói hoàn chỉnh
```

*(Lưu ý: Máy cần cài **Node.js phiên bản 22 trở lên** vì Astro 7 yêu cầu Node 22+.)*

## Kiểm thử với Vitest

Chạy toàn bộ suite bằng `pnpm test`, hoặc chỉ một spec bằng:

```bash
pnpm test src/lib/formatDateVi.spec.ts
```

Đặt file `*.spec.ts`, `*.spec.tsx` hoặc `*.spec.mjs` cạnh source trong `src/` hoặc `scripts/`. Suite crawler giữ các kiểm thử xử lý tin hiện có. Bốn ví dụ còn lại minh họa:

- TypeScript: `formatDateVi` định dạng timestamp gần ranh giới ngày theo UTC.
- Astro: `NewsCard` render ảnh dự phòng khi bài viết không có ảnh.
- React: `NewsExplorer` chỉ hiện bài thuộc chuyên mục được chọn.
- Svelte: `ReadingToolbar` tăng cỡ chữ từ 18px lên 19px khi bấm `A+`.

`pnpm test` chạy kiểm thử hành vi; `pnpm check` kiểm tra kiểu ứng dụng và spec riêng; `pnpm build` tạo bản production và chỉ mục tìm kiếm Pagefind.

---

## 2. Checklist 5 phút trước giờ lên bảo vệ

1. Mở sẵn **4 tab trình duyệt** trên máy chiếu trước khi bắt đầu nói:
   - Tab 1: `https://astrapress-se347.netlify.app/demo` (Phòng Điều khiển Dev & Seminar)
   - Tab 2: `https://astrapress-se347.netlify.app/?demo=1` (Trang bìa 3D Light Mode kèm Demo Overlay)
   - Tab 3: `https://astrapress-se347.netlify.app/news/?demo=1` (Tòa soạn + Tin nóng trực tiếp + React)
   - Tab 4: `https://github.com/SE347-R12/SE347-R12/actions` (Trang GitHub Actions để bấm demo chạy Robot cào tin)
2. Từ `/demo`, kiểm tra công tắc **`Demo Overlay`** để bật thanh nổi chứa **`X-Ray Islands`** và **`Perf HUD`** trước khi chuyển qua giao diện bạn đọc.
3. Mở sẵn **DevTools (phím F12) → tab Network → chọn bộ lọc `JS`** ở một tab phụ để khi tới Phần 1 & Phần 4 chỉ việc chuyển tab và bấm F5 chứng minh dung lượng JavaScript.

---

## 3. Bảng xử lý nhanh 5 sự cố có thể gặp lúc Demo

| Tình huống bất ngờ | Nguyên nhân | Cách xử lý trong 5 giây |
|---|---|---|
| **Mất Wi-Fi phòng học** | Mạng trường chập chờn | Đã có bản chạy sẵn ở máy cá nhân (`pnpm run build && pnpm run preview`) — mở `http://localhost:4321` thuyết trình bình thường! |
| **Máy chiếu / laptop giật khi xoay 3D** | Laptop không có GPU rời hoặc mở quá nhiều tab | Kéo xuống nhẹ nhàng hoặc bấm **`Skip to Newsroom →`** để trình diễn tốc độ các trang đọc báo; phần 3D giải thích là có tự hạ độ phân giải cho máy yếu. |
| **Ô Live Wire báo "Fallback Local Snapshot"** | API HackerNews bên ngoài phản hồi chậm quá 2.2 giây | Tuyệt vời! Chỉ luôn cho thầy xem cơ chế *Graceful Fallback* (timeout + tự lấy snapshot cục bộ) để web không bao giờ lỗi trắng 500. |
| **Tìm kiếm `/search` không ra kết quả khi chạy `pnpm run dev`** | `astro dev` chưa chạy bước `pagefind` | Trên bản **Netlify live** hoặc khi chạy `pnpm run build && pnpm run preview`, Pagefind luôn hoạt động đầy đủ. |
| **`git push` bị từ chối ở máy mới** | Trên GitHub vừa có commit tự động của Bot cào tin | Chạy `git pull --rebase origin main` rồi `git push` lại là xong. |
