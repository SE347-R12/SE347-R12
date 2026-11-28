---
title: "Chương 00 · Bắt đầu từ con số 0: Website hoạt động ra sao?"
order: 0
section: "Nền tảng Web"
summary: "Hiểu trọn vẹn Browser, Server, HTML/CSS/JS, Backend vs Frontend, Web Tĩnh vs Web Động và 15 thuật ngữ cốt lõi chỉ bằng ví dụ đời thường."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Nếu bạn chưa từng viết một dòng code web nào, đừng lo lắng. Trước khi nói về **Astro 7**, **Three.js** hay **Netlify**, chỉ cần hình dung toàn bộ thế giới làm web giống như **một nhà hàng**.

---

## 1. Bốn vai diễn chính của một trang web

Hãy tưởng tượng bạn bước vào một quán ăn:

1. **Trình duyệt (Browser — Chrome, Safari, Edge)**: Là **thực khách** ngồi tại bàn (điện thoại hoặc laptop của bạn). Thực khách chỉ biết đọc thực đơn và ăn món đã dọn sẵn.
2. **Máy chủ (Server — như Netlify)**: Là **căn bếp**. Mọi nguyên liệu, công thức và việc nấu nướng diễn ra ở đây.
3. **Đường dẫn URL (`https://astrapress-se347.netlify.app/news`)**: Là **địa chỉ quán + tên món bạn gọi**.
4. **Dữ liệu JSON / API**: Là **nguyên liệu thô** (bài báo thô chưa trang trí) lấy từ nhà cung cấp bên ngoài (VnExpress, BBC, DEV.to).

```text
[Trình duyệt của bạn]  --- (1) Gõ địa chỉ /news --->  [Máy chủ Netlify]
[Trình duyệt của bạn]  <-- (2) Trả về trang HTML ---  [Máy chủ Netlify]
```

---

## 2. Bộ ba HTML – CSS – JavaScript làm gì?

Mỗi trang web gửi về trình duyệt thực chất chỉ gồm tối đa 3 loại nguyên liệu:

| Công nghệ | Ví dụ như ngôi nhà | Công việc cụ thể |
|---|---|---|
| **HTML** | Khung tường, cột nhà, chữ viết | Chứa nội dung thật: tiêu đề bài báo, đoạn văn, ảnh, link bấm. Không có HTML thì trang trắng tinh. |
| **CSS** | Sơn tường, đèn chùm, nội thất | Làm đẹp: font chữ tạp chí, màu nền Sáng/Tối/Giấy, chia 3 cột, hiệu ứng hover mượt. |
| **JavaScript (JS)** | Công tắc điện, thang máy, cửa tự động | Tạo chuyển động & tương tác: lọc bài báo, lưu bài đọc sau, xoay quả địa cầu 3D khi cuộn chuột. |

> **Quy tắc vàng dễ nhớ**: HTML là **nội dung**, CSS là **vẻ đẹp**, còn JavaScript là **chuyển động**. Càng gửi ít JavaScript không cần thiết, trang web càng mở ra nhanh như chớp!

---

## 3. Frontend vs Backend là gì? (Và vì sao dự án này không cần tự viết Backend?)

Trong nhóm chat *Web thầy Đức*, mọi người hay nhắc tới **FE** và **BE**:

- **Frontend (FE)**: Tất cả những gì chạy trên **trình duyệt của người đọc** — giao diện, màu sắc, nút bấm, hiệu ứng 3D.
- **Backend (BE)**: Hệ thống chạy ẩn trên **máy chủ riêng** — quản lý tài khoản đăng nhập, lưu mật khẩu, ghi đơn hàng vào cơ sở dữ liệu (Database).

**Vì sao AstraPress không cần tự dựng Backend mà vẫn có báo mới hàng ngày?**
Vì chúng ta đọc báo công khai (không cần đăng nhập, không thanh toán). Thay vì thuê một máy chủ chạy 24/7 tốn kém, ta dùng:
- **GitHub Actions** làm robot lấy tin miễn phí 6 tiếng/lần.
- **Netlify** làm nơi cất file tĩnh + chạy sẵn một hàm nhỏ (**Server Island**) khi cần lấy tin nóng tức thời.

---

## 4. Web Tĩnh (Static) vs Web Động (SSR) vs SPA

Đây là khái niệm quan trọng nhất để hiểu vì sao **Astro** ra đời:

