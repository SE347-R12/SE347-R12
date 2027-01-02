---
title: "Chương 02 · Kiến trúc Islands: Đại dương tĩnh và những Hòn đảo động"
order: 2
section: "Kiến trúc Astro"
summary: "Giải thích dễ hiểu nhất về Islands Architecture, các chế độ client:load / client:idle / client:visible / server:defer, lý do Astro dùng chung được React + Svelte + Three.js, và cách bật X-Ray Islands."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Nếu cả cuốn sách chỉ nhớ một hình ảnh về Astro, hãy nhớ hình ảnh: **Một đại dương HTML tĩnh lặng với vài hòn đảo JavaScript nhỏ nhô lên.**

Đó chính là **Islands Architecture (Kiến trúc Ốc đảo)** — khái niệm cốt lõi của **Phần 2 Seminar**.

---

## 1. Phép ẩn dụ Đại dương Tĩnh & Hòn đảo Động

- **Đại dương (Tĩnh 100%)**: Thanh menu đầu trang, tiêu đề bài báo, toàn bộ chữ viết, ảnh minh họa, chân trang (Footer). Chúng chỉ cần hiển thị đẹp, không cần chạy JavaScript.
- **Hòn đảo (Động — có JS)**: Chỉ những ô thực sự cần bấm, lọc, xoay hoặc kéo mới chạy JavaScript riêng, không làm phiền đại dương xung quanh.

```text
+-------------------------------------------------------------------+
|  [ĐẠI DƯƠNG TĨNH] Header + Menu (0 KB JS)                         |
+-------------------------------------------------------------------+
|                                                                   |
|  [ĐẢO SERVER] LiveBreakingWidget (server:defer -> chạy trên SSR)  |
|                                                                   |
|  [ĐẠI DƯƠNG TĨNH] Tin tiêu điểm (0 KB JS)                         |
|                                                                   |
|  [ĐẢO REACT 19] NewsExplorer (client:idle -> lọc & lưu bài)       |
|                                                                   |
|  [ĐẠI DƯƠNG TĨNH] Chân trang Footer (0 KB JS)                     |
+-------------------------------------------------------------------+
```

---

## 2. Astro biết KHI NÀO cần "bơm sự sống" vào Hòn đảo

Trong React hay Next.js, mọi thứ tải và chạy dồn dập ngay lúc mở trang. Trong Astro, bạn ra lệnh chính xác cho từng hòn đảo thông qua **Client Directives**:

| Chỉ thị (Directive) | Nghĩa đời thường | Dùng ở đâu trong AstraPress? |
|---|---|---|
| *(Không ghi gì)* | Đứng yên mãi mãi (0 KB JS) | `NewsCard.astro`, trang chuyên mục, nội dung bài báo |
| **`client:load`** | Nạp & chạy ngay lập tức khi vừa mở trang | Dùng cho thành phần khẩn cấp đầu trang (ít dùng để tránh nặng) |
| **`client:idle`** | Chờ trình duyệt tải xong trang chính rồi rảnh tay mới nạp JS | `NewsExplorer.tsx` (React 19) trên `/news` |
| **`client:visible`** | Ngủ yên 100%, chỉ tải JS khi người đọc **cuộn mắt tới đúng ô đó** | `ReadingToolbar.svelte` (Svelte 5) trên trang đọc bài |
| **`server:defer`** | Không chạy trên trình duyệt mà gửi sang Server chạy riêng và trả mảnh HTML về sau | `LiveBreakingWidget.astro` (Server Island) trên `/news` |

---

## 3. UI-Framework Agnostic: Vì sao cùng một trang dùng được cả React, Svelte và Three.js?

Trong tài liệu phân công ghi chữ **"agnostic với các framework khác nhau"** — nghe hàn lâm nhưng thực ra rất đơn giản: **Astro không bắt bạn trung thành với riêng một phe nào.**

Vì mỗi hòn đảo bị cô lập hoàn toàn trong một hộp riêng, bạn hoàn toàn có thể đặt:
- **Hòn đảo Tím (WebGL 3D)**: `Three.js` và shader GLSL chạy ở Trang bìa `/`. Quả địa cầu được nạp bằng thẻ `<script>` trong file `.astro`, không dùng chỉ thị `client:*`.
- **Hòn đảo Xanh dương (React 19)**: Bộ lọc & Danh sách bài đã lưu (`NewsExplorer.tsx`) ở `/news`.
- **Hiển thị và thao tác bài đọc**: Nút **Aa** cạnh **Search** dùng Astro và JavaScript nhẹ để chỉnh cỡ chữ và chọn **Light / Sepia / Dark / System** trên các trang báo. Tùy chọn lưu trong `localStorage`. Island Svelte ở `/article/…` xử lý nghe bài, lưu bài, sao chép liên kết và cập nhật tiến độ đọc.

**Lợi ích thực tế**: Nếu một công ty có team cũ viết React, team mới thích Svelte, hoặc cần gắn đồ họa 3D thuần cho nhẹ — Astro đóng vai trò "sân bay trung chuyển" ghép tất cả lên cùng một website mà không bị đụng độ nhau.

---

## 4. Tuyệt chiêu Demo lúc Thuyết trình: `/demo` & Nút "X-Ray Islands"

Để giao diện bạn đọc luôn sạch sẽ và giống một tờ báo thật nhất, mọi nút kỹ thuật đều được tách riêng sang khu vực **`/demo`** (hoặc bấm link nhỏ `Dev & Demo Studio →` ở góc phải chân trang).

Khi bật **Demo Overlay** từ `/demo` (hoặc truy cập trực tiếp với `?demo=1`, ví dụ `/news/?demo=1`), một thanh nổi nhỏ xuất hiện ở góc dưới bên trái giúp bạn bật nhanh:

1. **Nút `X-Ray Islands`**: Toàn bộ trang web lập tức hiện ra **viền nét đứt phân màu** kèm nhãn chú thích ở góc mỗi khối:
   - **Viền xám**: Vùng HTML tĩnh 0 KB JS (`Static Astro`).
   - **Viền tím**: Hòn đảo 3D WebGL (`Three.js + GLSL`).
   - **Viền xanh dương**: Hòn đảo React 19 (`client:idle`).
   - **Viền cam**: Hòn đảo Svelte 5 (`client:visible`).
   - **Viền xanh lá**: Hòn đảo Server (`server:defer`).
2. **Nút `Perf HUD`**: Bật bảng đo trực tiếp số file JS và tổng KB JS mà trang hiện tại vừa tải!

Chỉ cần mở `/demo`, bấm qua `/?demo=1`, `/news/?demo=1` và `/article/astro-7-islands-architecture/?demo=1`, người xem sẽ hiểu kiến trúc Astro trong vòng chưa tới 1 phút mà người đọc bình thường không bị rối mắt.
