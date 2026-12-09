# AstraPress FE — Kế hoạch triển khai và bàn giao agy

> **For agentic workers:** Dùng `superpowers:executing-plans` nếu skill có sẵn để thực hiện lần lượt; các bước dùng checkbox để theo dõi. Không bắt buộc cài skill mới và không tự tạo thêm agent. Người dùng giao gói phụ cho agy; Codex giữ phần globe và tích hợp.

**Goal:** Hoàn thiện dữ liệu và UX đọc/tìm tin để hỗ trợ một FE nổi bật, nhất quán và có thể demo ổn định.

**Architecture:** Giữ Astro static + server islands, React NewsExplorer, Svelte ReadingToolbar và Three.js. Agy phát triển P0/P1 riêng; Codex hoàn thiện A/B và tích hợp trang chủ sau khi chọn hướng. Metadata địa điểm là contract chung, không suy ra từ chuyên mục.

**Tech Stack:** Astro 7, TypeScript, React 19, Svelte 5, Three.js, GSAP, Tailwind CSS 4, Vitest, Pagefind, pnpm.

**Spec:** [Hướng FE và phạm vi](../specs/2026-12-09-astrapress-fe-direction.md), [bản thử hiện tại](../../GLOBE_LAB.md).

## Ràng buộc chung

- FE là trọng tâm: đúng chức năng phải đi kèm bố cục, typography, màu, hover/focus và mobile chỉn chu.
- Giữ Astro + Three.js + GSAP cùng các React/Svelte islands hiện có.
- Documentation tiếng Việt, Conventional Commits, kiểm tra bằng pnpm.
- Không đoán vị trí tin từ quốc gia của tòa soạn.
- Không khẳng định FPS khi chưa đo thiết bị thật.
- Không chạm file người dùng đang sửa; không xóa `.agents/` hoặc `skills-lock.json` untracked trong workspace gốc.
- Không thêm thư viện UI/motion/state mới cho các tác vụ này. Tests thuần logic cho dữ liệu/URL/preferences; thay đổi spacing/link nhỏ kiểm tra browser, không viết snapshot chỉ lặp lại markup.
- Dùng Node đáp ứng package Astro (`>=22.23.4` ở checkout hiện tại). Không sửa `mise.toml`, không đổi package versions để chữa lỗi môi trường.
- Bản giao này là kế hoạch. P0/P1 chưa được thực hiện trong branch prototype.

## Review Focus

1. Bài nhắc nhiều nước, tên nhà xuất bản có “Vietnam”, hoặc thiếu địa điểm: không tạo pin sai — kiểm tra ở Task 1 và Task 7.
2. Ảnh gốc và fallback đều lỗi: không lặp vô hạn, không vỡ card — Task 2.
3. Storage bị chặn/JSON hỏng, navigation qua ClientRouter: đọc bài vẫn hoạt động — Task 3.
4. URL có page âm, quá lớn, filter lạ; Back/Forward: danh sách và URL nhất quán — Task 4/5.
5. Navigation bị hủy, giảm chuyển động, WebGL lỗi hoặc bfcache: không kẹt loading hoặc để nội dung trống — Task 6/7/8.

## Hiện trạng và phân công

| Gói | Chủ trì | Trạng thái | Phạm vi |
|---|---|---|---|
| Prototype A/B | Codex | Đã qua build/check, 12 tests và 38 browser assertions | `/globe-lab`, Earth shaders, Riddarholmen study, ảnh/credit |
| P0 dữ liệu/địa điểm | agy | Chưa làm | Task 1 |
| P0 đọc/ảnh/theme | agy | Chưa làm | Task 2–3 |
| P1 Newsroom/Category/navigation | agy | Chưa làm | Task 4–6 |
| P2 hero chính thức và Home | Codex | Chờ chốt A/B | Task 7 |
| Nghiệm thu tích hợp | Codex, agy gửi bằng chứng | Chưa làm | Task 8 |