### A. Web Tĩnh (Static / SSG — *Static Site Generation*)
Giống như **tờ báo giấy in sẵn từ sáng sớm**:
- Máy build chạy trước 1 lần, ghép sẵn toàn bộ chữ + ảnh thành hàng chục trang HTML hoàn chỉnh.
- Khi 10.000 người cùng mở `/article/...`, máy chủ không cần suy nghĩ hay tính toán gì thêm — chỉ việc đưa thẳng bản HTML đã in sẵn. **Cực kỳ nhanh, cực kỳ rẻ, không bao giờ sập vì quá tải.**

### B. Web Động theo yêu cầu (SSR — *Server-Side Rendering*)
Giống như **món ăn nấu nóng ngay khi khách gọi**:
- Mỗi khi bạn bấm tải lại trang (F5), máy chủ mới chạy code đi hỏi dữ liệu mới nhất rồi ghép ra HTML trả về.
- Luôn cập nhật từng giây, nhưng tốn công máy chủ hơn web tĩnh.

### C. SPA (*Single Page Application* — kiểu React/Vue truyền thống)
Giống như **giao cho thực khách một hộp nguyên liệu sống kèm bếp ga mini tự nấu tại bàn**:
- Máy chủ gửi một trang HTML gần như trống rỗng + một cục **JavaScript khổng lồ**.
- Điện thoại của người đọc phải tự tải, tự giải nén và tự vẽ ra từng dòng chữ bài báo. Máy yếu hoặc mạng 3G chậm sẽ bị quay vòng trắng rất lâu.

---

## 5. Từ điển nhanh 15 thuật ngữ hay gặp khi thuyết trình

| Thuật ngữ | Nghĩa đời thường dễ nhớ |
|---|---|
| **Framework** | Bộ khung nhà dựng sẵn (như Astro, Next.js) giúp dev không phải đóng từng viên gạch từ đầu. |
| **Build** | Công đoạn "nướng bánh" biến code lập trình viên viết thành HTML/CSS/JS gọn nhẹ để đưa lên mạng. |
| **Deploy** | Đưa trang web đã build xong lên máy chủ công cộng (Netlify) để ai có link cũng mở được. |
| **CDN** | Mạng lưới các "chi nhánh kho hàng" đặt khắp thế giới (Singapore, Nhật, Mỹ) để gửi trang web từ nơi gần người đọc nhất. |
| **Git / GitHub** | "Google Drive dành cho code" — lưu mọi phiên bản chỉnh sửa của cả nhóm, ai sửa gì đều ghi lại lịch sử. |
| **Commit / Push** | Lưu một mốc thay đổi (*commit*) và đẩy mốc đó từ máy cá nhân lên kho chung GitHub (*push*). |
| **RSS / API** | Hai "cổng giao hàng dữ liệu chính thức" mà báo chí lớn (VnExpress, BBC) mở ra để phần mềm khác đọc tin tự động. |
| **JSON** | Định dạng văn bản có cấu trúc gọn gàng (giống bảng Excel viết bằng ngoặc nhọn `{ }`) dùng để trao đổi dữ liệu. |
| **Markdown / MDX** | Cách viết bài báo đơn giản bằng ký tự (ví dụ `##` là tiêu đề lớn, `**chữ đậm**`) mà không cần gõ thẻ HTML rườm rà. |
| **Hydration (Tưới nước)** | Khoảnh khắc trình duyệt biến một nút HTML tĩnh vô tri thành nút có thể bấm và phản hồi được nhờ nạp JavaScript. |
| **Bundle Size** | "Cân nặng" của gói code JavaScript gửi xuống trình duyệt (đo bằng KB hoặc MB). Càng nhẹ càng nhanh. |
| **DevTools (F12)** | Bảng kiểm tra sức khỏe có sẵn trong Chrome/Edge (ấn phím F12) để soi web tải nặng bao nhiêu KB, có lỗi gì không. |
| **Core Web Vitals / Lighthouse** | Bộ "thước đo chấm điểm" của Google (từ 0–100 điểm) đánh giá xem web mở nhanh và mượt đến đâu. |
| **WebGL / Canvas** | Khung vẽ 3D chạy thẳng bằng card đồ họa ngay trong tab trình duyệt mà không cần cài thêm phần mềm. |
| **Cron Job** | Đồng hồ báo thức tự động — hẹn cứ 6 giờ lại tự chạy một đoạn code mà không cần con người bấm nút. |

---

**Điểm chốt chương 00**: Sau khi hiểu 4 mô hình **Frontend / Backend / Tĩnh (SSG) / Động (SSR)**, sang **Chương 01** bạn sẽ thấy ngay **Astro** thông minh ở chỗ nào!
