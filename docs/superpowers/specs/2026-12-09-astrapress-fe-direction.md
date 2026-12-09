# AstraPress — Hướng FE và phạm vi nâng cấp

## Mục tiêu đã xác nhận

FE là trọng tâm của đồ án: trang đầu cần gây ấn tượng, tương tác có chiều sâu, và chất lượng được duy trì tới Newsroom/trang đọc. Người dùng đã cho phép dựng bản thử A/B trước và yêu cầu kế hoạch chi tiết để giao agy phụ.

Giữ Astro + Three.js + GSAP cùng các React/Svelte islands hiện có. Không đổi sang R3F hoặc Spline chỉ vì demo tham chiếu. Giữ nền giấy cho nội dung đọc; vùng globe dùng nền tối, ánh sáng có chủ đích và điều khiển gọn. Không đoán vị trí tin từ quốc gia của tòa soạn. Không khẳng định FPS khi chưa đo thiết bị thật.

## Những gì đã làm trong bản thử

Đọc [GLOBE_LAB.md](../../GLOBE_LAB.md). `/globe-lab` là route độc lập, có A (Earth) và B (Earth + architectural study). B vẫn là mô hình diễn giải bằng code, chưa phải model khảo sát chuẩn. Dữ liệu Stockholm được khớp theo nội dung bài cụ thể. Nút A/B và vùng giải thích dành cho bản thử.

**Chưa chốt:** chọn A hay B để đưa vào trang chủ; mức hoàn thiện công trình bằng model ngoài; các chuyển cảnh cuộn của bản chính thức. Không coi sự đồng ý làm prototype là đồng ý đưa B vào production.

## Các phương án đã cân nhắc

1. Globe dữ liệu tối giản: rõ tin, ít tài nguyên, nhưng có nguy cơ thiếu dấu ấn.
2. Trái Đất điện ảnh: tập trung vào bề mặt, chiều sâu, camera và địa lý.
3. Trái Đất + kiến trúc chọn lọc: tăng khả năng khám phá nhưng cần kiểm chứng lợi ích thị giác và hiệu năng.

Quyết định hiện tại: so A/B trực tiếp trên cùng lõi, chưa mở rộng hàng loạt landmark. Giảng viên cần thấy trải nghiệm hoạt động thật, không chỉ một hình đẹp hoặc các con số kỹ thuật không có chứng cứ.

## Công việc đã có căn cứ để giao agy

- Tách ngữ nghĩa chuyên mục khỏi tọa độ. Sửa các gán nhầm đã biết, có metadata địa điểm tùy chọn và bằng chứng; thiếu bằng chứng thì không đặt pin.
- Link `Read` hoạt động, Save độc lập; ảnh lỗi có fallback một lần.
- Theme đọc áp dụng đồng bộ cho nội dung, TOC, bảng, code, toolbar; lưu theme/cỡ chữ và chịu được storage lỗi.
- Newsroom đưa bộ lọc lên gần đầu, giảm điều hướng lặp. Pagination có trạng thái URL/Back/Forward và phân trang tĩnh cho Category.
- Loading/chuyển trang phản hồi nhẹ, không chặn toàn trang, tôn trọng reduced motion.
- Documentation tiếng Việt, Conventional Commits, kiểm tra bằng pnpm.

## Quyền sửa file và tích hợp

Agy làm dữ liệu, card, reading, Newsroom, Category và thanh tiến trình dùng chung. Codex giữ `src/pages/index.astro`, `src/pages/globe-lab.astro`, `src/components/scene3d/*`, `src/styles/globe-lab.css`, `public/globe-lab/*`, và quyết định ghép hero. Agy không ghi lại CSS toàn site hoặc tự đổi hệ font/màu.

Các contract mới trong kế hoạch bàn giao là **đề xuất triển khai cụ thể**, không phải API đã tồn tại. Hoàn thành P0/P1 không đồng nghĩa trang chủ cũ đã hết lỗi GEO_SLOTS; Codex phải thực hiện bước tích hợp.

## Điều kiện hoàn thành

- Các trường hợp sai Stockholm/Hà Nội, Read không hoạt động, ảnh hỏng, theme reset có bằng chứng sửa đúng.
- Desktop 1440/1024, tablet 768, mobile 390/320 không tràn ngang hoặc che nút; lọc tin dùng bàn phím được.
- `pnpm test`, `pnpm check`, `pnpm build` qua; Pagefind sinh index; báo rõ lỗi nền nếu có.
- Có ảnh chụp A/B và UI sau sửa, ghi rõ môi trường kiểm tra. Không lấy FPS của headless SwiftShader làm FPS thiết bị người dùng.
- Chỉ ghép hero mới sau khi chọn phương án thị giác. Không deploy hoặc merge tự động trong gói phụ của agy.
