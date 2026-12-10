---
title: "Chương 05 · Giải mã Trang bìa 3D Quả địa cầu Điện ảnh (Three.js + GLSL)"
order: 5
section: "3D & Tự động hóa"
summary: "Cách trang chủ dựng quả địa cầu Trái Đất điện ảnh bằng Three.js + GLSL, nối các điểm tin theo tọa độ có bằng chứng và quản lý vòng đời GPU không rò rỉ bộ nhớ."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Khi mới mở `https://astrapress-se347.netlify.app/`, bạn sẽ thấy **trang nhất World Edition với quả địa cầu Trái Đất điện ảnh (`CinematicGlobe`)** trên nền sân khấu tối `#080f16` nối trực tiếp xuống phần báo nền giấy `#F3F0E8` (*Elsewhere in the edition* gồm 1 bài dẫn lớn, 2 bài phụ và dải *In brief*). Ngay khung hình đầu tiên, cột trái đã hiển thị sẵn bản tin thực tại **Tokyo** (tiêu đề, ảnh đại diện và nút `Read dispatch ↗` dựng trực tiếp từ HTML tĩnh), còn bên phải là Trái Đất xoay mượt với đường dẫn mảnh nối từ điểm pin sang ảnh bài báo. Người đọc có thể xoay quả cầu hoặc chọn địa điểm khác (Stockholm, Hà Nội, TP.HCM, Sydney, Washington D.C., Kyiv, London…) để quả cầu tự xoay mượt tới điểm đó, đồng bộ URL `?dispatch=` và nối thẳng ảnh bìa vào trang đọc qua View Transitions.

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
| **Component Astro + Fallback HTML** | `src/components/astro/CinematicGlobe.astro` | Render sẵn khung trang nhất World Edition (mặc định Tokyo), ảnh đại diện có `view-transition-name` theo slug, `<noscript>` liệt kê đủ địa điểm và ảnh Trái Đất tĩnh (`earth-fallback`); tắt JS vẫn đọc đủ nội dung. |
| **Adapter dữ liệu địa lý** | `src/lib/globeStories.ts` | Lọc các bài có `StoryLocation` hợp lệ từ `article-metadata.json`, gom nhóm theo tọa độ `(lat, lon)`. |
| **Bootstrap vòng đời Astro** | `src/components/scene3d/cinematicGlobeBootstrap.ts` | Đồng bộ lựa chọn địa điểm với `?dispatch=<slug>` (giữ nguyên địa điểm khi Back), dynamic `import('./CinematicGlobe')`, gắn `astro:page-load`, `astro:before-swap`, `pagehide`/`pageshow` (bfcache) và dọn sạch bằng `AbortController`. |
| **Three.js + GLSL Shaders** | `src/components/scene3d/CinematicGlobe.ts` | Dựng Trái Đất 3 lớp shader (ngày/đêm có đèn đô thị + ocean specular + Fresnel, lớp mây riêng, viền khí quyển `BackSide` Additive), xoay mượt bằng quaternion `slerp`, vẽ đường dẫn SVG mở màn và render theo nhu cầu (*render on demand*). |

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

- Nền sau địa cầu dùng [ảnh toàn cảnh Ngân Hà của ESO/S. Brunier](https://www.eso.org/public/images/eso0932a/), xoay và giảm sáng để vẫn thấy các đường bụi tối giữa những cụm sao mà không lấn át bản tin.
- Nền sao hiện dần từ mép bản tin: theo chiều ngang trên desktop và từ trên xuống khi hai phần xếp dọc trên điện thoại.
- **Giới hạn DPR `<= 1.65`** và lưu cục bộ 3 texture 2K từ Solar System Scope (CC BY 4.0) trong `public/globe-lab/` để không phụ thuộc CDN bên ngoài.
- **Điều khiển bàn phím:** Focus vào canvas và dùng 4 phím mũi tên để xoay Trái Đất; các nút chọn địa điểm và `Auto-rotate` / `Reset view` đều dùng chuẩn bàn phím.
- **`▶ News tour`:** Mỗi điểm dừng giữ bản tin 4 giây. Khi quả cầu bay tới thành phố kế tiếp, bản tin cũ mờ dần; lúc ghim tới nơi, tiêu đề và ảnh mới hiện lên. Nhấn `Pause tour`, kéo quả cầu hoặc chọn địa điểm để dừng chuyến.
- **`Explore`:** Dừng tour để quan sát Trái Đất từ mọi phía. Kéo hoặc dùng các phím mũi tên để đổi góc nhìn mà vẫn giữ nguyên vùng đang là ban ngày. Thanh `Simulated UTC` thay đổi ánh sáng theo giờ mô phỏng (giả định ngày phân, không phải giờ thực hay ảnh vệ tinh trực tiếp) mà không di chuyển địa điểm đang nhìn. `Night side` đưa góc nhìn tới giữa bán cầu đêm ở giờ đang chọn. Bấm lại `Explore` để trở về bản tin.
- **`prefers-reduced-motion`:** Ẩn nút tour tự động; khi chọn địa điểm, góc máy và bản tin đổi tức thì.
- Khi kéo thanh UTC, đồng hồ hiển thị ngay từng phút. Thả thanh để áp dụng giờ đã chọn. Ranh giới ngày–đêm chuyển dần đến vị trí mới. Phím mũi tên chỉnh từng phút. Khi bật giảm chuyển động, ánh sáng đổi ngay lúc xác nhận.
- **WebGL lỗi / mất context / tắt JS:** Tự động chuyển sang nền Trái Đất tĩnh (`data-state="fallback"`) và toàn bộ danh sách bài báo phía dưới vẫn mở đọc bình thường.
