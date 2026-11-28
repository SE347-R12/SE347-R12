---
title: "Chương 09 · Sổ tay Thuyết trình 25 phút & 20 Câu hỏi Phản biện mẫu"
order: 9
section: "Deploy & Bảo vệ"
summary: "Kịch bản nói chi tiết từng phút khớp 4 phần Google Sheet kèm 20 câu hỏi thầy Đức hay hỏi (kèm câu trả lời chuẩn, ngắn gọn, tự tin)."
readTime: 8
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Đây là "phao cứu sinh" tối thượng trước giờ bảo vệ. Bạn chỉ cần nắm đúng nhịp trình bày 4 phần kết hợp bấm chuyển tab demo và đọc trước 20 câu hỏi phản biện dưới đây.

---

## 1. Kịch bản 22 phút (+ 3 phút Hỏi đáp = 25 phút)

### Phần 1 (00:00 – 04:30) · Giới thiệu Astro & Vấn đề JS Bloat
- **Nói**: *"Hầu hết web tin tức hiện nay dùng SPA (React/Vue), bắt điện thoại tải hàng trăm KB JavaScript chỉ để đọc chữ tĩnh. Astro sinh ra theo triết lý Content-Driven & Zero-JS by Default."*
- **Demo**: Mở `/category/technology` → bật **`Perf HUD`** (hoặc DevTools `Network → JS`) cho thấy **0 KB Three.js / React / Svelte**, trang hiện chữ tức thì.

### Phần 2 (04:30 – 10:30) · Kiến trúc Islands & Framework-Agnostic
- **Nói**: *"Trên cùng một trang web, Astro giữ 90% giao diện đứng yên thành HTML tĩnh, chỉ chỗ nào cần tương tác mới tạo thành một Hòn đảo độc lập — thậm chí dùng chung React, Svelte và Three.js."*
- **Demo**: Mở `/demo` bật **Demo Overlay** (hoặc truy cập `?demo=1`), rồi bật **`X-Ray Islands`** trên thanh nổi góc dưới trái:
  - Ở `/`: Chỉ vào đảo Tím (**Three.js + GLSL Light Archipelago & Astrolabe**).
  - Bấm sang `/news`: Chỉ vào đảo Xanh lá (**Server Island `server:defer`**) và đảo Xanh dương (**React 19 `client:idle`**). Thử bấm lọc chuyên mục + lưu bài.
  - Mở 1 bài viết `/article/astro-7-islands-architecture`: Chỉ vào đảo Cam (**Svelte 5 `client:visible`**), thử bấm nền **Giấy**, tăng cỡ chữ `A+`, và bấm **`Nghe báo`**.
  - Lưu ý nhấn mạnh với thầy: *"Ở chế độ bạn đọc bình thường (`/news`), mọi thuật ngữ Dev/Astro đều được ẩn sạch sang `/demo` để người dùng cuối thấy đúng một tờ báo hoàn chỉnh."*

### Phần 3 (10:30 – 16:30) · Cú pháp `.astro`, SSG vs SSR, Crawler & Deploy Netlify
- **Nói**: Giải thích cấu trúc 2 tầng của file `.astro` (`---` Frontmatter chạy build/server, Template HTML + Scoped CSS bên dưới) và `src/content.config.ts` (Content Layer + Zod). Trả lời luôn câu hỏi *"Astro là tĩnh hay động?"*.
- **Demo**:
  1. Ở `/news`, cuộn xuống Footer chỉ giờ **Static Build lúc...** (đứng im), kéo lên đầu trang bấm **F5** chỉ đồng hồ **Live Wire Render lúc...** (nhảy giây từng lần F5!).
  2. Mở tab **GitHub Actions → `Crawl News Data`** cho thấy pipeline cào RSS/API tự động mỗi 6 tiếng, hoặc bấm `Run workflow` tại chỗ.
  3. Giải thích cách deploy lên **Netlify** (`@astrojs/netlify`) và phương án bàn giao cho khách non-tech bằng **Decap CMS / Keystatic + Build Hook**.

