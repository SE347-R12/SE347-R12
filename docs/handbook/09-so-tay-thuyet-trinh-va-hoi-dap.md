---
title: "Chương 09 · Sổ tay Thuyết trình 25 phút & 20 Câu hỏi Phản biện mẫu"
order: 9
section: "Deploy & Bảo vệ"
summary: "Kịch bản nói chi tiết từng phút, kịch bản demo nhanh 60–90 giây và 20 câu hỏi phản biện mẫu cập nhật theo kiến trúc CinematicGlobe + P0/P1 mới nhất."
readTime: 8
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Đây là "phao cứu sinh" tối thượng trước giờ bảo vệ. Bạn chỉ cần nắm đúng nhịp trình bày 4 phần (hoặc kịch bản demo nhanh 60–90 giây) kết hợp bấm chuyển tab và đọc trước 20 câu hỏi phản biện dưới đây.

---

## 0. Kịch bản Demo nhanh 60–90 giây (Trình diễn trọn chuỗi FE)

Dùng khi giảng viên muốn xem nhanh toàn bộ trải nghiệm người dùng trên một mạch liền:

1. **00–15s · Trang chủ (`/`):** Ngay khung hình đầu **World Edition** đã hiện bản tin mới nhất tại **Ho Chi Minh City** bên cạnh Trái Đất điện ảnh (dữ liệu từ các địa điểm có bằng chứng trong kho tin), kèm đường dẫn mảnh nối từ pin sang ảnh bài báo và bố cục báo chí *Elsewhere in the edition* (1 bài dẫn + 2 bài phụ + 4 tin vắn không trùng bài trên globe).
2. **15–30s · Chọn địa điểm & chuyển cảnh:** Bấm vào **Tokyo** hoặc **Singapore** (một ghim có thể gom nhiều bài, xem các nút `Dispatch 1`, `Dispatch 2`…) → cột tin đổi tức thì, Trái Đất xoay mượt tới đúng vị trí và URL cập nhật `?dispatch=...`.
3. **30–50s · Đọc bài:** Bấm **`Read dispatch ↗`**. Bài có địa điểm đã xác nhận mở bằng liên kết `World Edition` về đúng ghim; tiếp theo là tiêu đề, sapo, dòng tác giả/nguồn/ngày và ảnh bìa. Mở **`Aa`** cạnh **`Search`** để thử **Dark** và **A+**. Nút **Save** nằm cạnh thông tin bài.
4. **50–70s · Newsroom & phân trang:** Mở **`Newsroom`** để xem bài dẫn cạnh một tin ảnh và bốn tin chữ từ các chuyên mục. Chọn **`Filter dispatches ↓`** để tới kho tin, bật `Saved` để tìm bài vừa lưu. Tắt `Saved`, thử chọn **Vietnam** trong **Country / Territory**, rồi tải lại để kiểm tra trạng thái bộ lọc trong URL. Số trong ngoặc ở mỗi lựa chọn là số bài sẽ ra nếu chọn nó và giữ nguyên các bộ lọc khác; lựa chọn không có bài thì tự ẩn khỏi danh sách.
5. **70–90s · Category tĩnh & Tìm kiếm:** Mở **`/category/world`** để xem bài dẫn cạnh một tin ảnh và bốn tin chữ. Chọn `All World stories` để tới kho và sang **`/category/world/2`**. Sau đó thử tìm theo từ khóa ở **`/search`**.

---

## 1. Kịch bản chi tiết 22 phút (+ 3 phút Hỏi đáp = 25 phút)

### Phần 1 (00:00 – 04:30) · Giới thiệu Astro & Vấn đề JS Bloat
- **Nói**: *"Hầu hết web tin tức hiện nay dùng SPA (React/Vue), bắt điện thoại tải hàng trăm KB JavaScript chỉ để đọc chữ tĩnh. Astro sinh ra theo triết lý Content-Driven & Zero-JS by Default."*
- **Demo**: Mở `/category/technology` → bật **`Perf HUD`** (hoặc DevTools `Network → JS`) cho thấy **không tải Three.js / React / Svelte**, chỉ có khoảng 17 KB của `<ClientRouter />`; phân trang tĩnh hoạt động không cần JS, trang hiện chữ tức thì.

