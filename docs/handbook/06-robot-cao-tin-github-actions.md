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
   - **VnExpress và các feed quốc tế**: Khi trích được nội dung đầy đủ, trang đọc hiển thị bài trong AstraPress. Feed chỉ gửi đoạn giới thiệu, chẳng hạn The Verge, được gắn nhãn **Preview** và có một liên kết đến bản gốc.
   - **Viet Nam News · Society**: Feed tiếng Anh cho desk Vietnam. Robot dùng nội dung RSS và liên kết nguồn, không yêu cầu trích thêm toàn văn từ trang gốc.
   - **Ars Technica, BBC News RSS & DEV Community API**: Tin quốc tế & công nghệ kèm nội dung đầy đủ.
   - *(Tùy chọn mở rộng)* Nếu nhóm gắn thêm khóa API miễn phí của **The Guardian** hoặc **New York Times** vào GitHub Secrets, robot tự động lấy thêm tin từ hai tờ báo này.
2. **Dọn sạch mã độc (Sanitize HTML)**: Tự động tước bỏ các thẻ nguy hiểm (`<script>`, `<iframe>`, thuộc tính click lén) trước khi lưu.
3. **Kiểm tra chất lượng bằng Zod**: Bài nào thiếu tiêu đề, sai định dạng ngày hoặc link hỏng đều bị loại bỏ ngay.
4. **Tách bạch Desk biên tập & Địa điểm sự kiện (`scripts/editorial-metadata.mjs`)**:
   - Không gán mặc định toàn bộ tin từ nguồn `VnExpress International` vào chuyên mục `vietnam` chỉ vì tên tòa soạn. Các feed tiếng Anh của VnExpress được phân loại mặc định theo tính chất nội dung (`News` & `Business` → `world`, `Travel` & `Life` → `culture`) rồi mới dùng `src/data/article-metadata.json` để ghim các bài thực sự viết về Việt Nam vào desk `vietnam` sau khi rà nội dung.
   - Tọa độ địa lý (`StoryLocation`) chỉ xuất hiện khi có bằng chứng trích dẫn trực tiếp và `sourceUrl` hợp lệ (`getVerifiedStoryLocation`), không suy diễn tọa độ từ chuyên mục hay quốc gia của tòa soạn. Bộ lọc **Country / Territory** ở Newsroom dùng mã quốc gia của địa điểm này. Những bài chưa có địa điểm vẫn xuất hiện trong kho tin mặc định.
5. **Cơ chế thông minh "Bảo toàn dữ liệu cũ"**: Nếu một nguồn tạm thời lỗi kết nối khi GitHub Actions chạy, `mergeAndBalanceArticles` giữ lại bài hợp lệ từ lần cào trước trước khi cân bằng hạn ngạch giữa 5 chuyên mục. Bài có địa điểm đã xác nhận trong bảy ngày gần nhất vẫn được xét giữ ngay cả khi đã rời feed, trong giới hạn dung lượng kho.
6. **Tự động lưu & đóng gói**: Ghi đè ra `src/data/articles.json` + `src/data/crawl-meta.json` và tự động tạo một `commit` đẩy lên nhánh `main`.

---

## 2. Hai quy trình tự động nằm trong `.github/workflows/`

| File Workflow | Tên trên GitHub | Khi nào chạy? | Việc nó làm |
|---|---|---|---|
| `crawl-news.yml` | **Crawl News Data** | Cứ 6 tiếng/lần **HOẶC** khi bạn bấm nút *Run workflow* | Chạy `pnpm run crawl`, nếu có tin mới thì tự commit lên `main` và gọi Build Hook Netlify (nếu có). |
| `ci.yml` | **CI Check & Astro Build** | Mỗi lần có người `push` code mới lên nhánh `main` | Chạy `pnpm test` (Vitest) → `pnpm run check` (kiểm tra lỗi TypeScript/Astro) → `pnpm run build` (test đóng gói). |

---

