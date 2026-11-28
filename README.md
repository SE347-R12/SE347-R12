# AstraPress (`SE347-R12`)

**Tạp chí Số & Tòa soạn Tin tức Thế hệ mới** xây dựng trên **Astro 7**, kết hợp **3D Scrollytelling Cover** (Three.js + GSAP ScrollTrigger + Lenis), **Islands đa Framework** (React 19 + Svelte 5), **Server Islands (`server:defer`)**, **Tìm kiếm tĩnh Pagefind** và **GitHub Actions News Crawler** triển khai trên **Netlify**.

- **Live URL**: https://astrapress-se347.netlify.app
- **Cẩm nang 10 chương từ con số 0 (trên web)**: https://astrapress-se347.netlify.app/docs
- **Bản đồ Seminar & Demo**: https://astrapress-se347.netlify.app/architecture
- **Thư mục tài liệu Markdown**: [docs/README.md](./docs/README.md) · [docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)

## Kiến trúc nổi bật

- **Trang chủ `/` (3D Scrollytelling Island)**: Nền WebGL Three.js + **GLSL Shaders** (sóng địa hình & hào quang Fresnel) + GSAP ScrollTrigger + Lenis cô lập hoàn toàn tại `/`, có thanh 4 chấm điều hướng chương, tự động `dispose()` WebGL context qua vòng đời `<ClientRouter />` (`astro:page-load` / `astro:before-swap`).
- **Tòa soạn Tĩnh (`/news`, `/category/[slug]`, `/article/[slug]`, `/docs`)**: Dùng Astro 7 Content Layer API (`src/content.config.ts`) hợp nhất bài Longform `.mdx`, 10 chương cẩm nang từ con số 0 (`docs/handbook/*.md`) và dữ liệu cào tự động (`src/data/articles.json`) kiểm định bằng Zod.
- **Multi-Framework Islands**:
  - `NewsExplorer.tsx` (**React 19**, `client:idle`): Lọc đa chiều (chuyên mục, nguồn, ngôn ngữ, tìm kiếm), phân trang và lưu bài đọc sau (`localStorage`).
  - `ReadingToolbar.svelte` (**Svelte 5**, `client:visible`): Thanh tiến độ đọc, cỡ chữ, đổi nền Sáng / Giấy / Tối, chép link và **Nghe báo (Web Speech API)**.
  - `LiveBreakingWidget.astro` (**Server Island**, `server:defer`): Render động trên Netlify Functions hoặc server Node.js.
- **Công cụ Thuyết trình trên Header**: Nút **X-Ray Islands** (tô viền ranh giới từng đảo) và **Perf HUD** (đo số file JS & dung lượng KB thực tế của trang hiện tại).
- **Tự động hóa GitHub Actions**:
  - `.github/workflows/crawl-news.yml`: Cào tin định kỳ 6 giờ/lần (và hỗ trợ chạy tay `workflow_dispatch`) từ VnExpress RSS, BBC News RSS, DEV Community API, The Guardian API (và NYTimes API nếu cấu hình `NYTIMES_API_KEY`).
  - `.github/workflows/ci.yml`: Chạy Vitest (`pnpm test`), kiểm tra kiểu ứng dụng và spec (`pnpm check`) và build cùng chỉ mục Pagefind.

## Lệnh chạy local

```bash
pnpm install
pnpm run crawl     # (Tùy chọn) Cập nhật tin mới từ RSS/API
pnpm test          # Chạy Vitest cho crawler và ví dụ TypeScript/Astro/React/Svelte
pnpm run dev       # Chạy môi trường phát triển Astro 7
pnpm run check     # Kiểm tra kiểu ứng dụng Astro và spec TypeScript riêng
pnpm run build     # Build bản production + tạo static search index Pagefind
pnpm run preview   # Xem trước bản build
```

Spec `*.spec.*` nằm cạnh source; chạy riêng một file bằng
`pnpm test src/lib/formatDateVi.spec.ts`. Xem [hướng dẫn kiểm thử](docs/handbook/08-huong-dan-chay-thu-va-su-co-demo.md#kiểm-thử-với-vitest).

## Chạy bản production bằng Node.js hoặc Docker

Mặc định `pnpm build` chọn adapter Netlify. Đặt `DEPLOY_TARGET=node` **khi build** để chọn adapter Node.js; các trang vẫn được tạo tĩnh và server island chạy trên server Node.

```bash
DEPLOY_TARGET=node pnpm build
HOST=0.0.0.0 PORT=4321 node ./dist/server/entry.mjs
```

Hoặc dùng Docker:

```bash
docker build -t astrapress .
docker run --rm -p 4321:4321 astrapress
```

Mở <http://localhost:4321>. Trang `/news` có server island; `/search` dùng chỉ mục Pagefind. Mỗi target cần build riêng: bản Node đặt trang tĩnh và chỉ mục trong `dist/client`, còn bản Netlify dùng `dist`. Đổi `site` trong `astro.config.mjs` khi triển khai lên domain khác để sitemap và URL chuẩn trỏ đúng địa chỉ.

Xem thêm [hướng dẫn deploy](docs/handbook/07-deploy-netlify-va-ban-giao-non-tech.md).