### Phần 2 (04:30 – 10:30) · Kiến trúc Islands & Framework-Agnostic
- **Nói**: *"Trên cùng một trang web, Astro giữ 90% giao diện đứng yên thành HTML tĩnh, chỉ chỗ nào cần tương tác mới tạo thành một Hòn đảo độc lập — thậm chí dùng chung React, Svelte và Three.js."*
- **Demo**: Mở `/demo` bật **Demo Overlay** (hoặc truy cập `?demo=1`), rồi bật **`X-Ray Islands`** trên thanh nổi góc dưới trái:
  - Ở `/`: Chỉ vào đảo Tím (**Three.js CinematicGlobe · render on demand · verified story locations**).
  - Bấm sang `/news`: Chỉ vào đảo Xanh dương (**React 19 `client:idle`** — đặt ngay đầu trang để mobile 390px lọc tin không cần cuộn xa) và đảo Xanh lá (**Server Island `server:defer`**). Thử bấm lọc chuyên mục, chuyển trang URL và lưu bài.
  - Mở 1 bài viết `/article/astro-7-islands-architecture`: Chỉ vào đảo Cam (**Svelte 5 `client:visible`**), bấm **`Listen`** để nghe bài, rồi kéo thanh tua hoặc bấm **−15s / +15s** để nghe lại hay bỏ qua một đoạn. Người nghe chọn được giọng đọc (danh sách do máy và trình duyệt cung cấp) và tốc độ từ 0.75× đến 2×; lựa chọn được nhớ cho lần sau. Cuối bài có khối **Share** (Facebook, X, Threads, LinkedIn) chỉ dùng link thường, không nạp script của mạng xã hội; nút **More apps** mở bảng chia sẻ của thiết bị. Nút **Aa** trên header đổi theme và cỡ chữ trên các trang báo, gồm cả mục lục, bảng và đoạn mã trong bài.
  - Lưu ý nhấn mạnh: *"Ở chế độ bạn đọc bình thường (`/news`), mọi thuật ngữ Dev/Astro đều được ẩn sạch sang `/demo` để người dùng cuối thấy đúng một tờ báo hoàn chỉnh."*

### Phần 3 (10:30 – 16:30) · Cú pháp `.astro`, SSG vs SSR, Crawler & Deploy Netlify
- **Nói**: Giải thích cấu trúc 2 tầng của file `.astro` (`---` Frontmatter chạy build/server, Template HTML + Scoped CSS bên dưới), `src/content.config.ts` (Content Layer + Zod) và cách tách **desk biên tập** khỏi **địa điểm bài báo** (`article-metadata.json` + `getVerifiedStoryLocation`).
- **Demo**:
  1. Ở `/news`, khối **Tech Wire** hiện tin công nghệ từ kho ngay trong HTML. Server Island thay bằng tin Hacker News kèm giờ UTC nếu lấy được dữ liệu.
  2. Mở tab **GitHub Actions → `Crawl News Data`** cho thấy pipeline cào RSS/API tự động mỗi 6 tiếng và bộ test Vitest bảo vệ dữ liệu.
  3. Giải thích cách deploy lên **Netlify** (`@astrojs/netlify`) và phương án bàn giao cho khách non-tech bằng **Decap CMS / Keystatic + Build Hook**.

### Phần 4 (16:30 – 22:00) · Quả địa cầu 3D, Tìm kiếm Pagefind & So sánh Công nghệ
- **Nói**: Mở `/architecture` chỉ bảng so sánh **Astro 7 vs Next.js vs React SPA**.
- **Demo**:
  1. Quay lại `/`: xoay quả địa cầu **Cinematic Earth**, chọn các điểm tin có bằng chứng (ví dụ Tokyo / Ho Chi Minh City), rồi bấm chuyển qua bài viết và quay lại để chứng minh `<ClientRouter />` dọn sạch GPU (`dispose()` + `forceContextLoss()`).
  2. Mở `/search`: gõ `"Astro"` chứng minh tìm kiếm toàn văn không cần backend nhờ **Pagefind** (quét cả bài báo lẫn 10 chương cẩm nang `/docs`!).

---

## 2. 20 Câu hỏi Phản biện thường gặp & Cách trả lời ghi điểm

1. **Sao web tin tức lại làm quả địa cầu 3D ở trang chủ?**  
   → *"Dạ mô hình này lấy cảm hứng từ báo chí tương tác như NYTimes Interactive: trang `/` đóng vai trò Trang bìa ấn phẩm cho phép khám phá các địa điểm thực phía sau bản tin (có bằng chứng rõ ràng), kèm nút `Enter the newsroom`, còn toàn bộ tòa soạn đọc tin bên trong giữ giao diện báo chí nghiêm túc và nhẹ."*
