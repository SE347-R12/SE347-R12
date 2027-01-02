---
title: "Chương 05 · Giải mã Trang bìa 3D Quả địa cầu Điện ảnh (Three.js + GLSL)"
order: 5
section: "3D & Tự động hóa"
summary: "Cách trang chủ dựng quả địa cầu Trái Đất điện ảnh bằng Three.js + GLSL, nối các điểm tin theo tọa độ có bằng chứng và quản lý vòng đời GPU không rò rỉ bộ nhớ."
readTime: 6
audience: "Người mới hoàn toàn (0 nền tảng code)"
---

Khi mới mở `https://astrapressse347.netlify.app/`, bạn sẽ thấy **trang nhất World Edition với quả địa cầu Trái Đất điện ảnh (`CinematicGlobe`)** trên nền sân khấu tối `#080f16` nối trực tiếp xuống phần báo nền giấy `#F3F0E8` (*Elsewhere in the edition* gồm 1 bài dẫn lớn, 2 bài phụ và dải *In brief*). Ngay khung hình đầu tiên, cột trái đã hiển thị sẵn bản tin mới nhất tại **Ho Chi Minh City** (tiêu đề, ảnh đại diện và nút `Read dispatch ↗` dựng trực tiếp từ HTML tĩnh), còn bên phải là Trái Đất xoay mượt với đường dẫn mảnh nối từ điểm pin sang ảnh bài báo. Người đọc có thể xoay quả cầu hoặc chọn địa điểm khác (Tokyo, Hà Nội, Phú Quốc, Singapore, Sydney…) để quả cầu tự xoay mượt tới điểm đó, đồng bộ URL `?dispatch=` và mở trang đọc với chuyển cảnh mờ ngắn.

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
| **Component Astro + Fallback HTML** | `src/components/astro/CinematicGlobe.astro` | Render sẵn khung trang nhất World Edition (mặc định Ho Chi Minh City; nếu không có tin ở đó thì lấy địa điểm đầu danh sách), ảnh đại diện có `view-transition-name` theo slug, `<noscript>` liệt kê đủ địa điểm và ảnh Trái Đất tĩnh (`earth-fallback`); tắt JS vẫn đọc đủ nội dung. |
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


## Điểm tin theo thời gian (15/12/2026)

Trang nhất mặc định cho xem tin địa lý trong 14 ngày. Nút `Latest 48 hours` lọc
đồng thời pin, danh sách địa điểm, bài trong Inspector và điểm dừng News tour;
`Past 14 days` mở lại toàn bộ kho còn hạn. URL lưu `period` cùng `dispatch` để
quay lại đúng lựa chọn. Tin chỉ xác định quốc gia được đặt trong mục `Country reports` thu gọn, có
nhãn `Country report · city not specified`; không tạo ghim thành phố trên globe. Các bài cùng thành phố
được gom vào một pin dù tọa độ từ metadata và từ điển hơi khác nhau. Các thành phố gần nhau vẫn giữ đúng tọa độ. Bấm chấm sẽ chọn trực tiếp thành phố gần cú bấm nhất; tên trên globe chỉ hiện
cho điểm đang chọn hoặc rê chuột. Tour luôn chọn trực tiếp một thành phố cụ thể.


### Chọn thành phố và đồng bộ tour

Không vẽ cụm có số và không tái phân nhóm điểm khi xoay globe. Các điểm giữ tọa
độ thật. Chọn tay và News tour dùng chung trạng thái `focusTarget`/`pendingSlug`:
camera tới nơi rồi mới xác nhận ghim, nhãn, bản tin và URL; bản tin fade 180 ms.
Bấm một điểm dừng tour và focus đúng thành phố đó. Chạy tour tiếp sẽ giữ bản tin
4 giây rồi đi tiếp từ thành phố đang chọn. Tin chỉ biết quốc gia nằm trong
`Country reports`, không có ghim trên globe và không nằm trong tour.

