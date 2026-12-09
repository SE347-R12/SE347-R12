---
title: "Chương 05 · Giải mã Trang bìa 3D Quả địa cầu Điện ảnh (Three.js + GLSL)"
order: 5
section: "3D & Tự động hóa"
summary: "Cách trang chủ dựng quả địa cầu Trái Đất điện ảnh bằng Three.js + GLSL, nối các điểm tin theo tọa độ có bằng chứng và quản lý vòng đời GPU không rò rỉ bộ nhớ."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Khi mới mở `https://astrapress-se347.netlify.app/`, bạn sẽ thấy **quả địa cầu Trái Đất điện ảnh (`CinematicGlobe`)** trên nền sân khấu tối `#080e15` nối trực tiếp xuống phần báo nền giấy `#F3F0E8`. Người đọc có thể xoay quả cầu, chọn một địa điểm có căn cứ trong bản tin (như Stockholm, Tokyo, Hà Nội, TP.HCM, Sydney, Washington D.C., Kyiv, London…), để camera tự xoay và tiến nhẹ về điểm đó đồng thời hiển thị đúng bài viết kèm trích dẫn bằng chứng.

---

## 1. Tại sao báo chí lại có Trang bìa 3D?

Các tòa soạn tương tác lớn (*NYTimes Interactive*, *The Pudding*, *Washington Post*) thường dùng bản đồ/đồ họa 3D làm **trang bìa ấn phẩm** giúp người đọc hình dung ngay phạm vi địa lý của tin tức.

Ở **AstraPress**:
- Trang bìa `/` đặt đảo WebGL độc lập (`CinematicGlobe.astro` + `CinematicGlobe.ts`), chỉ nạp Three.js tại trang chủ (và trang nghiên cứu `/globe-lab`).
- Toàn bộ bài viết ở `/news`, `/category/...` và `/article/...` **không tải Three.js**, giữ trải nghiệm đọc báo siêu nhẹ.
- **Không gán tọa độ giả theo chuyên mục:** Dữ liệu pin đi qua `buildGlobeLocations()` (`src/lib/globeStories.ts`) và `getVerifiedStoryLocation()` (`src/lib/storyLocation.ts`). Bài thiếu bằng chứng địa điểm không tạo pin; nhiều bài cùng một thành phố (ví dụ TP.HCM) được gom chung một điểm để tránh chồng chéo.

---

## 2. Kiến trúc kỹ thuật của `CinematicGlobe`

| Thành phần | File nguồn | Vai trò chính |
|---|---|---|
| **Component Astro + Fallback HTML** | `src/components/astro/CinematicGlobe.astro` | Render sẵn danh sách địa điểm, bài viết, trích dẫn *"Why here?"* và ảnh Trái Đất tĩnh (`earth-fallback`) ngay trong HTML; không cần JS vẫn đọc đủ nội dung. |
| **Adapter dữ liệu địa lý** | `src/lib/globeStories.ts` | Lọc các bài có `StoryLocation` hợp lệ từ `article-metadata.json`, gom nhóm theo tọa độ `(lat, lon)` (tối đa 3 bài/điểm). |
| **Bootstrap vòng đời Astro** | `src/components/scene3d/cinematicGlobeBootstrap.ts` | Dynamic `import('./CinematicGlobe')`, gắn `astro:page-load`, `astro:before-swap`, `pagehide`/`pageshow` (bfcache) và chống race condition bằng `revision` token. |
| **Three.js + GLSL Shaders** | `src/components/scene3d/CinematicGlobe.ts` | Dựng Trái Đất 3 lớp shader (ngày/đêm có đèn đô thị + ocean specular + Fresnel, lớp mây riêng, viền khí quyển `BackSide` Additive), render theo nhu cầu (*render on demand*). |

---

## 3. Bí quyết chống rò rỉ bộ nhớ GPU & tiết kiệm pin

Khi kết hợp WebGL với `<ClientRouter />` (View Transitions), nếu không dọn tài nguyên GPU khi đổi trang, trình duyệt có thể chạm giới hạn WebGL context sau nhiều lần chuyển qua lại.

`CinematicGlobe` áp dụng 4 lớp bảo vệ:

```text
Mở `/` ──(astro:page-load)──► Dynamic import CinematicGlobe.ts → nạp texture 2K cục bộ → render on demand
Đứng yên / cuộn khuất / ẩn tab ──► Dừng hẳn requestAnimationFrame (không đốt CPU/GPU khi nghỉ)
Rời `/` ──(astro:before-swap / pagehide)──► Abort listeners, cancel RAF, dispose geometry/material/texture + renderer.forceContextLoss()
```

---

## 4. Khả năng chống lỗi & hỗ trợ truy cập (Accessibility)

- **Giới hạn DPR `<= 1.65`** và lưu cục bộ 3 texture 2K từ Solar System Scope (CC BY 4.0) trong `public/globe-lab/` để không phụ thuộc CDN bên ngoài.
- **Điều khiển bàn phím:** Focus vào canvas và dùng 4 phím mũi tên để xoay Trái Đất; các nút chọn địa điểm và `Auto-rotate` / `Reset view` đều dùng chuẩn bàn phím.
- **`prefers-reduced-motion`:** Tắt tự xoay và chuyển góc máy tức thì thay vì chạy hoạt ảnh kéo dài.
- **WebGL lỗi / mất context / tắt JS:** Tự động chuyển sang nền Trái Đất tĩnh (`data-state="fallback"`) và toàn bộ danh sách bài báo phía dưới vẫn mở đọc bình thường.
