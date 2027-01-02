---
title: "Chương 03 · Bản đồ thư mục dự án & Giải phẫu một file .astro"
order: 3
section: "Kiến trúc Astro"
summary: "Hiểu ngay cấu trúc thư mục SE347-R12 theo mô hình phòng ban tòa soạn, cách đọc một file .astro (Frontmatter vs Template) và kho dữ liệu Content Layer."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Khi mới mở thư mục code `SE347-R12` lên, bạn có thể hơi ngợp trước hàng chục file. Thực ra nếu coi dự án như **một tòa soạn báo**, mỗi thư mục chỉ là một phòng ban riêng biệt.

---

## 1. Bản đồ thư mục như các phòng ban Tòa soạn

```text
SE347-R12/
├── .github/workflows/       <-- Phòng Tự động hóa (Robot cào báo + kiểm tra code)
├── scripts/                 <-- Bàn làm việc của Robot (script tải RSS/API & lọc sạch)
├── docs/                    <-- Thư viện tài liệu & Cẩm nang này
├── Dockerfile               <-- Build và chạy bản Node.js trong container
├── public/                  <-- Kho ảnh bìa SVG, icon tab trình duyệt, robots.txt
└── src/                     <-- Khu vực sản xuất chính của website
    ├── content.config.ts    <-- "Thủ kho" định nghĩa luật kiểm tra dữ liệu bài báo
    ├── data/
    │   ├── articles.json    <-- Kệ chứa khoảng 1.000 bản tin Robot cào về
    │   └── editorial/       <-- Tủ bài chuyên sâu tự biên tập (.mdx)
    ├── layouts/             <-- Khung sườn chung (Header + Footer + fallback ảnh dùng lại cho mọi trang)
    ├── lib/                 <-- Tiện ích dùng chung (lọc tin, tọa độ có chứng cứ, fallback ảnh, preferences)
    ├── components/          <-- Các khối ghép tái sử dụng (Thẻ tin có nút Read rõ ràng, Hòn đảo React/Svelte/3D)
    ├── pages/               <-- Từng trang web thật (tên file = đường dẫn URL!)
    └── styles/              <-- Bảng màu, font chữ tạp chí & CSS cho X-Ray Islands
```

### Quy tắc vàng cực kỳ dễ thương của Astro: File-based Routing
Trong `src/pages/`, **tên file chính là địa chỉ URL**:
- `src/pages/index.astro` → Trang chủ `/`
- `src/pages/today.astro` → `/today` (tin trong 24 giờ tính tới lúc build, mở đầu bằng tin được nhiều tòa soạn cùng đưa, rồi lấy luân phiên giữa các chuyên mục; xem `src/lib/todayStories.ts`)
- `src/pages/news/index.astro` → `/news`
- `src/pages/search.astro` → `/search`
- `src/pages/architecture.astro` → `/architecture`
- `src/pages/docs/index.astro` → `/docs`
- `src/pages/category/[slug]/[...page].astro` → `/category/world`, `/category/world/2`... Trang đầu dùng `SectionFront.astro`. Trên desktop, bài dẫn chiếm 8 cột, tin phụ chiếm 4 cột. Từ sáu bài, cột phụ ưu tiên một tin có ảnh và bốn tin chữ. Với ba đến năm bài, cột phụ chỉ có tin chữ. Với một hoặc hai bài, bài dẫn chiếm toàn chiều ngang và bài còn lại nằm trong kho. Tablet chia 7/5, điện thoại xếp một cột. Kho tin loại các bài đã xuất hiện phía trên. Các trang sau hiển thị lưới bài và phân trang tĩnh theo số.
- `src/pages/article/[slug].astro` → `[slug]` giống như ô điền khuyết, tự động sinh hàng chục trang `/article/ten-bai-bao`!

---

## 2. Giải phẫu một file `.astro` (Chỉ có 2 tầng trên – dưới)

Một file `.astro` nhìn trông như một bánh sandwich gồm **2 phần rõ rệt** ngăn cách bởi cặp dấu gạch ngang `---`:

```astro
---
// TẦNG 1: COMPONENT SCRIPT (Frontmatter)
// Chạy lúc Build hoặc trên Server — KHÔNG BAO GIỜ gửi xuống trình duyệt người dùng!
import BaseLayout from '../layouts/BaseLayout.astro';
const greeting = 'Chào mừng tới Tòa soạn';
const buildTime = new Date().toLocaleTimeString('vi-VN');
---

<!-- TẦNG 2: COMPONENT TEMPLATE (HTML hiển thị ra màn hình) -->
<BaseLayout title="Trang mẫu">
  <section class="card">
    <h1>{greeting}</h1>
    <p>Trang này được in lúc: {buildTime}</p>
  </section>
</BaseLayout>

<style>
  /* CSS viết trong đây tự động chỉ áp dụng cho riêng file này (Scoped CSS) */
  .card { padding: 1.5rem; }
</style>
```

**Hai điều kỳ diệu bạn cần nhớ để giải thích ở Phần 3 Seminar**:
1. Code nằm giữa `---` và `---` chạy **phía server/build**. Bạn có thể gọi database, đọc file bí mật, lấy API key ngay trong đó mà trình duyệt không bao giờ thấy được mã nguồn xử lý.
2. Phần `<style>` bên dưới mặc định là **Scoped CSS**: nếu file A viết `.title { color: red }`, nó hoàn toàn không làm đổi màu `.title` ở file B.

---

## 3. Thủ kho Content Layer API (`src/content.config.ts`) & Zod

Thay vì tự đọc file thủ công dễ lỗi, **Astro Content Layer** tập trung mọi nguồn nội dung vào một cửa duy nhất trong `src/content.config.ts`:

1. **`articles`** (`file('src/data/articles.json')`): Chứa các bản tin Robot cào về từ VnExpress, BBC, DEV.to.
2. **`editorial`** (`glob(...)` đọc `src/data/editorial/*.mdx`): Chứa các bài Longform phân tích chuyên sâu.
3. **`handbook`** (`glob(...)` đọc `docs/handbook/*.md`): Chính là bộ 10 chương tài liệu bạn đang đọc!

Mỗi bài khi đi qua cửa này đều bị anh bảo vệ **Zod** kiểm tra gắt gao: bài phải có tiêu đề, ngày hợp lệ, chuyên mục nằm trong 5 nhóm chuẩn (`technology`, `world`, `science`, `vietnam`, `culture`). Nếu thiếu trường bắt buộc, Astro báo lỗi ngay lúc build chứ không để trang web bị trắng hoặc gãy giao diện trước mặt người đọc.