**Không sửa đồng thời cùng checkout.** Repo gốc: `D:\HK7-UIT\SE347-R12`, base khi bắt đầu prototype: `c7324e1`. Prototype ở `C:\Users\homepc\.codex\worktrees\globe-ab\SE347-R12`, branch `codex/globe-ab-prototype`.

Agy tạo branch `codex/agy-newsroom-ux` từ main/base đã kiểm tra trong worktree riêng. Nếu main đã có thay đổi mới, đọc diff trước. Không checkout branch của Codex, không tự merge/cherry-pick cả branch prototype. Khi hoàn tất, gửi branch + commit hashes + kết quả kiểm tra để Codex tích hợp.

### File do Codex giữ

`src/pages/index.astro`, `src/pages/globe-lab.astro`, `src/components/scene3d/*`, `src/styles/globe-lab.css`, `src/lib/globeLabStory.ts`, `public/globe-lab/*`, `astro.config.mjs`, `scripts/build-search.mjs` và các file kế hoạch này.

`scripts/build-search.mjs` đã có sửa Windows trong prototype. Nếu agy gặp `spawnSync pnpm ENOENT`, áp đúng patch nhỏ này hoặc báo lỗi nền; không đổi toàn bộ build system. Agy không sửa file này song song theo cách khác.

### Bản đồ file agy

| File | Vai trò sau sửa |
|---|---|
| `scripts/crawl.mjs`, `scripts/crawl-utils.mjs` | Chuẩn hóa chuyên mục/metadata sau crawl |
| `scripts/editorial-metadata.mjs` (mới) | Quy tắc bảo thủ + override đã kiểm tra |
| `src/data/article-metadata.json` (mới) | Override theo slug, ghi bằng chứng và địa điểm tùy chọn |
| `src/content.config.ts`, `src/lib/news.ts` | Schema và contract dữ liệu chung |
| `src/lib/storyLocation.ts` (mới) | Chỉ xuất location có tọa độ hợp lệ và bằng chứng |
| `src/components/astro/NewsCard.astro` | Link đọc rõ ràng, ảnh fallback |
| `src/lib/imageFallback.ts` (mới) | Handler fallback dùng chung, một lần |
| `src/components/react/NewsExplorer.tsx` | Lọc, pagination, URL, Save/Read |
| `src/lib/newsExplorerState.ts` (mới) | Parse/serialize URL và tính trang |
| `src/components/svelte/ReadingToolbar.svelte` | Khôi phục/lưu preferences, lifecycle |
| `src/lib/readingPreferences.ts` (mới) | Parse/validate dữ liệu preferences |
| `src/pages/article/[slug].astro`, `src/styles/global.css` | Theme đọc đồng bộ bằng CSS variables |
| `src/pages/news/index.astro` | Đưa bộ lọc lên đầu, bố cục tập trung tra cứu |
| `src/pages/category/[slug]/[...page].astro` (mới) | Phân trang tĩnh thay route cũ |
| `src/layouts/BaseLayout.astro`, `src/lib/navigationProgress.ts` (mới) | Navigation nhất quán và tiến trình nhẹ |

## Task 1 — P0: chuyên mục và địa điểm có căn cứ

**Files:** các file dữ liệu ở bảng trên; tests `tests/editorial-metadata.test.mjs`, `tests/story-location.test.mjs`. Giữ extension `.test.mjs` để khớp `vitest.config.mjs` hiện tại.

**Interfaces — cần tạo, chưa tồn tại:**

```ts
type StoryLocation = {
  label: string; countryCode: string;
  lat: number; lon: number;
  precision: 'country' | 'city' | 'landmark';
  evidence: { text: string; sourceUrl: string };
};
// UnifiedArticle thêm location?: StoryLocation; schema cũng optional.
function getVerifiedStoryLocation(article: Pick<UnifiedArticle, 'location'>): StoryLocation | null;
```