## 3. Tìm kiếm toàn văn không cần Backend nhờ Pagefind (`/search`)

Bình thường để gõ chữ `"Astro"` hay `"AI"` mà tìm ra bài viết nằm ở trang nào, bạn phải thuê database hoặc máy chủ tìm kiếm (Elasticsearch, Algolia).

**Pagefind** giải quyết hoàn toàn khác:
1. Ngay sau khi Astro in xong hơn 60 trang HTML vào thư mục `dist/`, lệnh `pagefind --site dist` đi quét toàn bộ nội dung có gắn nhãn `data-pagefind-body` (cả 52 bài báo lẫn 10 chương tài liệu `docs/` này!).
2. Pagefind nén toàn bộ từ khóa thành các gói nhỏ tĩnh đặt trong `dist/pagefind/`.
3. Khi người dùng vào `/search` và gõ từ khóa, trình duyệt tự tải đúng gói nhỏ chứa chữ cái đó để trả kết quả trong vài mili-giây — **chi phí server = 0 đồng**.


## Kho tin địa lý 14 ngày (15/12/2026)

Globe không còn phụ thuộc vài slug gắn tọa độ thủ công. `scripts/globe-archive.mjs`
đối chiếu tên địa danh trong tiêu đề/sapo với `src/data/globe-places.json`. Chỉ một
thành phố rõ ràng mới sinh pin thành phố; một quốc gia trong tiêu đề sinh pin
**phạm vi quốc gia**, đặt ở vị trí đại diện và có nhãn giải thích. Không suy ra
địa điểm từ nhà xuất bản, chuyên mục hay tự đổi quốc gia thành thủ đô. Tên nhiều
địa điểm mâu thuẫn được bỏ qua; metadata biên tập luôn được ưu tiên, kể cả
`location: null` để loại một bài. Đây là đối chiếu từ điển có giới hạn, không phải
mô hình hiểu ngữ cảnh hoàn hảo; có thể bổ sung từ điển/metadata khi review tin.

Mỗi lần `pnpm crawl`, trước khi giới hạn kho tin mới 180 bài, crawler giữ một kho
riêng `src/data/globe-archive.json`: tối đa 14 ngày, 4 bài mỗi tọa độ và tổng tối đa
180 bài, phân bổ luân phiên để giữ đa dạng địa lý. Kho lưu cả nội dung để Astro
vẫn tạo được trang đọc sau khi bài biến mất khỏi RSS. Collection `globeArchive`
được hợp nhất với `articles`, loại slug trùng và ưu tiên bản mới. Bài quá hạn không
được dùng cho globe; không kéo dài ngày xuất bản để giả làm tin mới.

Workflow commit cả kho globe. Có thể làm mới riêng bằng `pnpm globe:refresh`;
script nhận thêm đường dẫn JSON làm tham số để nhập dữ liệu đã có. Cần xuất bản
cả code và kho dữ liệu mới: sửa local chưa làm thay đổi site Netlify đang chạy.


Kiểm chứng local ngày 15/12/2026: nhập feed mới nhất từ `main` (bài mới nhất
14/12) cùng snapshot cũ còn trong cửa sổ 14 ngày. Bản thử hiển thị 49 địa điểm,
95 bài; bộ lọc 48 giờ có 25 địa điểm. Đây là số đo của snapshot thử, không phải
quota pin cố định. 47 test tự động qua, `pnpm check` không có lỗi/cảnh báo;
build Netlify và Pagefind qua. Edge headless xác nhận lọc thời gian, tải lại URL,
trang đọc cho mọi tin gắn pin, category active và không tràn ngang ở 1440/390/320px.
Số pin thay đổi theo tin có bằng chứng địa lý và ngày xuất bản; không thêm pin giả
để đạt một con số. Chưa chạy benchmark GPU/điện thoại thật. Vite còn cảnh báo
chunk vượt 500 kB như trước. Việc kiểm tra này là bản build local, chưa xác nhận
site production đã nhận thay đổi.
