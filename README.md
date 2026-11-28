# AstraPress (`SE347-R12`)

**Tạp chí Số & Tòa soạn Tin tức Thế hệ mới** xây dựng trên **Astro 7**, kết hợp **3D Scrollytelling Cover** (Three.js + GSAP ScrollTrigger + Lenis), **Islands đa Framework** (React 19 + Svelte 5), **Server Islands (`server:defer`)**, **Tìm kiếm tĩnh Pagefind** và **GitHub Actions News Crawler** triển khai trên **Netlify**.

- **Live URL**: https://astrapress-se347.netlify.app
- **Bản đồ Seminar & Demo**: https://astrapress-se347.netlify.app/architecture
- **Kế hoạch triển khai chi tiết**: [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)

## Kiến trúc nổi bật

- **Trang chủ `/` (3D Scrollytelling Island)**: Nền WebGL Three.js + GSAP ScrollTrigger + Lenis cô lập hoàn toàn tại `/`, tự động `dispose()` WebGL context và `ScrollTrigger` qua vòng đời `<ClientRouter />` (`astro:page-load` / `astro:before-swap`).
- **Tòa soạn Tĩnh (`/news`, `/category/[slug]`, `/article/[slug]`)**: Dùng Astro 7 Content Layer API (`src/content.config.ts`) hợp nhất bài Longform `.mdx` và dữ liệu cào tự động (`src/data/articles.json`) kiểm định bằng Zod.
- **Multi-Framework Islands**:
  - `NewsExplorer.tsx` (**React 19**, `client:idle`): Lọc tin nhanh và lưu bài đọc sau (`localStorage`).
  - `ReadingToolbar.svelte` (**Svelte 5**, `client:visible`): Thanh tiến độ đọc, cỡ chữ và đổi nền Sáng / Giấy / Tối.
  - `LiveBreakingWidget.astro` (**Server Island**, `server:defer`): Render động mỗi lượt tải trên Netlify Functions.
- **X-Ray Islands Mode**: Nút bật/tắt ngay trên thanh điều hướng để soi ranh giới các đảo tĩnh, client và server phục vụ thuyết trình.
- **Tự động hóa GitHub Actions**:
  - `.github/workflows/crawl-news.yml`: Cào tin định kỳ 6 giờ/lần (và hỗ trợ chạy tay `workflow_dispatch`) từ VnExpress RSS, BBC News RSS, DEV Community API, The Guardian API (và NYTimes API nếu cấu hình `NYTIMES_API_KEY`).
  - `.github/workflows/ci.yml`: Kiểm tra kiểu (`astro check`) và build (`astro build && pagefind --site dist`).

## Lệnh chạy local

```bash
pnpm install
pnpm run crawl     # (Tùy chọn) Cập nhật tin mới từ RSS/API
pnpm run dev       # Chạy môi trường phát triển Astro 7
pnpm run check     # Kiểm tra TypeScript & Astro templates
pnpm run build     # Build bản production + tạo static search index Pagefind
pnpm run preview   # Xem trước bản build
```