2. **Tại sao không dùng luôn Next.js cho xong mà phải dùng Astro?**  
   → *"Next.js rất mạnh cho Web App nhiều trạng thái phức tạp, nhưng với web đọc báo thì mặc định vẫn gửi React runtime xuống trang bài viết. Astro cho phép giữ lõi bài báo và trang chuyên mục phân trang tĩnh không phụ thuộc JS framework, lại ghép chung được cả Three.js, React 19 và Svelte 5."*
3. **Cảnh 3D nặng như vậy có làm trang đọc bài bị chậm theo không?**  
   → *"Không ạ. Astro tách bundle theo từng route và trang chủ còn dynamic-import `CinematicGlobe.ts`. Khi vào `/category/...` hay `/article/...`, trình duyệt không tải byte Three.js nào (có thể kiểm chứng ngay bằng DevTools Network)."*
4. **Dữ liệu tin tức lấy từ đâu? Có bị gán sai địa điểm theo tên tòa soạn không?**  
   → *"Crawler lấy tin định kỳ mỗi 6 giờ từ các RSS/API uy tín và kiểm định bằng Zod. Nhóm tách rõ **chuyên mục (desk)** và **địa điểm sự kiện (`StoryLocation`)**: không gán tất cả tin từ VnExpress International vào Việt Nam, và chỉ tạo pin trên quả cầu khi có tọa độ hợp lệ cùng trích dẫn bằng chứng (`getVerifiedStoryLocation`)."*
5. **Nếu một nguồn tin khu vực tạm thời lỗi khi GitHub Actions chạy thì sao?**  
   → *"Hàm `mergeAndBalanceArticles` (có unit test Vitest kiểm chứng) sẽ giữ lại các bài hợp lệ từ nguồn đó ở lần cào trước trước khi cân bằng hạn ngạch 5 chuyên mục."*
6. **Không có Backend thì làm sao có mục "Tech Wire" cập nhật theo thời gian thực?**  
   → *"Nhờ **Server Island (`server:defer`)** của Astro kết hợp adapter `@astrojs/netlify`. Khung trang tĩnh xuất hiện ngay từ CDN, còn riêng khối Tech Wire được Netlify Function render nóng từ Hacker News tại thời điểm request (và tự gắn nhãn `From the archive` khi dùng kho lưu cục bộ)."*
7. **Nếu API HackerNews trong Server Island bị sập lúc đang demo thì web có lỗi 500 không?**  
   → *"Không ạ. Trong `LiveBreakingWidget.astro` có đặt timeout 2.2 giây và `try/catch`: nếu API ngoài lỗi, nó tự rơi về dữ liệu cục bộ trong `articles.json` để giao diện vẫn hiển thị bình thường."*
8. **Không có Database thì chức năng Tìm kiếm `/search` hoạt động kiểu gì?**  
   → *"Dùng **Pagefind**. Lúc build, Pagefind quét HTML tĩnh sinh ra bộ chỉ mục chia nhỏ đặt trong `/pagefind/`. Khi người dùng gõ từ khóa, trình duyệt tự tải mảnh chỉ mục khớp từ đó mà không cần backend."*
9. **Chức năng "Lưu bài đọc sau" và "Tùy chọn đọc (Dark/Sepia/cỡ chữ)" lưu ở đâu khi không có Backend?**  
   → *"Lưu ngay tại `localStorage` (`astrapress_bookmarks` và `astrapress_reading_preferences_v1`), được bọc `try/catch` chống lỗi khi trình duyệt chặn storage và đồng bộ giữa React (`/news`) với Svelte (`/article/...`) qua sự kiện `astrapress:bookmarks-changed`."*
10. **Tại sao cùng một dự án lại vừa dùng React vừa dùng Svelte? Có bị xung đột không?**  
    → *"Không xung đột vì mỗi đảo được Astro đóng gói cô lập. Nhóm dùng cả React 19 (`client:idle`), Svelte 5 (`client:visible`) và Three.js thuần để chứng minh tính **UI-framework agnostic** của Astro."*
