# Kế hoạch Triển khai & Kịch bản Bảo vệ — AstraPress (`SE347-R12`)

- **Repository**: `https://github.com/SE347-R12/SE347-R12`
- **Live Production (Netlify)**: `https://astrapress-se347.netlify.app`
- **Netlify Project Dashboard**: `https://app.netlify.com/projects/astrapress-se347`
- **Core Stack**: Astro 7 (`output: 'static'` + adapter Netlify mặc định hoặc Node.js cho container), Tailwind CSS v4, Three.js + GSAP + Lenis, React 19, Svelte 5, Pagefind, GitHub Actions

---

## 1. Mục tiêu Sản phẩm & Tư duy Kiến trúc

**AstraPress** là tòa soạn tin tức kết hợp **3D Scrollytelling Front Cover** nhằm chứng minh trực quan kiến trúc cốt lõi của **Astro 7**:

1. **Trang bìa 3D (`/`)**: Chạy cảnh WebGL Three.js + GSAP ScrollTrigger + Lenis cô lập hoàn toàn trong một Island riêng, có nút `Skip to Newsroom →` và tự dọn sạch GPU/WebGL context khi chuyển trang qua `<ClientRouter />`.
2. **Tòa soạn Tĩnh (`/news`, `/category/[slug]`, `/article/[slug]`, `/search`)**: Render tĩnh từ **Content Layer API** (`src/content.config.ts`) hợp nhất bài Longform `.mdx` và dữ liệu cào tự động `src/data/articles.json`.
3. **Đa UI Framework & Server Island trên cùng 1 trang**:
   - **React 19 (`client:idle`)**: Bộ lọc tin tức + danh sách bài đã lưu (`localStorage`).
   - **Svelte 5 (`client:visible`)**: Thanh đọc bài (tiến độ cuộn, cỡ chữ, chế độ Sáng/Giấy/Tối, lưu bài).
   - **Server Island (`server:defer`)**: `LiveBreakingWidget.astro` render động trên Netlify Functions hoặc server Node.js (có dữ liệu dự phòng nếu API ngoài chậm/lỗi).
4. **X-Ray Islands Mode**: Nút bật/tắt trên header giúp tô viền phân biệt ranh giới giữa Static HTML (0KB JS), Client Islands (Three.js / React / Svelte) và Server Island ngay lúc thuyết trình trước giảng viên.

---

## 2. Sơ đồ Luồng Dữ liệu & Deploy Tự động

```text
[VnExpress RSS + BBC RSS + DEV.to + The Guardian + NYTimes (optional)]
                                  │
                                  ▼  (Cron 6h / Manual workflow_dispatch)
                  GitHub Actions: crawl-news.yml
                  (scripts/crawl.mjs + Zod validate)
                                  │
                                  ▼  (Commit khi có tin mới)
            src/data/articles.json + src/data/crawl-meta.json
                                  │
                                  ▼  (Auto-build trên Git CD / Build Hook)
         Astro 7 Build (Content Layer + Fonts API + Pagefind Index)
                                  │
                                  ▼
         Netlify Production (Static CDN + Netlify Functions SSR)
```

---

## 3. Ánh xạ Demo Trực tiếp theo 4 Phần Seminar (Google Sheet)

| Phần | Chủ đề Seminar | Điểm trình diễn trực tiếp trên AstraPress |
|---|---|---|
| **1** | Giới thiệu Astro & Zero-JS | Mở DevTools (`Network → JS`) trên `/category/technology` (0 framework JS) đối chiếu với `/` (Three.js + GSAP). |
| **2** | Astro Islands & Framework-agnostic | Bấm **X-Ray Islands** trên Header → chỉ rõ React (`client:idle`) tại `/news`, Svelte 5 (`client:visible`) tại `/article/[slug]`, WebGL tại `/` và Server Island (`server:defer`). |
| **3** | Cú pháp `.astro`, Content Layer, SSG vs SSR & Deploy | Mở `src/content.config.ts` & `LiveBreakingWidget.astro`; reload `/news` để thấy đồng hồ Server Island nhảy giây trong khi Static Build ở Footer giữ nguyên; chạy tay workflow `crawl-news.yml` trên GitHub Actions. |
| **4** | So sánh công nghệ & Hiệu năng (Astro 7) | Đối chiếu bảng so sánh tại `/architecture`, demo tìm kiếm không backend tại `/search` (Pagefind) và test chuyển trang qua lại `/` ↔ `/article/[slug]` với `<ClientRouter />`. |

---

## 4. Hướng dẫn Nối Git CD 1 Lần trên Netlify & Bàn giao Non-Tech

### Nối Git Continuous Deployment (15 giây)
Netlify site `astrapress-se347` đã được tạo và deploy live qua Netlify MCP. Để mỗi lần GitHub Actions commit tin mới vào `main` thì Netlify tự rebuild lại website:
1. Mở **Site Configuration** tại: `https://app.netlify.com/projects/astrapress-se347/configuration/deploys`
2. Chọn **Link repository → GitHub → `SE347-R12/SE347-R12`** (nhánh `main`, build command `pnpm run build`, publish `dist`).
3. *(Tùy chọn)* Tạo thêm **Build Hook** trong mục đó và lưu vào GitHub Repository Secret `NETLIFY_BUILD_HOOK` (hoặc `GUARDIAN_API_KEY`, `NYTIMES_API_KEY`) nếu muốn ép trigger build thủ công từ workflow.

### Phương án Bàn giao cho Người không rành Kỹ thuật (Handoff)
- Tòa soạn tách riêng 2 luồng nội dung trong `src/content.config.ts`: tin tổng hợp tự động (`articles.json`) và bài biên tập (`src/data/editorial/*.mdx`).
- Khi bàn giao thực tế cho biên tập viên non-tech, chỉ cần gắn thêm một Git-based / Headless CMS (như **Decap CMS**, **Keystatic** hoặc **Sanity**) trỏ vào bộ sưu tập `editorial` và kích hoạt Netlify Build Hook khi bấm *Publish*.

---

## 5. Kịch bản Thuyết trình Tổng hợp (22–25 phút)

1. **`00:00 – 04:30` (Phần 1 — Giới thiệu & Vấn đề SPA)**: Đặt vấn đề JS bloat ở các trang báo SPA → mở `/category/technology` và DevTools chứng minh Static-First.
2. **`04:30 – 10:30` (Phần 2 — Islands Architecture)**: Bật **X-Ray Islands** trên `/`, `/news`, `/article/astro-7-islands-architecture` để chứng minh cô lập bundle và trộn React + Svelte + Three.js + Server Island.
3. **`10:30 – 16:30` (Phần 3 — `.astro`, SSG/SSR, Pipeline & Deploy)**: Giải thích cấu trúc file `.astro`, Content Layer (`src/content.config.ts`), reload `/news` so sánh timestamp Static vs Server Island, bấm `Run workflow` trong GitHub Actions và giải thích chiến lược deploy Netlify + bàn giao CMS.
4. **`16:30 – 22:00` (Phần 4 — So sánh, 3D Scrollytelling & Kết luận)**: Cuộn trải nghiệm 3D Cover tại `/`, chuyển mượt sang bài đọc qua `<ClientRouter />`, thử tìm kiếm tĩnh Pagefind tại `/search` và đối chiếu bảng so sánh tại `/architecture`.
5. **`22:00 – 25:00`**: Q&A với giảng viên.