`src/data/article-metadata.json` là object keyed by slug, value `{ category?: CategorySlug, location?: StoryLocation }`. Crawler áp override sau chuẩn hóa, trước ghi file. Content layer/read adapter cũng áp cùng override cho archive hiện tại; không bắt buộc chạy lại toàn bộ crawl để thấy sửa. Chưa có override/bằng chứng: location vắng mặt.

- [ ] Đọc `crawlRssFeed` và cấu hình VnExpress ở `scripts/crawl.mjs` trước khi sửa. Phân biệt **desk biên tập** và **địa điểm sự kiện**.
- [ ] Viết test regression: bài Sweden/Thailand nguồn VnExpress không nhận Hanoi; bài Canada và France đã biết không nằm Vietnam; bài thiếu location trả null; tọa độ ngoài `[-90,90]`/`[-180,180]`, NaN và evidence trống bị loại.
- [ ] Thêm metadata cho bài Stockholm đang có: `lat=59.3247`, `lon=18.0646`, precision `landmark`, tên Riddarholmen Church; evidence lấy nguyên excerpt có Stockholm/Riddarholmen và originalUrl của bài. Việc này chỉ chứng minh địa danh được bài nêu, không xác minh độc lập toàn bản tin.
- [ ] Đổi default của feed **VnExpress International News** sang `world`, rồi dùng override để giữ bài thực sự thuộc Vietnam khi đã đọc nội dung. Với business/life/travel: rà từng feed và ghi quyết định; không gán tất cả vào Vietnam vì domain, không regex một từ “Vietnam” rồi coi là đủ bằng chứng.
- [ ] Không tự gán tọa độ cho bài chỉ nhắc quốc gia, trụ sở hãng hoặc nhiều nơi chưa xác định được vai trò. Nếu dùng tâm quốc gia trong tương lai, phải có precision/copy tương ứng; gói này chỉ đưa pin có evidence đã kiểm tra.
- [ ] Chạy `pnpm test -- tests/editorial-metadata.test.mjs tests/story-location.test.mjs` trước/sau triển khai; ban đầu phải bắt được hồi quy, sau sửa pass. Chạy `pnpm check`.
- [ ] Gửi Codex contract/location fixture để tích hợp globe. Không sửa `GEO_SLOTS` trong `index.astro`; đó là Task 7.
- [ ] Đồng bộ handbook chương 06, Conventional Commit `fix(data): separate story locations from publisher desks`.

**Deliverable:** archive hiện tại và lần crawl tiếp theo dùng cùng chính sách; pin thiếu bằng chứng bị loại, không sinh địa điểm để đủ quota.

## Task 2 — P0: đọc bài và ảnh lỗi

**Files:** `NewsCard.astro`, `NewsExplorer.tsx`, `src/lib/imageFallback.ts`, `BaseLayout.astro`; article hero ở `src/pages/article/[slug].astro`.

**Interfaces:** `applyNewsImageFallback(image: HTMLImageElement): void`, `installNewsImageFallback(root: ParentNode): () => void`. Đích cố định `/editorial-covers/fallback-news.svg`, đánh dấu `data-fallback-applied` trước khi đổi src.

- [ ] Đổi `Read →` từ span thành anchor có đúng href `/article/${slug}`. Không dùng click handler giả link hoặc lồng button trong anchor.
- [ ] Card React có **Read story** là hành động đọc; Save vẫn button riêng, giữ key `astrapress_bookmarks` và event `astrapress:bookmarks-changed` để không mất bookmark cũ.
- [ ] Ảnh React gọi handler trực tiếp qua `onError`. Ảnh Astro dùng handler `error` capture trong vùng card/article được đánh dấu; xử lý ảnh đã `complete && naturalWidth===0`; hủy listener khi trang bị thay. Đừng chỉ xử lý image URL null.
- [ ] Nếu fallback cũng lỗi, dừng retry và giữ khung có text thay thế; không tạo loop request. Giữ aspect ratio/width-height để tránh layout nhảy.
- [ ] Browser: chặn một URL ảnh bằng request interception, chặn tiếp fallback, xác nhận không loop và link đọc vẫn hoạt động. Bấm đúng chữ Read ở cả hai loại card; bấm Save không điều hướng.
- [ ] Kiểm tra keyboard Tab/Enter và touch target 44px cho hành động chính ở 390px. Không thay typography toàn site.
- [ ] Cập nhật docs liên quan; commit `fix(ui): make article actions and image fallbacks reliable`.