### Phần 4 (16:30 – 22:00) · 3D Scrollytelling, Tìm kiếm Pagefind & So sánh Công nghệ
- **Nói**: Mở `/architecture` chỉ bảng so sánh **Astro 7 vs Next.js vs React SPA**.
- **Demo**:
  1. Quay lại `/`: cuộn mượt qua 4 chương 3D Scrollytelling (chỉ thanh 4 chấm bên phải + góc máy xoay theo cuộn), rồi bấm chuyển sang bài viết để chứng minh `<ClientRouter />` dọn sạch GPU không lag máy.
  2. Mở `/search`: gõ `"Astro"` chứng minh tìm kiếm toàn văn không cần backend nhờ **Pagefind** (tìm được cả 52 bài báo lẫn 10 chương cẩm nang `/docs`!).

---

## 2. 20 Câu hỏi Phản biện thường gặp & Cách trả lời ghi điểm

1. **Sao web tin tức lại làm cả Landing Page 3D màu mè ở trang chủ?**  
   → *"Dạ mô hình này lấy cảm hứng từ Tạp chí số tương tác như NYTimes Interactive: trang `/` đóng vai trò Trang bìa ấn phẩm thu hút trải nghiệm, có nút Skip to Newsroom, còn toàn bộ tòa soạn đọc tin bên trong giữ giao diện báo chí nghiêm túc và siêu nhẹ."*
2. **Tại sao không dùng luôn Next.js cho xong mà phải dùng Astro?**  
   → *"Next.js rất mạnh cho Web App nhiều trạng thái phức tạp, nhưng với web đọc báo thì mặc định vẫn gửi React runtime xuống trang bài viết. Astro cho phép giữ lõi bài báo 0 KB JS framework, lại ghép chung được cả Three.js, React 19 và Svelte 5."*
3. **Cảnh 3D nặng như vậy có làm trang đọc bài bị chậm theo không?**  
   → *"Không ạ. Astro tự tách bundle theo từng route. Gói Three.js + GSAP chỉ tải duy nhất tại `/`; khi vào `/category/...` hay `/article/...`, trình duyệt không hề tải byte Three.js nào (em có thể chứng minh ngay bằng nút Perf HUD / DevTools)."*
4. **Dữ liệu tin tức lấy từ đâu? Có tự động cập nhật không?**  
   → *"Nhóm dùng GitHub Actions chạy `scripts/crawl.mjs` định kỳ mỗi 6 giờ để lấy tin từ VnExpress RSS, BBC News RSS và DEV Community API (có hỗ trợ thêm khóa Guardian/NYTimes), kiểm tra định dạng bằng Zod rồi tự commit vào repo."*
5. **Nếu đang chạy trên GitHub Actions (server ở Mỹ) mà báo Việt Nam chặn IP thì sao?**  
   → *"Nhóm đã viết hàm `mergeAndBalanceArticles` (có unit test Vitest kiểm chứng): nếu nguồn tin khu vực bị lỗi/chặn tạm thời từ IP Mỹ, crawler tự động bảo toàn các bản tin tiếng Việt từ lần cào trước để chuyên mục `/category/vietnam` không bị mất trắng."*
6. **Không có Backend thì làm sao có mục "Live Wire" cập nhật theo thời gian thực?**  
   → *"Nhờ tính năng **Server Island (`server:defer`)** của Astro kết hợp adapter `@astrojs/netlify`. Khung trang tĩnh xuất hiện ngay từ CDN, còn riêng khối Live Wire được Netlify Function render nóng ngay thời điểm request."*
7. **Nếu API HackerNews trong Server Island bị sập lúc đang demo thì web có lỗi 500 không?**  
   → *"Không ạ. Trong `LiveBreakingWidget.astro` có đặt giới hạn timeout 2.2 giây và `try/catch`: nếu API ngoài lỗi, nó tự rơi về dữ liệu cục bộ trong `articles.json` để giao diện vẫn hiển thị bình thường."*
8. **Không có Database thì chức năng Tìm kiếm `/search` hoạt động kiểu gì?**  
   → *"Dùng **Pagefind**. Lúc build, Pagefind quét HTML tĩnh sinh ra bộ chỉ mục chia nhỏ đặt trong `/pagefind/`. Khi người dùng gõ từ khóa, trình duyệt tự tải mảnh chỉ mục khớp từ đó mà không cần backend."*
9. **Chức năng "Lưu bài đọc sau" lưu ở đâu khi không có Backend & Đăng nhập?**  
   → *"Lưu ngay tại `localStorage` của trình duyệt và đồng bộ trạng thái giữa hòn đảo React (`/news`) và hòn đảo Svelte (`/article/...`) thông qua sự kiện tùy biến `astrapress:bookmarks-changed`."*