Theo góp ý UX mới nhất, **tạm tắt danh sách chọn thành phố xung quanh** bằng
`NEARBY_CITY_PICKER_ENABLED = false` trong `CinematicGlobe.ts`. Toàn bộ mã danh
sách được giữ để bật lại nếu cần, nhưng cả chạm canvas lẫn bấm nhãn đều không mở
nó. `src/lib/globePinPicking.ts` tìm điểm gần cú bấm nhất trong bán kính 22 CSS px;
renderer chọn phần tử đầu tiên, kể cả khi nhiều thành phố ở sát nhau. Bấm nhãn
chọn đúng thành phố ghi trên nhãn. Hover luôn hiện `View dispatches`.

Không tách hoặc dịch chuyển điểm để tạo khoảng cách giả. Không mở danh sách khi
tour đi qua vùng đông điểm. Giữ cách xử lý native click sau pointerup để tránh
lỗi compatibility click trên thiết bị cảm ứng. Chế độ giảm chuyển động xác nhận
lựa chọn ngay và ẩn tour tự động.

Snapshot local giữ 95 bài: 26 điểm thành phố và 23 nhóm tin quốc gia. Cơ chế
chọn danh sách và kiểm tra Enter/Escape ở các lần thử trước chỉ là lịch sử của
bản thử, không phải giao diện đang bật.

### Dấu hiệu ghim có thể bấm

Ở trạng thái khám phá, ghim dùng lõi sáng màu kem và viền tối mảnh để phân biệt
với đèn thành phố trên texture, giữ kích thước nhỏ. Điểm phụ chỉ dùng màu dịu khi
News tour đang chạy; dừng tour trả lại màu sáng ngay. Hover hoặc focus sẽ nhấn
sáng, tăng nhẹ kích thước, đổi con trỏ thành bàn tay và hiện tên kèm mũi tên ↗.
Nhãn trợ năng vẫn ghi đầy đủ tên thành phố và `View dispatches`. Bấm chính nhãn chọn trực tiếp thành phố đó. Nhãn hover được ưu tiên khi
chồng lên nhãn đang chọn và được đổi phía nếu sát mép viewport.

Dải điều khiển có hướng dẫn `Hover a point for its city · Click to view dispatches`
trên thiết bị có chuột; thiết bị cảm ứng dùng `Tap a point to view dispatches`.
Canvas tham chiếu hướng dẫn qua `aria-describedby`. Vùng bấm vẫn rộng 22 px quanh
chấm; không buộc người dùng chạm trúng đúng vài pixel của hình ghim.

Kiểm chứng: 50 test qua; check không lỗi/cảnh báo; build tuần tự thành công. Edge
headless xác nhận cursor/CTA hover cho vùng đông và điểm riêng, Enter/Escape trên
nhãn, dừng tour khôi phục trạng thái khám phá, hướng dẫn cảm ứng và thao tác
chạm ở 390/320px; không ghi nhận lỗi JavaScript. Lượt build chạy đồng thời với
Astro check gặp thiếu tệp prerender sinh tự động; chạy lại tuần tự đã qua. Các
kiểm tra sinh mã/build cần chạy tuần tự để tránh tranh chấp artifact local.


Kiểm chứng sau khi tắt danh sách lân cận: `pnpm check` không lỗi/cảnh báo, build
Netlify + Pagefind qua. Trên Edge headless ở 1440/390/320px, hover luôn có
`View dispatches`, chạm vùng nhiều điểm chọn trực tiếp điểm gần cú bấm nhất,
không mở danh sách; không tràn ngang hoặc lỗi JavaScript. Chưa commit/deploy.


Nhãn hover được thu gọn thành tên thành phố + mũi tên nét mảnh. Nền bán trong
suốt cao 28 px, góc bo 3 px và viền rất nhẹ thay cho pill lớn; vùng bấm vẫn cao
44 px. Mũi tên hiện bằng opacity, giữ sẵn khoảng trống để nhãn không đổi chiều
rộng khi hover. Giữ focus bàn phím rõ và `aria-label` đầy đủ; không bật lại chọn
thành phố xung quanh.


