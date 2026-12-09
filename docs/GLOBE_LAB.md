# Globe Lab — Trái Đất điện ảnh (`CinematicGlobe`)

## Trạng thái tích hợp hiện tại

Sau khi so sánh hai hướng A/B, dự án đã **chốt phương án A (Trái Đất điện ảnh)**, **gỡ bỏ hoàn toàn phương án B (mô hình kiến trúc Riddarholmen)** và tích hợp trực tiếp component dùng chung `src/components/astro/CinematicGlobe.astro` lên trang chủ `/` (đồng thời giữ `/globe-lab` làm route xem độc lập `noindex, nofollow`, loại khỏi sitemap và Pagefind).

- **Bề mặt Trái Đất:** 3 lớp shader GLSL (ngày/đêm với đèn đô thị + ocean specular + Fresnel, lớp mây riêng, viền khí quyển Additive) sử dụng 3 texture 2K cục bộ từ Solar System Scope (CC BY 4.0).
- **Dữ liệu địa điểm có căn cứ:** Dùng `buildGlobeLocations()` (`src/lib/globeStories.ts`) qua `getVerifiedStoryLocation()`, hiện có **11 bài viết với 10 điểm pin duy nhất** (Stockholm, Tokyo, Hanoi, Ho Chi Minh City *[2 bài gom chung]*, Singapore, Hong Kong, Sydney, Washington D.C., Kyiv, London). Bài thiếu bằng chứng không tạo pin.
- **Vòng đời & hiệu năng:** Render theo nhu cầu (*render on demand*), dừng RAF khi nghỉ/khuất viewport/ẩn tab, giới hạn DPR `<= 1.65`, hỗ trợ `prefers-reduced-motion`, `webglcontextlost`/`restored`, fallback ảnh tĩnh khi mất WebGL, và `dispose()` + `forceContextLoss()` khi rời trang qua `<ClientRouter />`.

---

## Ghi chú bản thử A/B ban đầu (Lịch sử quyết định)

Route `/globe-lab` là bản thử độc lập để chọn hướng FE cho AstraPress, chưa thay trang chủ. Yêu cầu đã chốt: một lõi globe điện ảnh, một địa điểm có căn cứ trong bài viết, so sánh A/B tương tác và kiểm tra desktop/mobile. Đây là lát cắt thử nghiệm, chưa phải bản nâng cấp toàn bộ P0/P1/P2.

- **A — Earth:** bản đồ ngày/đêm, mây, viền khí quyển và điểm Stockholm.
- **B — Architecture:** giữ nguyên camera, góc xoay và ánh sáng của A; bổ sung mô hình nghiên cứu kiến trúc Riddarholmen ở tiền cảnh, với tỷ lệ trưng bày riêng.
- Một công trình được chọn để kiểm chứng chất lượng trước khi mở rộng. Không dùng lại hệ công trình mini trong `globeLandmarks.ts`.
- Mô hình là diễn giải nghệ thuật bằng hình học; không tuyên bố độ chính xác khảo sát. Địa hình, mây và ánh sáng không phải dữ liệu thời gian thực.

## Hướng thiết kế

Ba hướng được cân nhắc: globe dữ liệu tối giản (dễ đọc nhưng ít khác biệt), Trái Đất điện ảnh (mạnh về không gian), globe điện ảnh kèm kiến trúc chọn lọc (thêm chiều sâu khám phá nhưng cần tài nguyên và chuyển cảnh tốt). Bản thử cho phép so hai hướng sau bằng mắt thật.

Màu nền `#080e15`, chữ sáng `#edece7`, chữ phụ `#a7b3bf`, điểm nhấn `#efad8b`, nền đọc `#f1eee7`. Dùng Newsreader cho tiêu đề và Be Vietnam Pro cho phần điều khiển/nội dung, tiếp nối typography hiện có. Hero ưu tiên cảnh và tiêu đề; bài viết cùng giải thích địa điểm nằm trên nền giấy bên dưới.

## Dữ liệu và tính trung thực

`src/lib/globeLabStory.ts` chỉ chọn đúng slug của bài nói về lễ chuông tại Stockholm trong dữ liệu dự án, đồng thời kiểm tra đoạn tóm tắt có cả “Stockholm” và “Riddarholmen”. Marker không dựa vào chuyên mục `vietnam` hoặc quốc gia của nhà xuất bản.