## Task 3 — P0: theme đọc và preferences

**Files:** `ReadingToolbar.svelte`, `readingPreferences.ts`, article route, `global.css`; test `tests/reading-preferences.test.mjs`.

**Interfaces:**

```ts
type ReadingPreferences = { version: 1; theme: 'light' | 'sepia' | 'dark'; fontSize: number };
function parseReadingPreferences(raw: string | null): ReadingPreferences;
// storage key: astrapress_reading_preferences_v1
// defaults: version=1, theme='light', fontSize=18; clamp size to 15..23.
```

- [ ] Test null, malformed JSON, sai version, theme lạ, fontSize NaN/âm/quá lớn; kết quả hợp lệ hoặc default/clamp.
- [ ] Load preference trước khi effect lưu chạy, tránh default ghi đè giá trị cũ. Bọc get/set localStorage bằng try/catch; storage lỗi không làm toolbar crash.
- [ ] Token theo `data-reading-theme`: `--reading-bg`, `--reading-fg`, `--reading-muted`, `--reading-panel`, `--reading-border`, `--reading-code-bg`. Dùng cho TOC, bảng, inline code, block code và toolbar trong phạm vi trang đọc.
- [ ] Chọn màu có tương phản chữ thường >=4.5:1; kiểm tra riêng ba theme. Không chỉ đổi nền `.reading-surface` rồi bỏ nền sáng hardcode của TOC/toolbar.
- [ ] Browser: chọn Dark + 21px, mở bài khác qua ClientRouter, reload, Back/Forward; preferences giữ nguyên. Storage denied/JSON hỏng vẫn đọc được; bookmark và text-to-speech không bị phá.
- [ ] `pnpm test -- tests/reading-preferences.test.mjs`, `pnpm check`; cập nhật handbook chương 02 hoặc 08. Commit `fix(reading): persist accessible reader preferences`.

## Task 4 — P1: Newsroom tập trung lọc tin, pagination có URL

**Files:** `news/index.astro`, `NewsExplorer.tsx`, `newsExplorerState.ts`; test `tests/news-explorer-state.test.mjs`.

**Interfaces:**

```ts
type ExplorerState = { category: string; source: string; query: string; page: number; saved: boolean };
function parseExplorerState(params: URLSearchParams, sources: string[]): ExplorerState;
function serializeExplorerState(state: ExplorerState): URLSearchParams;
function paginateArticles<T>(items: T[], requestedPage: number, pageSize?: number): {
  items: T[]; page: number; pageCount: number; total: number;
};
// pageSize mặc định 18. URL: category, source, q, page, saved=1.
// Mặc định: all, all, '', 1, false; bỏ giá trị mặc định khỏi URL.
```

