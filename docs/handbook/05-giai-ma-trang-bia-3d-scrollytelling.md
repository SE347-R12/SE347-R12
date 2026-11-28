---
title: "Chương 05 · Giải mã Trang bìa 3D Scrollytelling (Three.js + GLSL + GSAP + Lenis)"
order: 5
section: "3D & Tự động hóa"
summary: "Hiểu cách trang chủ tạo hiệu ứng kể chuyện 3D theo cuộn chuột giống Organimo & Cula, vai trò của Shader GLSL và bí quyết chống rò rỉ bộ nhớ GPU."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Khi mới mở `https://astrapress-se347.netlify.app/`, bạn sẽ bước vào một quần đảo băng tuyết sáng sủa (Light Editorial phong cách *Cula*) với khối **Meridian Astrolabe** ba vòng quay ngược chiều, mặt nước ngọc lam lấp lánh, 12 trang báo 3D xoay vòng và những vòm tia sáng nối từ các ngọn núi về trung tâm. Kiểu thiết kế này được gọi là **3D Scrollytelling** (kể chuyện bằng đồ họa 3D theo thao tác cuộn).

---

## 1. Tại sao báo chí lại có Trang bìa 3D?

Bạn có nhớ lo lắng ban đầu trong nhóm là *"báo không có lý do để làm màu như portfolio"*?
Thực tế, các tòa soạn hàng đầu thế giới (*NYTimes Interactive*, *The Pudding*, *Washington Post*) đều làm những trang bìa tương tác hoành tráng cho các chuyên đề lớn.

Ở **AstraPress**, trang bìa `/` giống như **bìa tạp chí số** đón người đọc qua 4 chương (có thanh 4 chấm điều hướng ở mép phải và nút **`Skip to Newsroom →`** ở góc dưới để người đọc vội đi thẳng vào báo). Nhờ Astro cô lập đảo WebGL chỉ tại `/`, sự hào nhoáng ở trang bìa **không làm chậm** hàng chục trang đọc tin ở bên trong.

---

## 2. Bốn công nghệ làm nên cảnh 3D (`src/components/scene3d/Landing3DCanvas.ts`)

| Công nghệ | Vai trò giống như đoàn làm phim | Nó đang vẽ cái gì ở Trang chủ? |
|---|---|---|
| **Three.js (WebGL)** | **Đạo diễn trường quay 3D** | Dựng địa hình quần đảo Low-Poly, cụm thông & mây bay (`InstancedMesh`), **Meridian Astrolabe** bằng kính mờ & đồng thau, cùng 12 phiến báo 3D lơ lửng. |
| **GLSL Shaders** | **Chuyên gia hiệu ứng ánh sáng chạy thẳng trên Card đồ họa (GPU)** | Vẽ **mặt biển ngọc lam** gợn sóng lấp lánh dưới chân núi và **5 đường cung phát sáng** truyền tín hiệu về trung tâm mà không cần tải file 3D nặng hàng chục MB. |
| **Lenis** | **Hệ thống chống rung tay cầm** | Biến từng nấc lăn chuột máy tính khô khốc thành chuyển động trôi mượt có quán tính. |
| **GSAP + ScrollTrigger** | **Người điều khiển ray máy quay (Camera)** | Theo dõi bạn đang cuộn tới Chương 1, 2, 3 hay 4 để di chuyển camera, phóng to, xoay góc và đổi độ sáng nhịp nhàng. |

---

## 3. Bí quyết kỹ thuật: Tại sao chuyển qua lại 20 lần mà không bị giật hay đơ máy?

Astro dùng `<ClientRouter />` để chuyển trang mượt mà (không chớp trắng tải lại trình duyệt). Tuy nhiên, đồ họa 3D WebGL có một "căn bệnh nguy hiểm": nếu bạn rời trang `/` sang `/news` mà không **dọn dẹp card đồ họa**, bộ nhớ GPU sẽ bị rò rỉ và trình duyệt có thể sập WebGL sau 5–8 lần chuyển trang.

Trong `Landing3DCanvas.ts`, nhóm đã cài sẵn chu trình sinh – diệt chuẩn mực:

```text
Người dùng mở `/`  ──(astro:page-load)──► Khởi tạo Three.js + Shader + Lenis + ScrollTrigger
Người dùng bấm sang `/news` ──(astro:before-swap)──► Dừng vòng lặp vẽ, hủy GSAP, hủy Lenis, giải phóng GPU (.dispose)
```

---

## 4. Nếu máy chiếu yếu hoặc người dùng tắt hiệu ứng chuyển động?

- Code giới hạn độ phân giải vẽ (`pixelRatio <= 2`) để laptop văn phòng không có card đồ họa rời vẫn chạy mượt.
- Nếu trình duyệt không hỗ trợ WebGL hoặc người dùng bật chế độ *Giảm chuyển động* (`prefers-reduced-motion`), hệ thống tự động giảm số hạt, giảm tốc độ xoay hoặc chuyển sang nền ánh sáng CSS êm dịu.
