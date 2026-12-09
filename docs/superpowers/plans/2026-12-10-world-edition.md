# World Edition — triển khai trang nhất

**Mục tiêu:** ngay khung hình đầu đã có bản tin Tokyo; một nhịp từ pin sang ảnh liên kết địa lý với nội dung báo. Mốc trước redesign: `c829678`.

- [x] Hero (`CinematicGlobe.astro`, `CinematicGlobe.ts`, `cinematic-globe.css`): HTML đọc được ngay; khóa chiều cao desktop, khung nhìn trọn quả địa cầu, đổi điểm bằng flight tween `easeInOutCubic`, kéo lọc mượt `k = 6.5` kèm quán tính, click/hover trực tiếp chấm pin và tên thành phố, vòng tải quỹ đạo + nạp mây tuần tự, giữ trạng thái khi Back (`?dispatch=`), nối ảnh theo slug, hỗ trợ giảm chuyển động và thiết bị nhỏ.
- [x] Trang nhất (`index.astro`): một bài dẫn, hai bài phụ, dải tin vắn; chọn từ phần kho còn lại sau khi loại mọi bài trên globe.
- [x] Trang đọc (`article/[slug].astro`, `ReadingToolbar.svelte`): sapo và byline đứng trước công cụ. Gộp ảnh và đoạn mở trùng khi dựng trang, bảo toàn credit, liên kết và nội dung khác.
- [x] Newsroom: một listener xử lý lỗi ảnh, Tech Wire phân biệt tin từ Hacker News với bản lưu.
- [x] Nghiệm thu: `pnpm test` (36/36), `pnpm check` (0 lỗi), `pnpm build` (215 trang + Pagefind 194 trang), kiểm tra HTML build và nghiệm thu tương tác thực tế trên trình duyệt desktop (kéo xoay, chọn điểm, tải ban đầu). Đã sẵn sàng commit trên nhánh `codex/globe-ab-prototype`.
