---
title: "Chương 04 · Astro là web tĩnh (SSG) hay server chạy (SSR) & Server Islands"
order: 4
section: "Kiến trúc Astro"
summary: "Giải đáp trực diện thắc mắc của nhóm về SSG vs SSR, cách bật Adapter Netlify để vừa tĩnh 99% vừa chạy Server Island nóng từng giây."
readTime: 5
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Trong nhóm chat, Bình từng hỏi hai câu cực kỳ chuẩn xác:
> *"Astro là gen ra web tĩnh hay là server chạy vậy?"*  
> *"Astro có thể fetch được server-side hay client-side fetch vậy?"*

Chương này sẽ trả lời thẳng từng câu và chỉ đúng chỗ bấm chứng minh ngay trên AstraPress.

---

## 1. Trả lời ngắn gọn: Mặc định là Web Tĩnh (SSG), nhưng bật được SSR từng phần!

- **Mặc định (`output: 'static'`)**: Khi build xong, Astro xuất ra toàn bộ các file HTML tĩnh (**SSG**). Ai vào đọc cũng nhận thẳng từ CDN, **không cần server chạy liên tục**.
- **Khi gắn Adapter**: Astro cho phép giữ trang tĩnh nhưng render riêng một khối trên server khi có yêu cầu. Dự án chọn `@astrojs/netlify` mặc định hoặc `@astrojs/node` khi build với `DEPLOY_TARGET=node`.

Trong `src/` hiện không có route dùng `export const prerender = false`: tùy chọn đó dùng để render động cả route, còn `server:defer` chỉ render động component.

---

## 2. Fetch Server-side vs Client-side khác gì?

| Cách lấy dữ liệu | Ai đi lấy? | Khi nào xảy ra? | Dùng ở đâu trong AstraPress? |
|---|---|---|---|
| **Build-time Fetch** | Robot / Astro lúc build | Mỗi 6 giờ khi build lại web | 48 bài báo chính trong `/news` và `/article/[slug]` |
| **Server-side Fetch (`server:defer`)** | Netlify Functions hoặc server Node.js | Khi trình duyệt yêu cầu island | Ô **Live Wire** ở đầu trang `/news` |
| **Client-side Fetch** | Trình duyệt của người đọc | Sau khi trang tải xong | Chỉ dùng cho **Pagefind** tải mảnh chỉ mục lúc bạn gõ tìm kiếm tại `/search` |

---

## 3. Server Island (`server:defer`) — "Phép thuật" kết hợp cả hai thế giới

Trên trang `/news`, hãy nhìn **hai cái đồng hồ** để thấy sự kỳ diệu của Astro:

1. **Cuộn xuống Footer (Chân trang)**: Bạn thấy dòng **`Static Build lúc: ...`**. Dù bạn bấm F5 tải lại trang 10 lần liên tiếp, giờ này **đứng im không đổi** — vì toàn bộ khung trang `/news` là HTML tĩnh in sẵn lưu trên CDN.
2. **Nhìn lên đầu trang `/news` (Khối Live Wire màu đen viền xanh lá)**: Bạn thấy dòng **`Render lúc: ...`** và chấm xanh nhấp nháy. Mỗi lần bạn bấm **F5**, cái giờ này **nhảy lên từng giây mới** và tự đi hỏi API của HackerNews trả về 3 tin nóng ngay thời điểm đó!

```text
Người dùng mở /news
   │
   ├─► (0.05 giây) Nhận ngay toàn bộ trang tĩnh /news + khung chờ (Skeleton) cho Live Wire
   │
   └─► (0.3 giây sau) Netlify Function chạy LiveBreakingWidget.astro -> điền tin nóng vào khung!
```

Nếu hôm nào mạng hoặc API HackerNews bên ngoài bị lỗi thì sao? Trong `LiveBreakingWidget.astro` đã bọc sẵn `try/catch` với thời gian chờ tối đa 2.2 giây để tự lấy lại dữ liệu dự phòng từ `articles.json` — **trang web không bao giờ bị treo hay hiện lỗi 500!**

---

## 4. Câu trả lời mẫu nếu thầy hỏi: "Vậy dự án em là SSG hay SSR?"

> *"Dạ thưa thầy, dự án dùng mô hình **Hybrid mặc định Tĩnh (`output: 'static'`)** của Astro 7 kết hợp adapter `@astrojs/netlify`. Toàn bộ hơn 60 trang bài viết, chuyên mục và tài liệu được sinh tĩnh (SSG) để đạt tốc độ tối đa trên CDN; đồng thời trang `/news` có tích hợp **Server Island (`server:defer`)** chạy trên Netlify Functions để lấy tin thời gian thực mỗi lượt request mà không làm chậm quá trình hiển thị phần khung tĩnh xung quanh."*
