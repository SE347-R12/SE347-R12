---
title: "Chương 06 · Robot cào tin tự động bằng GitHub Actions & Tìm kiếm Pagefind"
order: 6
section: "3D & Tự động hóa"
summary: "Cách web tự có tin mới mỗi 6 tiếng mà không cần server backend, cách bảo toàn tin Việt Nam khi server Mỹ bị chặn, và cơ chế tìm kiếm Pagefind."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Đây là phần giải thích phép màu: **Không có Backend, không có Database, vậy 48 bài báo lấy ở đâu ra và tìm kiếm kiểu gì?**

---

## 1. Robot cào tin (`scripts/crawl.mjs`) chạy như thế nào?

Mỗi **6 giờ một lần** (hoặc bất cứ lúc nào bạn bấm nút chạy tay trên GitHub), **GitHub Actions** mở một máy tính ảo miễn phí và thực hiện đúng 5 bước sau:

1. **Gọi song song nhiều nguồn tin công khai & bóc tách toàn văn (Readability)**:
   - **VnExpress, Tuổi Trẻ & Dân Trí RSS**: Không chỉ lấy vài dòng tóm tắt từ RSS, robot tự tải trang gốc và dùng bộ lọc **`@mozilla/readability`** + `linkedom` bóc tách sạch toàn bộ nội dung bài báo + ảnh minh họa để người dùng đọc full ngay trên AstraPress.
   - **Ars Technica, BBC News RSS & DEV Community API**: Tin quốc tế & công nghệ kèm nội dung đầy đủ.
   - *(Tùy chọn mở rộng)* Nếu nhóm gắn thêm khóa API miễn phí của **The Guardian** hoặc **New York Times** vào GitHub Secrets, robot tự động lấy thêm tin từ hai tờ báo này.
2. **Dọn sạch mã độc (Sanitize HTML)**: Tự động tước bỏ các thẻ nguy hiểm (`<script>`, `<iframe>`, thuộc tính click lén) trước khi lưu.
3. **Kiểm tra chất lượng bằng Zod**: Bài nào thiếu tiêu đề, sai định dạng ngày hoặc link hỏng đều bị loại bỏ ngay.
4. **Cơ chế thông minh "Bảo toàn tin Việt Nam"**: Một số trang báo Việt Nam chặn máy chủ đặt tại Mỹ (như runner của GitHub Actions). Vì vậy `mergeAndBalanceArticles` tự động giữ lại các bản tin Việt Nam từ lần cào trước nếu nguồn đó tạm thời báo lỗi 404/chặn IP — giúp chuyên mục `/category/vietnam` không bao giờ bị trống!
5. **Tự động lưu & đóng gói**: Ghi đè ra `src/data/articles.json` + `src/data/crawl-meta.json` và tự động tạo một `commit` đẩy lên nhánh `main`.

---

## 2. Hai quy trình tự động nằm trong `.github/workflows/`

| File Workflow | Tên trên GitHub | Khi nào chạy? | Việc nó làm |
|---|---|---|---|
| `crawl-news.yml` | **Crawl News Data** | Cứ 6 tiếng/lần **HOẶC** khi bạn bấm nút *Run workflow* | Chạy `pnpm run crawl`, nếu có tin mới thì tự commit lên `main` và gọi Build Hook Netlify (nếu có). |
| `ci.yml` | **CI Check & Astro Build** | Mỗi lần có người `push` code mới lên nhánh `main` | Chạy `pnpm test` (Vitest) → `pnpm run check` (kiểm tra kiểu ứng dụng và spec) → `pnpm run build` (kiểm tra đóng gói). |

---

## 3. Tìm kiếm toàn văn không cần Backend nhờ Pagefind (`/search`)

Bình thường để gõ chữ `"Astro"` hay `"AI"` mà tìm ra bài viết nằm ở trang nào, bạn phải thuê database hoặc máy chủ tìm kiếm (Elasticsearch, Algolia).

**Pagefind** giải quyết hoàn toàn khác:
1. Ngay sau khi Astro in xong hơn 60 trang HTML vào thư mục `dist/`, lệnh `pagefind --site dist` đi quét toàn bộ nội dung có gắn nhãn `data-pagefind-body` (cả 52 bài báo lẫn 10 chương tài liệu `docs/` này!).
2. Pagefind nén toàn bộ từ khóa thành các gói nhỏ tĩnh đặt trong `dist/pagefind/`.
3. Khi người dùng vào `/search` và gõ từ khóa, trình duyệt tự tải đúng gói nhỏ chứa chữ cái đó để trả kết quả trong vài mili-giây — **chi phí server = 0 đồng**.