- Tọa độ dùng trong bản thử: `59.3247, 18.0646`, theo [bản đồ nhà thờ](https://timetostep.com/cities/stockholm/places/riddarholm-church).
- [Visit Stockholm](https://www.visitstockholm.com/o/the-riddarholmen-church/) là nguồn tham khảo địa danh.
- Bài gốc và ngày xuất bản lấy từ archive trong repo. Việc khớp địa điểm không phải xác minh độc lập toàn bộ nội dung bản tin.
- Khi crawler loại bài này khỏi archive, không gán tin khác vào điểm Stockholm: hiện trạng thái bài không còn trong archive; mô hình vẫn là nghiên cứu địa điểm.
- Logic phân loại và gán tọa độ cũ trên trang chủ chưa được sửa trong bản thử này.

## Tương tác và vận hành

Mở `/globe-lab?view=a` hoặc `/globe-lab?view=b`. Nút A/B chỉ dành cho quá trình đánh giá, không phải quyết định giao diện chính thức. Kéo globe hoặc dùng phím mũi tên khi canvas có focus; chọn **Explore Stockholm** để đưa địa điểm ra phía trước; **Reset view** trở về góc đầu. Auto-rotate mặc định tắt và có nút bật/tắt rõ ràng.

- Chỉ một WebGL context; kiến trúc dùng scissor viewport với camera riêng.
- Gộp hình học công trình theo vật liệu để giảm draw calls.
- Giới hạn DPR 1.65, texture 2K được lưu cùng ứng dụng, không tải từ bên thứ ba khi xem.
- Render theo nhu cầu, dừng khi khuất viewport hoặc tab ẩn; không dựng vòng animation liên tục khi cảnh nghỉ.
- `prefers-reduced-motion`: camera chuyển ngay, vô hiệu tự xoay. Mobile giữ cuộn dọc trang.
- Có trạng thái tải, ảnh tĩnh khi WebGL hoặc texture thất bại, xử lý mất/khôi phục context, giải phóng geometry/material/texture khi rời trang.
- Nội dung và liên kết đọc bài là HTML, vẫn sử dụng được nếu JavaScript hoặc WebGL không hoạt động.
- Route có `noindex, nofollow`; không đưa nút A/B vào trang chủ.

## Tài nguyên và license

Ba texture Earth từ [Solar System Scope](https://www.solarsystemscope.com/textures/) theo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Giữ credit ở footer và `public/globe-lab/CREDITS.txt`. Ánh sáng và màu được xử lý khi render; file texture gốc không chỉnh sửa. Mô hình kiến trúc do dự án tạo bằng code.

## Chạy thử

```powershell
pnpm install --frozen-lockfile
$env:DEPLOY_TARGET = 'node'
pnpm dev --host 127.0.0.1 --port 4321
```

Dùng Node đáp ứng yêu cầu của Astro (package hiện tại yêu cầu `>=22.23.4`). Máy đang thử có Node `24.15.0`. Chọn `DEPLOY_TARGET=node` khi phát triển local nếu bộ mô phỏng Netlify Edge/Deno báo lỗi `--allow-scripts`; đây là adapter đã có sẵn trong cấu hình dự án. Không cần đổi adapter deploy.

`scripts/build-search.mjs` gọi CLI Pagefind đã cài bằng chính Node hiện tại, thay vì spawn `pnpm` không qua shell. Thay đổi nhỏ này xử lý lỗi `spawnSync pnpm ENOENT` trên Windows và giữ nguyên tham số tạo index của hai adapter.

## Tiêu chí đánh giá

1. Cả A và B vẽ được thật ở desktop 1440px và mobile 390px, không tràn ngang.
2. A/B, focus Stockholm, kéo, bàn phím, tự xoay và reset hoạt động; URL phản ánh lựa chọn A/B.
3. Reduced motion, không WebGL, texture lỗi và rời/quay lại trang không làm mất nội dung đọc.
4. Chạy `pnpm check`, `pnpm test`, `pnpm build`; ghi rõ giới hạn nếu có.
5. Không coi screenshot headless là benchmark FPS trên điện thoại. Quyết định giữ B dựa vào mức đóng góp thị giác của công trình, không chỉ vì có thêm mesh.

## Kết quả kiểm tra bản thử — 09/12/2026

- `pnpm test`: 12/12 tests crawler hiện có qua.
- `pnpm check`: 0 errors, 0 warnings, 0 hints.
- `pnpm build`: Astro + Netlify output + Pagefind qua; 194 trang được index. Có cảnh báo chunk lớn của Vite; chưa làm tối ưu bundle toàn dự án.
- Microsoft Edge headless (software WebGL): 38 assertions qua; không lỗi ứng dụng/WebGL console. Kiểm tra A/B, giữ góc globe khi đổi mode, focus, kéo, keyboard, tự xoay/reset, dừng khi khuất viewport, context loss/recovery, reduced motion, texture lỗi, không WebGL, không JavaScript, link bài 200. Lifecycle bfcache kiểm tra bằng sự kiện persisted giả lập, chưa thay thế kiểm tra bfcache thực trên mọi browser.
- Responsive: 1440, 1024, 768, 390 và 320px không tràn ngang; controls A/B nằm trong viewport. Có screenshot A/B ở 1440 và 390px từ bản build production.
- Frame B hiện đo 12 draw calls tổng cho globe và mô hình đã gộp vật liệu; đây không phải số FPS. Khi cảnh nghỉ, bộ đếm frame không tăng.
- `/globe-lab` không có trong sitemap, không được đưa vào Pagefind, có `noindex`.
- Chưa xác nhận FPS/GPU memory trên điện thoại thật, benchmark tải mạng di động, hoặc mức chính xác khảo sát của công trình.

Bản build tĩnh có thể xem riêng lab bằng `python -m http.server 4322 --bind 127.0.0.1 --directory dist`, rồi mở `http://127.0.0.1:4322/globe-lab/`. Server này chỉ phục vụ file tĩnh; để kiểm tra server islands của các route khác, dùng Astro dev với Node adapter như phần trên.
