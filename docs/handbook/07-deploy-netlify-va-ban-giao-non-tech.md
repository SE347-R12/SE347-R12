---
title: "Chương 07 · Deploy lên Netlify là gì & Bàn giao cho người không rành kỹ thuật"
order: 7
section: "Deploy & Bảo vệ"
summary: "Triển khai bằng Netlify hoặc container Node.js, kết nối Git CD và phương án bàn giao Headless CMS."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Trong tin nhắn đầu tiên gửi nhóm, Bình có dặn một câu rất chí lý:
> *"Lúc làm cái Astro nhớ nói về cách và nơi phù hợp để deploy nha. Web mà, nói mỗi công nghệ thì chưa đủ."*

Chương này giúp bạn làm chủ toàn bộ phần **Deploy** và câu hỏi **"Làm sao bàn giao web Astro cho khách hàng không biết code?"**.

---

## 1. Deploy lên Netlify hoạt động ra sao?

Nếu máy tính cá nhân của bạn là **bàn viết nháp**, thì **Deploy lên Netlify** là hành động đưa trang web lên **hệ thống phát hành toàn cầu**:

1. **Static CDN (Edge Network)**: Toàn bộ file HTML, CSS, ảnh SVG, font chữ và chỉ mục Pagefind sau bước `astro build` được đẩy ra hàng loạt trạm phát gần người dùng nhất → tải cực nhanh.
2. **Netlify Functions (On-Demand Server)**: Riêng những phần cần chạy động lúc có người truy cập — như Server Island `LiveBreakingWidget.astro` (`server:defer`) — được adapter `@astrojs/netlify` tự đóng gói thành hàm serverless chạy ngay khi có request mà bạn **không cần thuê server chạy 24/7**.

---

## 2. Tại sao chọn Netlify thay vì GitHub Pages hay Vercel?

| Nền tảng | Phù hợp khi nào? | Điểm mạnh / Hạn chế với dự án Astro của nhóm |
|---|---|---|
| **Netlify** *(Đang dùng)* | Web tĩnh + có vài Server Island / SSR vừa phải | Hỗ trợ cực chuẩn `@astrojs/netlify`, gói Free rộng rãi, có sẵn Build Hook & Form, xem deploy log trực quan. |
| **GitHub Pages** | Web tĩnh 100% hoàn toàn | Miễn phí tuyệt đối **NHƯNG KHÔNG chạy được Server Island (`server:defer`)** hay SSR. |
| **Vercel** | Hệ sinh thái Next.js / Astro Hybrid | Rất nhanh, cũng hỗ trợ tốt Astro SSR qua `@astrojs/vercel`. |
| **Cloudflare Pages / Workers** | Web tối ưu chi phí băng thông cao | Rất mạnh về Edge, nhưng cần cẩn thận tương thích thư viện Node khi viết crawler/SSR. |

---

## 3. Làm sao nối Netlify tự build lại mỗi khi GitHub có code/tin mới? (Chỉ 1 lần, 15 giây)

Hiện tại website đã sống tại `https://astrapress-se347.netlify.app`. Để mỗi lần Robot `Crawl News Data` đẩy tin mới lên GitHub thì Netlify tự động build lại bản mới:

1. Mở trang cấu hình của project: `https://app.netlify.com/projects/astrapress-se347/configuration/deploys`
2. Nhấn **Link repository → GitHub → chọn `SE347-R12/SE347-R12`** (nhánh `main`, Build command `pnpm run build`, Publish directory `dist`).
3. *(Tùy chọn)* Tạo thêm **Build Hook** và dán link đó vào GitHub Repo Settings → Secrets → `NETLIFY_BUILD_HOOK`.

---

## 4. Bàn giao cho khách hàng không biết kỹ thuật (Non-Tech Handoff)

Nếu khách hàng là tòa soạn hoặc chủ doanh nghiệp không biết Git hay VS Code, ta tuyệt đối **không bắt họ sửa file `.mdx` bằng tay**. Có 3 hướng bàn giao chuẩn thực tế:

1. **Git-based CMS (Khuyên dùng cho web nhỏ — Decap CMS / Pages CMS / Keystatic)**:
   - Khách hàng vào một trang `/admin` đăng nhập bằng tài khoản thường.
   - Giao diện giống Word/Google Docs: gõ tiêu đề, kéo thả ảnh, bấm **Publish**.
   - CMS tự tạo commit vào thư mục `src/data/editorial/` → Netlify tự build web mới sau ~30 giây.
2. **Headless CMS (Sanity / Strapi / Contentful)**:
   - Dùng cho tòa soạn nhiều phóng viên; kết nối thẳng vào **Astro Content Layer Loader** kèm **Netlify Build Hook** để xuất bản tự động.
3. **Tự động hóa 100% qua nguồn có sẵn (như Robot `crawl.mjs` hiện tại)**:
   - Khách hàng chỉ cần đăng bài trên hệ thống sẵn có hoặc RSS, GitHub Actions định kỳ kéo về trình diễn mà không tốn thêm bất kỳ thao tác nào.

## 5. Chạy bằng Node.js và Docker

`astro.config.mjs` chọn adapter lúc build: mặc định là Netlify; `DEPLOY_TARGET=node` chọn `@astrojs/node` chế độ standalone. Cả hai giữ `output: 'static'`: trang được tạo trước, còn Live Wire chạy trên server khi được yêu cầu. Với Node, server là tiến trình trong container, không phải Netlify Function.

```bash
docker build -t astrapress .
docker run --rm -p 4321:4321 astrapress
```

Mở `http://localhost:4321`, kiểm tra `/news` và `/search`. Container lắng nghe cổng 4321; có thể đổi cổng phía máy bằng `-p 8080:4321`. Dockerfile dùng Node 24 và tự chọn adapter Node lúc build.

Dockerfile tắt kiểm tra tuổi tối thiểu của package khi cài dependency (`minimum-release-age=0`), nhưng vẫn yêu cầu lockfile khớp và giữ kiểm tra integrity. Điều này cho phép cài package mới phát hành nhưng giảm thời gian phát hiện rủi ro supply chain.

Không cần Docker nếu đã có Node và pnpm:

```bash
pnpm install
DEPLOY_TARGET=node pnpm build
HOST=0.0.0.0 PORT=4321 node ./dist/server/entry.mjs
```

Build Node tạo trang tĩnh và chỉ mục Pagefind trong `dist/client`, server trong `dist/server`. Build Netlify mặc định dùng `dist` cho trang và chỉ mục. Cần build lại khi đổi adapter, không đổi adapter cho một bản build đã tạo. Khi deploy lên domain khác, cập nhật `site` trong `astro.config.mjs` để URL chuẩn và sitemap chính xác.
