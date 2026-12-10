# Thư viện Kiến thức AstraPress (`docs/`)

Chào mừng bạn đến với bộ tài liệu **từ con số 0** dành cho dự án **AstraPress (`SE347-R12`)**. Bộ tài liệu này được viết sao cho **một người chưa từng code web vẫn hiểu trọn vẹn**: web chạy như thế nào, tại sao chọn **Astro 7**, các thành phần **3D**, **React**, **Svelte**, **GitHub Actions** và **Netlify** phối hợp ra sao, cũng như cách chạy demo và trả lời câu hỏi bảo vệ.

Bạn có thể đọc bộ tài liệu này theo **2 cách**:
1. Đọc trực tiếp trên GitHub trong thư mục `docs/handbook/`.
2. Đọc với giao diện đẹp (có mục lục tự động, tìm kiếm Pagefind) ngay trên website tại đường dẫn **`/docs`**.

## Mục lục cho công cụ AI

`/llms.txt` là mục lục ngắn dẫn đến bản Markdown của các chương và một số trang liên quan; nội dung được sinh khi build, không chứa bài cào hoặc tin live. Ví dụ, chương 00 có bản HTML tại `/docs/00-bat-dau-tu-con-so-0/` và bản Markdown tại `/docs/00-bat-dau-tu-con-so-0/index.md`.

Để thêm hoặc sửa chương, chỉnh file trong `docs/handbook/` cùng frontmatter `title`, `summary`, `order`, rồi chạy lại build. Danh sách và nội dung Markdown tự cập nhật từ collection `handbook`. Domain trong mục lục lấy từ `site` trong `astro.config.mjs`; khi triển khai Node tại domain khác, cấu hình `site` tương ứng trước khi build.

Kiểm tra nhanh Netlify: chạy `pnpm build` khi không đặt `DEPLOY_TARGET`, kiểm tra `dist/llms.txt` và `dist/docs/00-bat-dau-tu-con-so-0/index.md`; trên deploy preview, thay origin bên dưới bằng origin preview và kiểm tra cả hai URL với `curl -fsS -D -`.

Kiểm tra Node standalone: chạy `DEPLOY_TARGET=node pnpm build`, kiểm tra các file tương ứng trong `dist/client/`, sau đó chạy `HOST=127.0.0.1 PORT=4321 node ./dist/server/entry.mjs` và ở terminal khác:

```sh
curl -fsS -D - http://127.0.0.1:4321/llms.txt
curl -fsS -D - http://127.0.0.1:4321/docs/00-bat-dau-tu-con-so-0/index.md
```

Kiểm tra mã 200, nội dung và `Content-Type` thực tế; host phục vụ file tĩnh quyết định MIME. Dừng server sau khi kiểm tra.

---

## Lộ trình đọc 10 chương (Từ con số 0 → Bảo vệ tự tin)

### Nhóm 1 · Nền tảng Web (Cho người chưa biết code)
- [Chương 00 · Bắt đầu từ con số 0: Website hoạt động ra sao?](./handbook/00-bat-dau-tu-con-so-0.md)
- [Chương 01 · Astro là gì và vì sao web đọc báo cần Astro?](./handbook/01-astro-la-gi-va-vi-sao-nhanh.md)

### Nhóm 2 · Kiến trúc Astro 7 & Giải phẫu Code
- [Chương 02 · Kiến trúc Islands: Đại dương tĩnh và những Hòn đảo động](./handbook/02-kien-truc-islands-va-da-framework.md)
- [Chương 03 · Bản đồ thư mục dự án & Giải phẫu một file `.astro`](./handbook/03-cau-truc-du-an-va-file-astro.md)
- [Chương 04 · Astro là web tĩnh (SSG) hay server chạy (SSR) & Server Islands](./handbook/04-ssg-ssr-va-server-islands.md)

### Nhóm 3 · Đồ họa 3D & Tự động hóa Không Backend
- [Chương 05 · Giải mã Trang bìa 3D Scrollytelling (Three.js + GLSL + GSAP + Lenis)](./handbook/05-giai-ma-trang-bia-3d-scrollytelling.md)
- [Chương 06 · Robot cào tin tự động bằng GitHub Actions & Tìm kiếm Pagefind](./handbook/06-robot-cao-tin-github-actions.md)

### Nhóm 4 · Deploy, Vận hành & Bảo vệ Seminar
- [Chương 07 · Deploy lên Netlify là gì & Bàn giao cho người không rành kỹ thuật](./handbook/07-deploy-netlify-va-ban-giao-non-tech.md)
- [Chương 08 · Hướng dẫn chạy thử trên máy cá nhân & Xử lý sự cố lúc Demo](./handbook/08-huong-dan-chay-thu-va-su-co-demo.md)
- [Chương 09 · Sổ tay Thuyết trình 25 phút & 20 Câu hỏi Phản biện mẫu](./handbook/09-so-tay-thuyet-trinh-va-hoi-dap.md)

---

## Tài liệu kỹ thuật liên quan
- [Kế hoạch Triển khai & Kịch bản Tổng thể](./IMPLEMENTATION_PLAN.md)
- [Globe Lab — Ghi chú thiết kế CinematicGlobe, dữ liệu và cách chạy](./GLOBE_LAB.md)
- [Kế hoạch FE và bàn giao](./superpowers/plans/2026-12-09-astrapress-fe-handoff.md)