- [ ] Test 0/1/18/19 bài; page `-1`, `abc`, `2.5`, cực lớn; filter/source không tồn tại; query có Unicode và ký tự `&`; round-trip URL; page sau lọc còn 0 kết quả. Không dựng nút “trang 0”.
- [ ] Thứ tự Newsroom: masthead ngắn → NewsExplorer → live wire/biên tập bên dưới. Bỏ dải category lặp dưới masthead; category filter nằm tại vùng danh sách. Giữ Lead/Briefs phía dưới trước, chưa chuyển sang Home vì file Home do Codex giữ.
- [ ] Thay visibleCount/Load More bằng pagination 18 bài/trang, Prev/Next + số trang có aria-current. Lọc trước rồi phân trang. Không nhầm `Editorial` là category dữ liệu; nó lọc `kind`.
- [ ] Đọc URL sau mount an toàn hydration. Click trang/filter dùng `pushState`; gõ query debounce 250ms dùng `replaceState`; listener popstate khôi phục state. Đổi filter/query reset trang 1. Guard tránh effect URL ghi đè state vừa đọc khi mount/Back.
- [ ] Saved áp dụng vào cùng tập lọc, clamp trang khi bỏ lưu bài cuối. Không reset bookmarks hoặc đổi storage key.
- [ ] Khi người dùng chuyển trang, focus heading kết quả có `tabindex=-1`; cuộn chỉ tới đầu vùng danh sách, không đầu website. Respect reduced motion. Không cuộn khi chỉ restore URL lúc mount.
- [ ] Category tab ở mobile dùng wrap có chủ đích hoặc cuộn ngang có dấu hiệu rõ; không ép chữ quá nhỏ để nhét một hàng. Source có label, input có label; native select được style nhất quán.
- [ ] Browser ở 390x844: category và source controls xuất hiện trong viewport đầu sau header/masthead; không phải đi qua Lead Story + 4 briefs mới lọc được.
- [ ] Test deep-link `?category=world&page=2`, Back/Forward, filter rồi reload, empty state và Saved. Chạy tests/check; commit `feat(newsroom): add URL-backed filters and pagination`.

## Task 5 — P1: phân trang tĩnh Category

**Files:** thay `src/pages/category/[slug].astro` bằng `src/pages/category/[slug]/[...page].astro`; dùng helper/component pagination nhỏ nếu cần. Update docs route structure.

**Interfaces:** `getStaticPaths({ paginate })` tạo path cho 5 category, pageSize=18. Route trang đầu vẫn `/category/world/`, trang hai `/category/world/2/`. Không thêm `/1/` canonical trùng.

- [ ] Dùng Astro `paginate()` với `params: { slug }`; giữ title/description và tổng số bài của category, không báo 18 là tổng toàn chuyên mục.
- [ ] Không để route cũ gây trùng; mọi liên kết navbar/footer về URL trang đầu vẫn hoạt động.
- [ ] Component Prev/Next là anchor thực, dùng được không JavaScript; `aria-current="page"`; disabled Prev/Next không là anchor vô nghĩa.
- [ ] Kiểm tra category rỗng bằng fixture: hiển thị empty state hoặc policy 404 được ghi rõ, không build fail. URL trang không sinh trả 404; không silent fallback sang technology.
- [ ] `pnpm build`: kiểm tra trang đầu/trang hai tồn tại, không lặp bài giữa hai trang; HTML có canonical đúng và liên kết Prev/Next đúng. Đổi tên file được phản ánh trong `AGENTS.md`/`docs/AGENTS.md` nếu sơ đồ liên quan thay đổi.
- [ ] Commit `feat(categories): generate static paginated archives`.

## Task 6 — P1: navigation và phản hồi chuyển trang

**Files:** `BaseLayout.astro`, `navigationProgress.ts`, CSS phạm vi navigation; phần Newsroom/Category header thuộc agy. `index.astro` thuộc Codex.

**Interfaces:** `installNavigationProgress(): () => void`, idempotent; lớp `.navigation-progress` trong layout, hidden khi nghỉ, không chặn pointer.