Nhãn thu gọn đã qua `pnpm check` và build; Edge headless kiểm tra tại
1440/390/320px, vùng bấm 44px, nhãn trợ năng và Enter chọn trực tiếp đúng thành
phố; không lỗi JavaScript hoặc tràn ngang. Bản local, chưa commit/deploy.


### Nhãn tự né điểm lân cận

`src/lib/globeLabelPlacement.ts` chọn vùng trống bên phải, trái, trên, dưới hoặc
chéo quanh ghim. Toàn bộ vùng bấm 44 px của nhãn phải nằm trong viewport, tránh
các nhãn đã hiện và cách các chấm thành phố khác ít nhất 14 CSS px. Nếu vị trí
cũ vẫn hợp lệ thì giữ hướng đặt nhãn, tránh đổi phía liên tục khi xoay. Không có
vùng an toàn thì ẩn nhãn đó; ghim vẫn chọn trực tiếp được và dải thành phố vẫn
đủ lựa chọn.

Đường dẫn mảnh nối ghim với nhãn, không nhận pointer events. Vùng hit-test của
nhãn dùng đúng tọa độ hộp mới; khoảng nối có vùng hover hẹp để người dùng đưa
chuột từ ghim tới nhãn mà không bị mất nhãn giữa đường. Ghim giữ tọa độ thật,
không bị tách ra hoặc di chuyển. Danh sách chọn thành phố xung quanh tiếp tục
được tắt bằng cờ cấu hình.


Kiểm chứng né nhãn: 54 test qua; check không lỗi/cảnh báo; build Netlify/Pagefind
thành công. Edge headless ở 1440/390/320px xác nhận vùng bấm nhãn Hiroshima,
Kyoto và Tokyo không chạm vùng bảo vệ chấm khác; chấm Kyoto cạnh Hiroshima vẫn
nhận mouse/touch trực tiếp. Danh sách lân cận vẫn tắt, không lỗi JavaScript hoặc
tràn ngang. Chưa commit/deploy.


### Dải thành phố và chiều cao màn hình

Số lượng ghim/bài ở ngoài vùng cuộn để luôn nhìn thấy. Chỉ tên thành phố nằm
trong `.location-scroll`, có nút `Previous cities`/`Next cities` rộng 44px; nút
bị vô hiệu khi đã tới đầu/cuối. Bỏ thanh scrollbar thô, vẫn hỗ trợ vuốt ngang,
trackpad và bàn phím. Focus vào dải rồi dùng Home/End để tới đầu/cuối. Chọn tin
bằng ghim, tour hoặc URL sẽ đưa thành phố tương ứng vào phần dải đang thấy bằng
cuộn ngang riêng, không gọi scrollIntoView cho cả trang. ResizeObserver và bộ
nghe scroll cập nhật nút; rời trang sẽ hủy cả observer lẫn listeners.

Desktop chia dải thành hai cột: số lượng cố định và danh sách có mũi tên. Mobile
đặt số lượng trên danh sách để đủ chỗ cho tên thành phố. Hero dùng ngân sách
`100svh - 232px` (giới hạn 505–680px), dự phòng header và hai hàng điều khiển
cho màn hình laptop. `min-height: min-content` ưu tiên hiện đủ nội dung khi tiêu
đề dài/cỡ chữ lớn. Màn hình rất thấp và mobile tiếp tục cuộn dọc bình thường;
không cắt chữ/ảnh để ép mọi thứ vào một màn hình.


Kiểm chứng dải thành phố: check không lỗi/cảnh báo, build Netlify/Pagefind qua.
Ở zoom mặc định, dải hiện trọn tại 1920×1080, 1536×864, 1366×768, 1280×720 và
1024×768. Trên mobile 390/320px vẫn cuộn dọc bình thường và không tràn ngang trang.
Edge headless xác nhận số lượng không di chuyển khi cuộn tên, nút trước/sau đúng
trạng thái đầu/cuối, Home/End hoạt động, tự hiện thành phố được chọn chỉ cuộn
ngang và cập nhật nút khi đổi bộ lọc; không lỗi JavaScript. Chưa commit/deploy.