11. **Phân biệt `client:load`, `client:idle` và `client:visible`?**  
    → *"`client:load` chạy ngay lúc mở trang; `client:idle` đợi trình duyệt rảnh sau khi vẽ xong trang chính mới nạp JS (dùng cho bộ lọc & phân trang React ở `/news`); `client:visible` chỉ nạp JS khi thành phần vào vùng nhìn thấy (dùng cho thanh đọc bài Svelte)."*
12. **Trang này dùng SSG hay SSR?**  
    → *"Cấu hình là `output: 'static'` (SSG mặc định) kèm `@astrojs/netlify` adapter. Toàn bộ bài viết và các trang phân trang chuyên mục (`/category/[slug]/[...page]`) được sinh tĩnh lúc build, riêng `LiveBreakingWidget` chạy on-demand SSR qua `server:defer`."*
13. **Khi chuyển trang mượt bằng `<ClientRouter />`, cảnh 3D có bị rò rỉ bộ nhớ GPU không?**  
    → *"Không ạ. `cinematicGlobeBootstrap.ts` khởi tạo ở `astro:page-load`, render theo nhu cầu (đứng yên là dừng RAF), và ở `astro:before-swap` / `pagehide` sẽ hủy listeners, giải phóng geometry/material/texture và gọi `renderer.dispose()` kèm `renderer.forceContextLoss()`."*
14. **Lỡ người đọc bấm nút "Listen" trên trang bài viết rồi chuyển trang khác thì tiếng có còn nói tiếp không?**  
    → *"Không ạ, cả phần dọn dẹp của Svelte `$effect` lẫn sự kiện `astro:before-swap` đều gọi `window.speechSynthesis.cancel()` để ngắt giọng đọc ngay lập tức."*
15. **Trong `scripts/crawl.mjs` làm sao tránh tin cào về chứa mã độc XSS?**  
    → *"Mọi HTML thô từ nguồn ngoài đều đi qua hàm `sanitizeHtml` tước sạch thẻ `<script>`, thuộc tính `on*=` và đường dẫn `javascript:`; khung `<iframe>` chỉ được giữ nếu là video YouTube hoặc Vimeo và được dựng lại từ mã video, sau đó mới qua bước kiểm định kiểu Zod (có unit test Vitest kiểm chứng)."*
16. **Astro 7 trong đồ án có điểm gì mới đáng chú ý?**  
    → *"Content Layer API thống nhất ở `src/content.config.ts` (dùng `astro/zod`), Built-in Fonts API tự tải font về self-host chống giật layout (CLS), phân trang tĩnh `paginate()`, và Server Islands ổn định."*
17. **Đồ án có dùng công cụ kiểm thử tự động nào không?**  
    → *"Có ạ: **Vitest** kiểm thử logic crawler, metadata địa điểm, reading preferences, URL pagination, globe adapter, front page và làm sạch nội dung trang đọc (`pnpm test` — 84 tests), `astro check` kiểm tra kiểu dữ liệu toàn bộ `.astro`/`.tsx`/`.svelte`, và **GitHub Actions CI** tự chạy kèm build kiểm chứng."*
18. **Tại sao deploy lên Netlify mà không dùng GitHub Pages?**  
    → *"GitHub Pages chỉ phục vụ file tĩnh thuần nên không chạy được **Server Island (`server:defer`)**. Netlify vừa phát static siêu nhanh qua CDN, vừa cấp sẵn Netlify Functions cho phần Server Island mà vẫn miễn phí."*
19. **Nếu ảnh gốc từ báo ngoài bị lỗi hoặc hết hạn link thì sao?**  
    → *"Tất cả ảnh thẻ tin và ảnh bài viết dùng chung `imageFallback.ts`: tự chuyển sang ảnh dự phòng cục bộ một lần (`fallback-news.svg`), và nếu ảnh dự phòng cũng lỗi thì dừng retry hoàn toàn (không lặp request) đồng thời giữ nguyên khung thẻ kèm tiêu đề thay thế."*
20. **Nếu thầy muốn xem cấu trúc file `.astro` hoặc test ngay một tính năng trên web thì nên mở đâu?**  
    → *"Thầy có thể mở trang `/architecture` để xem sơ đồ kiến trúc, `/demo` để bật X-Ray Islands, hoặc mục **Tài liệu (`/docs`)** ngay trên web — toàn bộ cẩm nang 10 chương đều được tích hợp và tìm kiếm được qua Pagefind ạ."*