- [ ] Thống nhất nhãn **Search** cho cùng đích `/search`. Giữ nav chính; bỏ các bản sao trong đầu Newsroom/Category. Không xóa filter chuyên mục vì đó là thao tác danh sách, không đồng nghĩa nav toàn site.
- [ ] Thanh tiến trình 2px chỉ hiện sau ~150ms nếu chuyển trang chưa xong; start tại `astro:before-preparation`, kết thúc/reset tại `astro:page-load`. Reset khi navigation bị thay thế/không xảy ra swap; timeout bảo vệ 10s không giả báo nội dung đã tải thành công.
- [ ] Listener cài một lần, cleanup đúng vòng đời. Nếu không có View Transitions, trình duyệt vẫn chuyển trang bình thường. Reduced motion dùng trạng thái tĩnh, không animation vô hạn.
- [ ] Browser: chuyển trang nhanh không nháy spinner; mạng chậm thấy tiến trình; bấm liên tiếp, Back/Forward và lỗi tải không để thanh mắc kẹt. Tab ring không nằm dưới sticky header.
- [ ] Gửi Codex danh sách Search/section bị lặp trên Home để xử lý ở Task 7; không tự sửa Home.
- [ ] Commit `fix(navigation): simplify routes and show nonblocking progress`.

## Task 7 — P2: Codex hoàn thiện hero và ghép Home

**Owner:** Codex. **Depends on:** người dùng chọn A/B; Task 1 contract; Task 2 handler ảnh. Agy không triển khai task này.

**Files:** `index.astro`, `scene3d/*`, CSS hero; có thể tách hero thành `components/astro/GlobeHero.astro` để không làm index phình thêm. Tên mới chỉ tạo khi tích hợp thật.

- [ ] Chốt A/B qua bản thử thật; nếu chọn B, đánh giá có cần thay mô hình diễn giải bằng model chất lượng cao. Model ngoài cần license/credit/dung lượng rõ, không hứa có model đẹp chỉ nhờ định dạng `.glb`.
- [ ] Thay `GEO_SLOTS` bằng `getVerifiedStoryLocation()`. Chỉ bài có location hợp lệ xuất hiện trên globe; danh sách tin còn lại vẫn ở Newsroom. Không nhân bản hoặc gán pin giả để đủ 12.
- [ ] Nếu không có tin đủ điều kiện, hiện globe + empty state có link Newsroom; không gắn bài bất kỳ vào Stockholm. Nhiều tin cùng vị trí được nhóm, không z-fighting.
- [ ] Dùng chung core A/B đã chọn; bỏ UI so sánh khỏi hero production. Cả hero/cột tin cùng hệ màu tối; phần bài bên dưới nền giấy, đường chuyển tiếp dứt khoát.
- [ ] Thiết kế chuyển từ toàn cầu → địa điểm → nội dung: ưu tiên phản hồi người dùng, không scroll-jacking. Bản B không đặt một công trình khổng lồ lên mặt cầu như đồ chơi.
- [ ] Đổi “Today's Dispatches” thành “Featured Dispatches” trừ khi thực sự lọc ngày; heading rộng và thẳng hàng với lưới. Giảm Search lặp. Cân nhắc đưa Lead/Briefs từ Newsroom về Home nhưng tránh trùng cùng bài trong ba khối.
- [ ] Tích hợp vòng đời `astro:page-load`/`astro:before-swap`, dispose đúng; thử Home → Article → Back ít nhất 10 lần. Không rò WebGL contexts/RAF/listeners; fallback vẫn đọc được.
- [ ] Mở rộng test từ prototype: 320/390/768/1024/1440, touch/keyboard, reduced motion, mất texture/context, theme đọc và chuyển route. Không suy diễn hiệu năng từ screenshot.
- [ ] Cập nhật handbook chương 05 và kịch bản demo chương 09. Commit theo phần UI/core/data integration để rollback riêng được.

## Task 8 — Nghiệm thu tích hợp và bàn giao

**Owner:** Codex. Agy cung cấp kết quả từng task, không tự merge main/deploy.