10. **Tại sao cùng một dự án lại vừa dùng React vừa dùng Svelte? Có bị xung đột không?**  
    → *"Không xung đột vì mỗi đảo được Astro đóng gói cô lập. Nhóm cố tình dùng cả React 19 (`client:idle`), Svelte 5 (`client:visible`) và Three.js thuần để chứng minh tính **UI-framework agnostic** của Astro."*
11. **Phân biệt `client:load`, `client:idle` và `client:visible`?**  
    → *"`client:load` chạy ngay lúc mở trang; `client:idle` đợi trình duyệt rảnh sau khi vẽ xong trang chính mới nạp JS (dùng cho bộ lọc React); `client:visible` chỉ nạp JS khi người dùng cuộn tới nhìn thấy thành phần đó (dùng cho thanh đọc bài Svelte)."*
12. **Trang này dùng SSG hay SSR?**  
    → *"Cấu hình gốc là `output: 'static'` (SSG mặc định) kèm `@astrojs/netlify` adapter. Hơn 60 trang được tạo tĩnh lúc build, riêng `LiveBreakingWidget` opt-in chạy on-demand SSR qua `server:defer`."*
13. **Khi chuyển trang mượt bằng `<ClientRouter />`, cảnh 3D có bị rò rỉ bộ nhớ GPU không?**  
    → *"Nhóm đã xử lý chặt vòng đời: khởi tạo scene ở sự kiện `astro:page-load`, và gọi hủy toàn bộ vòng lặp animation, `ScrollTrigger.kill()`, `lenis.destroy()` và `renderer.dispose()` ở `astro:before-swap`."*
14. **Lỡ người đọc bấm nút "Nghe báo" trên trang bài viết rồi chuyển trang khác thì tiếng có còn nói tiếp không?**  
    → *"Không ạ, cả phần dọn dẹp của Svelte `$effect` lẫn sự kiện `astro:before-swap` đều gọi `window.speechSynthesis.cancel()` để ngắt giọng đọc ngay lập tức."*
15. **Trong `scripts/crawl.mjs` làm sao tránh tin cào về chứa mã độc XSS?**  
    → *"Mọi HTML thô từ nguồn ngoài đều đi qua hàm `sanitizeHtml` tước sạch thẻ `<script>`, `<iframe>`, thuộc tính `on*=` và đường dẫn `javascript:`, sau đó mới qua bước kiểm định kiểu Zod (có unit test Vitest kiểm chứng)."*
16. **Astro 7 trong đồ án có điểm gì mới đáng chú ý?**  
    → *"Trình biên dịch nhanh hơn, Content Layer API thống nhất ở `src/content.config.ts` (dùng `astro/zod`), Built-in Fonts API tự tải font về self-host chống giật layout (CLS), và Server Islands ổn định."*
17. **Đồ án có dùng công cụ kiểm thử tự động nào không?**  
    → *"Có ạ: **Vitest** kiểm thử logic crawler/sanitize/merge (`pnpm test`), `astro check` kiểm tra kiểu dữ liệu TypeScript toàn bộ file `.astro`/`.tsx`/`.svelte`, và **GitHub Actions CI** tự chạy cả hai kèm build kiểm chứng mỗi lần push code."*
18. **Tại sao deploy lên Netlify mà không dùng GitHub Pages?**  
    → *"GitHub Pages chỉ phục vụ file tĩnh thuần nên không chạy được **Server Island (`server:defer`)**. Netlify vừa phát static siêu nhanh qua CDN, vừa cấp sẵn Netlify Functions cho phần Server Island mà vẫn miễn phí."*
19. **Nếu bàn giao web này cho một biên tập viên không biết code thì họ đăng bài mới kiểu gì?**  
    → *"Chỉ cần gắn thêm Git-based CMS như **Decap CMS** hoặc **Keystatic** trỏ vào thư mục `src/data/editorial/`. Biên tập viên soạn thảo trên giao diện web như Word rồi bấm Publish, Netlify Build Hook sẽ tự build và xuất bản trang mới."*
20. **Nếu thầy muốn xem cấu trúc file `.astro` hoặc test ngay một tính năng trên web thì nên mở đâu?**  
    → *"Thầy có thể mở thẳng trang `/architecture` để xem sơ đồ 4 phần hoặc mở mục **Tài liệu (`/docs`)** ngay trên web — toàn bộ cẩm nang 10 chương giải thích từ con số 0 đều được tích hợp và tìm kiếm được qua Pagefind ạ."*
