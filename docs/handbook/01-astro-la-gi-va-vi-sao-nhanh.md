---
title: "Chương 01 · Astro là gì và vì sao web đọc báo cần Astro?"
order: 1
section: "Nền tảng Web"
summary: "Hiểu triết lý Content-Driven & Zero-JS by Default của Astro 7, lý do các trang báo chí chọn Astro thay vì SPA nặng nề, và đối chiếu phần 1 Seminar."
readTime: 5
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Ở **Chương 00**, ta biết rằng trang web kiểu SPA truyền thống bắt điện thoại người dùng tải cả cục JavaScript khổng lồ trước khi hiện ra bài báo. **Astro** ra đời năm 2021 (hiện tại là **Astro 7**) để chấm dứt sự lãng phí đó cho những trang web ưu tiên nội dung như báo chí, blog, tạp chí và trang giới thiệu sản phẩm.

---

## 1. Triết lý cốt lõi của Astro: "Content-Driven" & "Zero-JS by Default"

Hãy tưởng tượng một bài báo trên VnExpress hay AstraPress:
- **95% màn hình** chỉ là tiêu đề, ảnh bìa, tên tác giả và 1.000 chữ nội dung. Những thứ này đứng yên để mắt người đọc dễ tập trung.
- Chỉ có **5% màn hình** là cần tương tác (ví dụ: nút đổi cỡ chữ, nút lưu bài đọc sau, hoặc thanh tìm kiếm).

Các framework SPA cũ làm ngược lại: biến cả 100% bài báo thành JavaScript nặng trịch.
**Astro làm đúng bản chất**:
1. **Content-Driven (Lấy nội dung làm trung tâm)**: Tối ưu ngay từ gốc cho chữ, ảnh, Markdown/MDX và dữ liệu bài viết.
2. **Zero-JS by Default (Mặc định 0 KB JavaScript)**: Khi build, Astro biến toàn bộ phần tĩnh thành **HTML + CSS thuần** và **tự động tước sạch JavaScript**. Chỉ chỗ nào lập trình viên chủ động gắn nhãn "đây là đảo tương tác" thì JS mới được giữ lại.

---

## 2. Chứng minh thực tế ngay trên AstraPress

Trong buổi bảo vệ, bạn có thể chứng minh triết lý này trong 10 giây ngay trên website thật:

| Trang bạn mở | Có gì bên trên? | Trình duyệt tải về gì? |
|---|---|---|
| **`/` (Trang bìa 3D)** | Quả địa cầu Three.js gắn tin theo thành phố | Khoảng 567 KB JS, gần như toàn bộ là Three.js, **chỉ tải ở trang này** |
| **`/category/technology`** | Danh sách toàn bộ bài báo Công nghệ | Khoảng 17 KB JS để chuyển trang mượt (`<ClientRouter />`). **Không có** Three.js, React hay Svelte. |
| **`/article/...`** | Bài đọc dài kèm thanh công cụ Svelte | Nội dung chữ là HTML thuần tải tức thì; cả trang tải khoảng 74 KB JS, phần lớn là Svelte, và chỉ nạp khi thanh công cụ hiện trên màn hình |

Các con số trên là dung lượng chưa nén, đo trên bản build ngày 01/01/2027. Bật `Perf HUD` để đo lại trước khi trình bày.

Điểm ăn tiền ở đây là: **Một website duy nhất vẫn có thể vừa "màu mè nghệ thuật" ở Trang bìa `/`, vừa "siêu nhẹ tức thì" ở hàng trăm trang đọc báo `/article/...`!**

---

## 3. Astro 7 có gì mới so với các đời trước?

Nếu đọc tài liệu cũ trên mạng bạn hay thấy nhắc tới Astro 4 hoặc Astro 5, thì dự án của nhóm đang chạy trên **Astro 7** mới nhất:

1. **Trình biên dịch tốc độ cao viết bằng Rust & Vite/Rolldown**: Dự án có hơn 1.000 trang HTML và vẫn build được trên một laptop bình thường.
2. **Content Layer API (`src/content.config.ts`)**: Cho phép gộp cả bài viết tự biên tập (`.mdx`) lẫn dữ liệu cào tự động (`articles.json`) vào một kho thống nhất, kiểm tra lỗi chặt chẽ bằng **Zod**.
3. **Built-in Fonts API**: Tự động tải sẵn 3 bộ font (`Newsreader`, `Be Vietnam Pro`, `JetBrains Mono`) về máy chủ của chính mình lúc build — vừa không giật khung chữ (CLS = 0), vừa không lệ thuộc máy chủ Google Fonts bên ngoài lúc người dùng đọc báo.
4. **Server Islands (`server:defer`) ổn định**: Cho phép nhúng một mẩu dữ liệu "nóng" theo thời gian thực ngay giữa một trang báo tĩnh.

---

## 4. So sánh nhanh: Astro 7 vs Next.js vs React SPA

Đây chính là nội dung trọng tâm của **Phần 1 & Phần 4** trong bảng phân công Seminar:

| Tiêu chí | React SPA (Vite) | Next.js (App Router) | **Astro 7 (AstraPress)** |
|---|---|---|---|
| **Sinh ra để làm gì?** | Ứng dụng web phức tạp (Dashboard, Chat, App nội bộ) | Web fullstack gắn chặt hệ sinh thái React | **Web nội dung, báo chí, landing page tốc độ tối đa** |
| **Gửi JS mặc định xuống bài báo** | Rất nặng (toàn bộ app) | Trung bình–Khá (vẫn cần React runtime) | **Gần 0 KB mặc định** |
| **Trộn nhiều thư viện UI** | Khó (chỉ React) | Khó (chỉ React) | **Dễ dàng (React + Svelte + 3D chung 1 trang)** |
| **Đọc báo trên mạng 3G yếu** | Chờ tải xong JS mới thấy chữ | Khá nhanh nhưng vẫn hydrate nhiều | **Hiện chữ ngay lập tức bằng HTML thuần** |

> **Câu chốt dễ nhớ khi thuyết trình**: *"Chúng em không nói React hay Next.js dở — chúng rất mạnh cho Web App. Nhưng với một Tòa soạn Tin tức + Landing Page 3D, Astro giải quyết đúng bệnh thừa JavaScript mà các công nghệ kia mặc định mang theo."*