- [ ] Agy gửi danh sách commit/file, test đã chạy, ảnh 1440 và 390, giới hạn còn lại, contract thay đổi. Không chỉ gửi “done”.
- [ ] Codex review diff, nhận các commit P0/P1 theo thứ tự; giải quyết `BaseLayout/global.css/docs` có chủ đích. Không copy ghi đè toàn bộ folder từ hai branch.
- [ ] Chạy `pnpm test`, `pnpm check`, `pnpm build` sau tích hợp. Kết quả phải là code mới nhất; ghi warning bundle riêng, không gọi warning là test fail.
- [ ] Browser hành trình: Home → chọn tin đúng vị trí → Read → theme/Save → Newsroom Saved → filter/page2 → refresh → Back → Category page2 → Search.
- [ ] Kiểm tra ảnh request lỗi, storage denied, no WebGL, reduced motion, no JS trên Category/Article. Kiểm tra `/globe-lab` không nằm sitemap/search index nếu còn giữ làm lab.
- [ ] Đo thực tế máy demo: thời gian tải/transfer JS+texture, frame time khi xoay, idle/offscreen, context count qua navigation. Ghi thiết bị/trình duyệt/viewport/DPR. Mobile thật nếu có; nếu không, ghi “chưa đo mobile hardware”.
- [ ] Chuẩn bị demo 60–90 giây: mở hero → chọn địa điểm → đọc/lưu → lọc/pagination → quay lại. Chỉ dùng số đo thật trong phần giới thiệu năng lực Astra/FE.
- [ ] Viết báo cáo ngắn: thay đổi, bằng chứng, giới hạn, ảnh/video, cách chạy. Deploy/merge chỉ ở bước riêng theo yêu cầu người dùng.

## Thứ tự và điều kiện dừng

```text
Codex: prototype A/B → nghiệm thu → người dùng chọn → Task 7 → Task 8
agy:   Task 1 → Task 2 → Task 3 → Task 4 → Task 5 → Task 6 ───────┘
```

Task 2/3 có thể làm trước Task 1 nếu cần, nhưng **không cùng lúc sửa một file**. Agy nên giao commit sau mỗi task để Codex ghép dần. Nếu thấy cần đổi contract, sửa file do Codex giữ, cài thêm dependency hoặc đổi route khác, ghi rõ lý do và gửi đề xuất trước khi làm phần đó; vẫn tiếp tục các phần độc lập đã được giao.

## Prompt có thể gửi nguyên cho agy

```text
Bạn phụ trách P0/P1 của AstraPress để hỗ trợ nâng cấp FE. Đọc AGENTS.md
và docs/AGENTS.md của repo D:\HK7-UIT\SE347-R12 trước.

Đọc kế hoạch đầy đủ tại:
C:\Users\homepc\.codex\worktrees\globe-ab\SE347-R12\docs\superpowers\plans\2026-12-09-astrapress-fe-handoff.md
Đọc spec được link trong kế hoạch và GLOBE_LAB.md để hiểu phần Codex đang làm.

Thực hiện Task 1–6 trong branch/worktree riêng codex/agy-newsroom-ux.
Giữ Astro/React/Svelte hiện có, UI theo bản sắc báo chí; không cài thêm
design framework. Ưu tiên dữ liệu đúng, Read/Save, ảnh fallback, theme đọc,
Newsroom mobile, pagination/URL, navigation/loading.

Không sửa src/pages/index.astro, src/components/scene3d/*,
src/pages/globe-lab.astro, src/styles/globe-lab.css, src/lib/globeLabStory.ts,
public/globe-lab/*, astro.config.mjs, scripts/build-search.mjs.
Đó là phần Codex giữ. Không xóa các skill untracked trong repo gốc.

Theo đúng contract trong kế hoạch, test các trường hợp lỗi được nêu,
kiểm tra browser 1440/390 và build. Mỗi task một Conventional Commit.
Docs tiếng Việt. Không chạy crawl toàn bộ làm đổi hàng loạt bài nếu chưa cần.
Không tự merge main/deploy. Bàn giao branch, commit hashes, file thay đổi,
kết quả pnpm test/check/build, ảnh chụp và các giới hạn còn lại.
```
