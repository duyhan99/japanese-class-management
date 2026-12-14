# Hệ thống UI hiện tại — Haku (quản lý lớp tiếng Nhật)

Tài liệu mô tả **UI đang chạy** (tính tới 10/12/2026) để lấy ý tưởng thiết kế lại. Chỉ mô tả hiện trạng, không phải quyết định thiết kế mới. Nguồn: `src/app/globals.css`, `src/components/ui/styles.ts`, `src/components/shared/*`, `src/app/**/page.tsx`.

## 1. Nhận diện

- Tên thiết kế: **"Aqua Splash × Sticker"**. Tông ấm, sáng, hơi "dễ thương": nền giấy washi, chữ mực sumi, tím lavender `#5057e0` làm màu hành động, tím xanh nhạt (periwinkle) `#b9c4f8` làm điểm nhấn (đổi từ teal sang xanh biển ngày 10/12/2026, rồi sang lavender ngày 11/12/2026 theo ảnh tham khảo kiểu kính mờ pastel).
- Linh vật **Mochi** (chú mèo nhỏ) và logo **Haku** (mèo trên nhãn dán màu kem). Phong cảnh Nhật phẳng (núi Phú Sĩ, mặt trời, mây, cổng torii; banner đổi cảnh theo **bốn mùa Việt Nam**: xuân tháng 2–4 hoa anh đào, hè 5–7 trời xanh có pháo hoa, thu 8–10 lá phong đỏ, đông 11–1 tuyết) chỉ dùng ở vài chỗ: đăng nhập, lời chào trang tổng quan, thẻ "buổi học tiếp theo".
- Phong cách "sticker": huy hiệu và biểu tượng có viền trắng dày 3px + bóng nhẹ, hơi nghiêng.
- Mỗi tiêu đề trang có một **từ tiếng Nhật nhỏ phía trên** (eyebrow), mỗi mục điều hướng có thêm nhãn Nhật (概要, 生徒, 予定…).
- Giao diện tiếng Việt, ngày dd/MM/yyyy, giờ 24h, tiền VND.

## 2. Design tokens

### Màu
| Token | Giá trị | Dùng cho |
|---|---|---|
| `--background` | `#f7f6f2` | nền trang (giấy washi) |
| `--foreground` | `#1b2328` | chữ chính |
| `--muted-foreground` | `#55606a` | chữ phụ, gợi ý |
| `--card` | `#ffffff` | nền thẻ |
| `--border` / `--input` | `#e2dfd6` / `#c9d3d6` | viền thẻ / viền ô nhập |
| `--brand` | `#b9c4f8` | periwinkle: nền hero, huy hiệu, điểm nhấn |
| `--brand-ink` | `#1f2466` | chữ trên nền periwinkle |
| `--brand-soft` | `#eef0fe` | nền nhạt (tag, hàng được chọn) |
| `--primary` / hover | `#5057e0` / `#4046c4` | nút chính, liên kết, focus |
| success | `#ddf1e8` / chữ `#1e5b43` | trạng thái tốt |
| warning | `#fff0d4` / `#774700` | cảnh báo, sắp hạn |
| danger | `#fbe3de` / `#8a2a1b` (viền `#e8b4aa`) | lỗi, xoá |
| neutral | `#eceff2` / `#3b4852` | trạng thái trung tính |
| `--accent-torii` | `#d2452f` | chỉ trang trí (cổng torii, dấu 学) |
| tip | nền `#fffbf2`, viền `#f1e3be` | khung mẹo |
| class tones | aqua, vàng `#f2c66d`, xanh trời, hồng | màu nhận diện từng lớp/avatar |

Quy tắc: không dùng màu một mình để truyền đạt trạng thái; huy hiệu luôn có chữ + ký hiệu.

### Hình khối
- Bo góc: control 12px, row 14px, **card 20px**, hero 24–26px, khung đăng nhập 24px, huy hiệu/chip dạng viên thuốc.
- **Soft UI (12/12/2026):** bóng đổ nhiều lớp pha tím lavender thay cho bóng xám. `--shadow-soft` (thẻ), `--shadow-soft-sm` (nút phụ, nút icon, chip), `--shadow-btn` (nút chính: viền sáng bên trong + bóng tím), `--shadow-inset` (ô nhập, lõm nhẹ) cùng vòng sáng 4px khi focus; `--shadow-lift` khi rê chuột lên thẻ bấm được. Viền vẫn giữ để đủ độ tương phản; bóng chỉ thêm chiều sâu.
- Bóng: `sticker` (viền trắng 3px + bóng 2px), `lift` (thẻ hover), `float` (panel nổi như chuông), `form` (thẻ đăng nhập).
- Khoảng cách: thẻ `p-5` (mobile) / `p-6` (md), lưới thẻ `gap-4`, danh sách `gap-3`.

### Chữ
- Sans: kiểu Notion, `ui-sans-serif` → Apple/SF → Segoe UI → Roboto → Hiragino → Noto JP. Chữ Nhật: Hiragino / Yu Gothic / Noto Sans JP (`font-jp`).
- Thang: H1 trang 1.75–2rem đậm; tiêu đề thẻ `text-lg` đậm; chữ thân 15–16px, line-height 1.6; gợi ý 13px; số dùng `tabular-nums`.

### Chuyển động
Chỉ `transform`/`opacity`, 150–300ms, tắt hết khi `prefers-reduced-motion`.
- `rise`: nội dung trang xuất hiện lần lượt (`.page-stack > *`, `.stagger > *`, cách nhau 40ms).
- `bob`/`drift` (Mochi, mây), `shimmer` (skeleton), `drop`, `stamp` (dấu đã đóng), `draw`, `wave` (Mochi vẫy tay), thanh tiến độ chạy đầy.
- Ô mật khẩu: Mochi che mắt khi focus.
- Chuyển cảnh lịch (Danh sách/Tuần/Tháng, trước/sau): xem `NavTransition` bên dưới.

### Khả năng truy cập
Vùng chạm tối thiểu 44px (nút, chip, ô nhập). Focus rõ 2px màu primary. Có skip-link, nhãn `aria-*` cho form (`Field`). CSP có nonce, nên **không dùng style inline**: hoạt hình và thanh tiến độ dựa vào class/SVG.

## 3. Bộ class dùng chung (`ui.*` trong `src/components/ui/styles.ts`)

- **Nút** (cao 44px, bo 12px, chữ 15px đậm, nhấn thu nhỏ 0.97): `btnPrimary` (xanh biển đặc), `btnSecondary` (viền), `btnSoft` (nền xanh nhạt), `btnDanger`, `btnIcon`.
- **Ô nhập**: `input` (cao 44px), `label`, `hint`.
- **Thẻ**: `card` (trắng, viền, bo 20px), `cardBody` (padding + gap), `cardLink` (nâng lên khi hover), `cardTip`, `cardBrand` (nền aqua), `cardDashed` (trống), `cardDanger`, `cardTitle`, `row`, `summary` (cho `<details>`).
- **Chip lọc**: `chip` / `chipActive` (viên thuốc 44px; chip đang chọn nền đen chữ trắng).
- **Khác**: `sticker`, `eyebrowJa`, `alertError`, `alertSuccess`; `classToneBg` / `classToneBlock` (màu theo lớp).

## 4. Thành phần dùng chung (`src/components/shared/`)

| Thành phần | Mô tả |
|---|---|
| `PageHeader` | Eyebrow (từ Nhật) → H1 → mô tả → nút quay lại + vùng nút hành động. Dùng ở mọi trang cô. |
| `StudentHeader` | Eyebrow (ngày hoặc lời chào Nhật) + H1 ("Chào Mai さん"), góc phải có chuông + avatar link tới `/s/account`. |
| `TeacherNav` | Thanh bên (desktop) / thanh trên + menu (mobile). 9 mục, mỗi mục icon + nhãn Việt + nhãn Nhật. Chuông cạnh logo. |
| `StudentTabBar` | Thanh tab đáy cho học viên: Trang chủ, Lịch, Lớp học, Tài liệu, Bài tập. |
| `AuthShell` | Cảnh phong cảnh nền `#BFE4EF`, bên trái logo + chữ Nhật lớn + lời chào, bên phải thẻ form trắng nổi có Mochi ở mép. Xếp dọc trên điện thoại. |
| `Badge` / `StatusBadge` | Huy hiệu viên thuốc có viền sticker; tone: success, danger, warning, neutral, brand. |
| `StickerIcon` | Ô icon nghiêng nhẹ; tone: brand, sky, cream, pink, mint, danger. |
| `Avatar` | Cỡ sm/md/lg/xl; ảnh hoặc chữ cái đầu trên nền tone. |
| `ProgressBar` | Thanh SVG (đã thu / phải thu). |
| `EmptyState` | Mochi + một câu + bước tiếp theo; bản `compact` và `mood="happy"`. |
| `Field` / `FormMessage` / `PasswordInput` | Nhãn + gợi ý + lỗi gắn aria; hiện/ẩn mật khẩu. |
| `Icon` | Icon nét 24×24, nét 2px: home, students, student, calendar, book, wallet, inbox, bell, pin, clock, plus, download, upload, search, check, chevron*, menu, close, arrowLeft/Right, lock, key, logout, pencil, file, video, link, map, shield, users, info, trash, filter. |
| `Mochi` / `Scene` / `BrandLogo` | Linh vật (biến thể vẫy tay, đang xem…), phong cảnh SVG, logo Haku. |
| `PageSkeleton` | Khung chờ shimmer. |
| `NotificationBell` | Chuông + số đỏ; bấm mở panel nổi (`w-96`, portal, kiểu Facebook) 8 thông báo mới nhất, có "Xem tất cả". |

### Chế độ sáng / tối (13-Dec-2026)

- Một **công tắc kiểu iOS** "Chế độ tối" (rãnh 51×31, núm tròn trượt 200 ms, rãnh màu chính khi bật, núm dùng token `--knob`) nằm trong menu avatar (cô và học viên), ngay trên "Đăng xuất", với biểu tượng mặt trời/mặt trăng. Chưa chọn gì thì theo thiết bị (`prefers-color-scheme`) và công tắc hiện theme đang dùng; có dòng "Đang theo thiết bị của bạn". Gạt là lưu lựa chọn rõ ràng; nút **Theo thiết bị** quay về tự động. `role="menuitemcheckbox"` + `aria-checked`.
- Lưu bằng cookie `haku-theme` (`light` | `dark`; không có cookie = tự động). Root layout đọc cookie và đặt `data-theme` trên `<html>` ngay từ máy chủ: không script, không nháy màu khi tải trang, không cần đổi CSP. Logic ở `src/lib/theme.ts` (`parseTheme`, `applyTheme`).
- Mọi màu là token trong `globals.css`. Bộ token tối nằm **hai lần**: `:root[data-theme='dark']` và `@media (prefers-color-scheme: dark) { :root:not([data-theme='light']) }`; hai khối phải giống hệt nhau.
- Nền `#070914` (xanh đen sâu), thẻ `#192039` (bậc sáng hơn nền, pha xanh tím), viền `#353e66`, ô nhập `#4f5a8e`, chữ `#f4f6ff` (14,9:1 trên thẻ), chữ phụ `#b3bbd9` (8,4:1); màu chính tím sáng `#9ba2ff` với chữ tối `#0a0d2c` (8,1:1) — chỉnh 14-Dec-2026 vì bản đầu nền, thẻ và viền quá gần nhau (nút và liên kết đều dùng token nên tự đảo). Màu trạng thái (thành công, cảnh báo, nguy hiểm, trung tính) và màu lớp có bản tối riêng, vẫn dùng chữ sáng trên nền tối.
- Màu từng là hằng số được đổi thành token: kính mờ của banner (`--glass`), vệt sáng skeleton (`--shimmer`), dải trên màn đăng nhập điện thoại (`--auth-top-*`), màu bóng đổ (`--sh-a`, `--sh-b`: bóng đen trong chế độ tối), viền "sticker" (`--card`).
- Cảnh trang trí (banner bốn mùa, trang đăng nhập) tối đi bằng `filter: var(--scene-filter)` (`brightness(.66) saturate(1.35) contrast(1.06)`: sáng hơn và đậm màu hơn để không bị xám đục) thay vì vẽ lại.
- Mã QR học phí giữ nền **trắng** (bắt buộc để ứng dụng ngân hàng quét được). Huy hiệu số thông báo dùng `text-card` chứ không `text-white`.

### Chuyển cảnh lịch (`NavTransition`, `src/components/shared/nav-transition.tsx`)

Đổi **Danh sách / Tuần / Tháng** và bấm mũi tên trước/sau là điều hướng máy chủ mất vài trăm mili giây (Singapore). Để không bị "giật":

- `NavTransition` (không render phần tử nào, nên không đổi bố cục) bọc nút chuyển và vùng nội dung; `NavLink` điều hướng trong `startTransition`.
- `SegmentedNav`: viên thuốc màu chính trượt sang mục vừa bấm **ngay lập tức** (200 ms), trước khi trang tải xong.
- `NavContent viewKey=…`: trong lúc tải, nội dung cũ mờ còn 60% và `aria-busy`; khi tới nơi, `viewKey` mới tạo phần tử mới và chạy hiệu ứng vào: hiện dần + nhích lên (`rise`), còn mũi tên sau/trước thì trượt vào từ bên phải/trái (`slide-next` / `slide-prev`, 20 px). Chỉ dùng transform/opacity; tắt khi `prefers-reduced-motion`.
- `TabNav` (`src/components/shared/tab-nav.tsx`, B3 14-Dec-2026): các phần của trang chi tiết của cô, mỗi phần một `?tab=`. Là danh sách liên kết (`aria-current="page"`), cao 44 px, cuộn ngang trên điện thoại hẹp, dùng `NavLink` + `NavContent` nên chuyển tab mượt như lịch. `parseTab` (`src/lib/tabs.ts`): tab lạ hoặc thiếu thì về tab mặc định, không lỗi. Trang vẫn một `Promise.all`; chỉ render phần của tab đang chọn. Đã áp dụng cho `/t/assignments/[id]` (Bài nộp · Đề bài · Cài đặt; bài nháp mở ở Đề bài) và `/t/classes/[id]` (Học viên · Lịch học · Thông tin; thẻ đầu và `ClassStepper` luôn hiện) và `/t/students/[id]` (Hồ sơ · Lớp học · Tài khoản; hồ sơ đã xoá dữ liệu chỉ còn Lớp học và không hiện thanh tab).
- Dùng ở lịch của cô (`/t/schedule`) và của học viên (`/s/schedule`).

### Chọn ngày và giờ (`DateInput`, `TimeInput`)

- Thay cho ô ngày/giờ gốc của trình duyệt (13/12/2026), dùng ở mọi form có ngày hoặc giờ. Cùng props như `<input>` (`id`, `name`, `aria-*`, `defaultValue`, `min`, `max`, `step`) và một ô ẩn gửi `yyyy-MM-dd` / `HH:mm`, nên server action không đổi.
- Bấm ô mở **tấm chọn** (`<dialog>` gốc): trên điện thoại là bottom sheet có thanh kéo, từ `sm` trở lên là thẻ nhỏ ở giữa. Dùng chung nhịp 150–250 ms với hộp thoại; Esc chỉ đóng tấm chọn, không đóng hộp thoại chứa nó.
- **Ngày:** tiêu đề "Tháng M năm Y" giữa hai nút tròn trước/sau, hàng T2…CN, lưới ngày 48 px; hôm nay có viền và nhãn "Hôm nay", ngày đã chọn là khối tím có bóng; ngày ngoài `min`/`max` bị mờ và không chọn được. Bàn phím: mũi tên đổi ngày, PageUp/PageDown đổi tháng. Nút **Xong** (và **Xoá** nếu ô không bắt buộc).
- **Giờ:** lưới 24 giờ và lưới phút (bước theo `step`, mặc định 5 phút), phút chỉ chọn được sau khi chọn giờ.
- Lịch dạy, ngày sinh, hạn nộp, ngày đóng học phí… đều dùng bộ này. Chỗ còn `type="month"` (nếu có) chưa đổi.

### Xác nhận (`ConfirmForm`)

- Thay cho hộp `confirm()` mặc định của trình duyệt (12/12/2026). `<ConfirmForm message="…">` là một `<form>`: bấm gửi thì mở hộp thoại **Xác nhận** (tiêu đề, nội dung, nút **Huỷ** và **Đồng ý**), bấm Đồng ý mới gửi form, đúng nút đã bấm. Không có `message` thì là form thường.
- Nút Đồng ý đỏ (`tone="danger"`, mặc định) cho thao tác xoá/huỷ/không hoàn tác; `tone="neutral"` (tím) cho việc không phá huỷ (đóng bài tập, công bố điểm, cho nộp lại). Focus mở đầu ở **Huỷ**; Esc hoặc bấm ra ngoài là huỷ và chỉ đóng hộp xác nhận.
- ESLint chặn `window.confirm/alert/prompt`.

### Hộp thoại (modal)

- Thành phần `Dialog` / `DialogButton` (`src/components/ui/dialog.tsx`) dùng thẻ `<dialog>` của trình duyệt (tự giữ focus, Esc, khoá nền).
- Mở: nền mờ hiện dần và hộp phóng từ 95% lên 100% trong 200ms. Đóng: 150ms. Máy bật giảm chuyển động thì không có hiệu ứng.
- Các trang "Thêm học viên / lớp / địa điểm / tài liệu / bài tập" mở dạng hộp thoại ngay trên danh sách (route chặn `@modal`); mở thẳng địa chỉ thì vẫn là trang đầy đủ.
- Các form nhỏ trước đây xổ ra bằng `<details>` (học phí: thêm khoản, hạn đóng, tài khoản nhận học phí; huỷ hàng loạt buổi học; thêm lịch cố định; thêm buổi học) nay cũng mở bằng hộp thoại.

## 5. Bố cục

- **Cô (`/t/*`)**: desktop = thanh bên trái rộng ~15.5rem (khung viền: logo + chuông, danh sách mục, khối tài khoản có avatar, "Đổi mật khẩu", "Đăng xuất"), nội dung bên phải. Điện thoại = thanh trên + nút menu, nội dung xếp dọc.
- **Học viên (`/s/*`)**: không có thanh bên. Tiêu đề `StudentHeader` ở trên, nội dung giữa (1 cột; `md:` 2 cột), **tab bar cố định dưới đáy**. Thiết kế ưu tiên điện thoại.
- **Xác thực**: toàn màn hình `AuthShell`.
- Mẫu lặp lại: `PageHeader` → các khối `ui.card` → lưới thẻ `sm:grid-cols-2 lg:grid-cols-3` (danh sách của cô) hoặc `md:grid-cols-2` (học viên). Form dài đặt trong thẻ `max-w-3xl`, hoặc hai cột `flex-[3_1_460px]` + `flex-[2_1_280px]` (form + khung phụ).

## 6. Từng trang

Chú thích: **[Cô]** = giáo viên, **[HV]** = học viên.

### Công khai và đăng nhập
| Đường dẫn | Nội dung |
|---|---|
| `/` | Không có giao diện: chuyển hướng tới đăng nhập, đổi mật khẩu, hoặc trang chủ theo vai trò. |
| `/login` | `AuthShell` chia đôi (mẫu 12/12/2026): **trái** là tranh xuân `LoginScene` (trời nhạt, mặt trời hồng đào, Phú Sĩ, torii, cây và cành hoa anh đào, đá bậc, cánh hoa rơi, Mochi vẫy tay) với logo + "HAKU" + khẩu hiệu, chữ ようこそ lớn và "Chào mừng bạn đến với Haku"; **phải** là nền sáng với thẻ form (tiêu đề "Đăng nhập" + mô tả, email, mật khẩu có nút hiện/ẩn, nút chính, dòng "Quên mật khẩu…" có icon `chat`, liên kết riêng tư), Mochi ló trên mép thẻ và che mắt khi nhập mật khẩu. Điện thoại: tranh thành dải cao 460px phía trên form. |
| `/change-password` | Cùng `AuthShell`; form mật khẩu mới (bắt buộc ở lần đăng nhập đầu). |
| `/privacy` | Trang chữ thuần: tiêu đề + các mục `h2` (dữ liệu thu thập, quyền…), nút về trang chủ. |

### Học viên `/s/*`
| Đường dẫn | Nội dung chính |
|---|---|
| `/s` Trang chủ | `StudentHeader` (lời chào Nhật theo buổi + tên, chuông, avatar mở menu). Thẻ **buổi học tiếp theo** (chip "Buổi học tiếp theo" + "Còn N ngày", giờ lớn, ngày, lớp, nơi/bản đồ, "Xem lịch học" và "Vào lớp online" khi sắp tới hoặc "Xem lớp học"); từ `lg` cảnh phong cảnh nằm bên phải, dưới `lg` là dải ở đáy thẻ. Thẻ **Các buổi sau** (4 buổi, mỗi dòng bấm được, chip chủ đề từ `sm`). Cột phải: thẻ **Lớp học đang tham gia** (lưới 2 cột, mỗi lớp có thanh "Đã học x/y buổi" tính từ các buổi không bị huỷ trong ±180 ngày và trong thời gian ghi danh) và thẻ **Bài tập & Tài liệu** (số bài cần nộp + hạn gần nhất, số tài liệu + tài liệu mới nhất). |
| `/s/schedule` | Nút **Danh sách / Tuần / Tháng** (`?view=list\|week\|month&date=`). Danh sách: buổi sắp tới theo ngày (2 cột ở `lg`), `details` cho các buổi đã qua. Tuần: `WeekGrid` (chỉ từ `md` trở lên; điện thoại dùng các thẻ ngày) và tháng: `MonthGrid`, dùng chung với lịch của cô; bấm buổi trong tháng mở tuần của ngày đó, bấm buổi trong tuần cuộn tới thẻ chi tiết. Dưới lịch luôn có **Chi tiết các buổi học** (địa điểm, bản đồ, link online, lý do huỷ). EmptyState nếu trống. |
| `/s/classes` | Hai nhóm: **Lớp của em** (`StudentClassCard`, lịch cố định, link học online, địa điểm) và **Danh mục lớp** để gửi yêu cầu vào lớp (`RequestClassForm`, trạng thái chờ/đã từ chối). EmptyState cho mỗi nhóm. |
| `/s/materials` | Lưới thẻ tài liệu theo lớp (icon file/video/link, tên, mô tả, nút mở). |
| `/s/assignments` | Nhóm bài theo trạng thái (cần làm, đã nộp, đã chấm…) mỗi nhóm có `h2` + lưới 2 cột; thẻ bài có tên, lớp, hạn, huy hiệu trạng thái, điểm khi đã chấm. |
| `/s/assignments/[id]` | Đề bài (hướng dẫn, file đính kèm, hạn), khung **Kết quả** (điểm + nhận xét sau khi cô bấm "Chấm xong"; trước đó "Cô đang chấm bài này"), form nộp bài (`SubmissionForm`: nhập chữ, đính kèm file, nộp lại khi cô cho phép). |
| `/s/notifications` | `NotificationList` đầy đủ (bài tập mới, sắp hạn, buổi học huỷ/đổi giờ). |
| `/s/account` | Tên + avatar tự sửa (`MyNameForm`, `MyAvatarForm`), thông tin tài khoản, đổi mật khẩu, đăng xuất, link riêng tư. |

### Giáo viên `/t/*`
| Đường dẫn | Nội dung chính |
|---|---|
| `/t` Tổng quan | `PageHeader` + 2 nút (Lịch, Thêm học viên). **Banner động** (`GreetingBanner`): khung kính mờ trên cảnh của mùa hiện tại + Mochi; chào theo giờ, một câu về ngày (đang dạy, còn N buổi, cuối tuần, khuya…), một câu về việc đang chờ (yêu cầu vào lớp, học phí) và **một nút hành động** (Duyệt yêu cầu / Xem học phí / Mở lịch dạy / Tạo bài tập). Không liệt kê giờ hay lớp (thẻ Hôm nay đã có). 3 thẻ số liệu bấm được: học viên, lớp, **học phí tháng** (thanh `ProgressBar` đã thu/phải thu). Thẻ **hôm nay** (các buổi dạy, nút "Mở lịch"). Thẻ **cần làm** (yêu cầu vào lớp, học phí quá hạn, bài chờ chấm…, EmptyState vui khi hết). Cuối trang: thẻ **Cần chú ý** (tối đa 5 học viên có bài quá hạn chưa nộp hoặc điểm thấp hai bài liền; ẩn khi không có). |
| `/t/students` | Ô tìm kiếm + lọc trạng thái (form), nút "Thêm học viên", xuất CSV. Danh sách trong một thẻ: avatar, tên, lớp, huy hiệu trạng thái. EmptyState có Mochi. |
| `/t/students/import` | Nhập học viên theo **4 bước** (mẫu StuMana, 12/12/2026): thanh bước (File và điểm đến / Ghép cột / Dòng cần xem / Đã nhập); bước 1 có chọn **Vào đâu** (chưa vào lớp hoặc một lớp mở, kèm số chỗ còn), vùng **kéo thả** file CSV, nút tải file mẫu và ô **dán ô từ Excel/Google Sheets**; bước 2 bảng ghép cột (đoán sẵn, sửa bằng ô chọn); bước 3 bảng xem trước + nút nhập; bước 4 kết quả. Icon `upload`. |
| `/t/students/new` | Form thêm học viên (`StudentForm`) cạnh khối Mochi hướng dẫn. |
| `/t/students/[id]` | Thẻ đầu (avatar, tên, trạng thái); form sửa hồ sơ; **tài khoản đăng nhập** (cấp/đặt lại mật khẩu, khoá); lớp đang học; trạng thái hồ sơ (ngừng/học lại); vùng nguy hiểm **xoá dữ liệu cá nhân** (`EraseForm`, `details`). Ghi chú của cô chỉ cô thấy. |
| `/t/classes` | Chip lọc trạng thái, nút "Tạo lớp", xuất CSV; lưới `ClassCard` (tên, cấp độ, sĩ số/sức chứa, lịch, huy hiệu: nháp/mở/đóng). |
| `/t/classes/new` | `ClassForm` + Mochi. |
| `/t/classes/[id]` | Đầu trang theo màu lớp; nhiều thẻ: thông tin lớp (sửa), **trạng thái** (nháp → mở → đóng, xoá nháp), **lịch cố định** và buổi học (`ClassSchedule`, tạo buổi, sinh buổi), **học viên trong lớp** (ghi danh, rút, thêm trực tiếp), link học online. |
| `/t/schedule` | Lịch **tuần** có trục giờ bên trái (lưới 15 phút/hàng, 07–22h, `WeekGrid`, `min-w-720px`, cuộn ngang trên điện thoại; khối buổi đặt bằng class `col-start-*`/`row-start-*`/`row-span-*` safelist trong `globals.css`; đường "bây giờ" đỏ) và lịch **tháng** (`MonthGrid`, tối đa 3 chip/ngày + "+N nữa"). Nút Tháng/Tuần, trước/sau/"Hôm nay", lọc lớp + ẩn buổi huỷ, chú thích. Khung **huỷ hàng loạt** và Mochi giữ nguyên. |
| `/t/assignments` | Thẻ lọc (Lớp / Trạng thái / Tag → "Lọc", "Bỏ lọc"); lưới thẻ bài (tên, huy hiệu trạng thái, tag, lớp, sách, ngày giao, hạn, đã nộp/đã chấm, nút "Xem bài", bài nháp có "Xoá bài tập"). |
| `/t/assignments/new` | Form tạo bài (`AssignmentForm`): chọn **nhiều lớp** bằng ô tích, tên, hướng dẫn, sách, tag, hạn, điểm tối đa/chỉ nhận xét, file/link đề. |
| `/t/assignments/[id]` | Đầu trang + huy hiệu; khối chính: sửa bài, file đính kèm (`AttachmentManager`), trạng thái (nháp/mở/đóng), xoá nháp; danh sách **bài nộp** từng học viên với `GradeForm` (điểm + nhận xét), nút **Chấm xong** (`ReleaseForm`) và **Cho nộp lại**. |
| `/t/materials` | Lưới thẻ tài liệu (icon, tên, lớp, huy hiệu đã chia sẻ/nháp), nút "Thêm tài liệu". |
| `/t/materials/new`, `/[id]` | `MaterialForm` (tải file lên trực tiếp lên Storage hoặc dán link), cột phụ xuất bản (`MaterialPublishForm`), xoá. |
| `/t/locations` | Lưới thẻ địa điểm (tên, địa chỉ, huy hiệu hoạt động), nút thêm. |
| `/t/locations/new`, `/[id]` | `LocationForm` + khung bật/tắt hoạt động. |
| `/t/requests` | Hai cột: **yêu cầu vào lớp** đang chờ (avatar, tên, lớp, nút duyệt/từ chối) và lịch sử đã xử lý. |
| `/t/tuition` | Thẻ số liệu 3 ô (phải thu, đã thu, còn nợ) + `ProgressBar`; bộ lọc tháng; danh sách khoản học phí theo học viên có huy hiệu (đã đóng/chưa/quá hạn), nút **Mã QR**, "Ghi nhận đã đóng", huỷ ghi nhận; `details` cho: sinh học phí tháng, thêm khoản, hạn đóng (ngày 10), **tài khoản nhận học phí**; xuất CSV. |
| `/t/tuition/qr` | Từ trang Học phí mở thành **hộp thoại** (route chặn `@modal/(.)tuition/qr`); mở thẳng địa chỉ thì là trang đầy đủ. Nội dung chung `QrBody`:  mã VietQR (số tiền + nội dung sẵn), tên ngân hàng, số tài khoản, nút **Lưu ảnh**, nút quay lại. Chỉ cô thấy. |
| `/t/notifications` | `NotificationList` (bài nộp mới, yêu cầu vào lớp mới). |
| `/t/account` | Hai cột: thẻ avatar + tên; form đổi ảnh đại diện (`TeacherAvatarForm`, cùng quy tắc với học viên); form đổi tên hiển thị; đổi mật khẩu; đăng xuất. |

## 7. Điểm mạnh và điểm yếu của UI hiện tại (để định hướng thiết kế lại)

**Điểm mạnh**
- Nhận diện riêng, thân thiện, hợp với lớp học nhỏ; Mochi và chữ Nhật tạo cảm giác "học tiếng Nhật".
- Token và class dùng chung gọn, nhất quán giữa các trang; mobile-first cho học viên.
- Đạt các yêu cầu truy cập cơ bản (cỡ chạm 44px, tương phản, giảm chuyển động).

**Chỗ có thể cải thiện** (ý kiến của em, để ní cân nhắc)
- **Nhiều viền + bóng + sticker cùng lúc** nên trang dày, khó "thở"; thiết kế tối giản kiểu Apple sẽ dùng nhiều khoảng trắng và ít viền hơn.
- **Trang cô nặng thông tin**: `/t/tuition`, `/t/classes/[id]`, `/t/assignments/[id]` có nhiều thẻ xếp chồng; có thể chia tab hoặc dùng bố cục hai cột có panel chi tiết bên phải.
- **Thanh bên cô** có 9 mục cùng cấp; có thể nhóm (Giảng dạy / Học vụ / Tài chính) hoặc dùng thanh điều hướng thu gọn.
- **Thẻ số liệu và hero** có thể lớn hơn, ít chữ hơn (một con số lớn + nhãn nhỏ).
- **Chữ**: đang dùng font hệ thống; có thể thêm một font hiển thị cho tiêu đề (hoặc giữ font hệ thống kiểu Apple, đẩy mạnh cỡ chữ lớn, trọng lượng và khoảng cách dòng).
- **Chuyển động** hiện chỉ "xuất hiện lần lượt"; có thể thêm chuyển trang mượt, panel trượt, nhưng vẫn tôn trọng `prefers-reduced-motion`.

## 8. Ràng buộc kỹ thuật khi thiết kế lại

- CSP có nonce: **không style inline**; hoạt hình bằng class CSS, tiến độ bằng SVG, không `next/image`.
- Quy tắc CSS: rule theo thẻ HTML trong `globals.css` phải nằm trong `@layer base` (rule không nằm trong layer sẽ đè mọi utility của Tailwind v4).
- Mọi chữ trên giao diện lấy từ `src/lib/i18n/vi.ts`, không viết cứng.
- Giữ đúng vùng chạm 44px, tương phản AA, `prefers-reduced-motion`.
- Worker Cloudflare có giới hạn dung lượng (bản hiện tại ≈ 1.93 MB gzip trên giới hạn 2.9 MB): thêm font web hoặc thư viện hoạt hình lớn cần cân nhắc.
- Đổi token ở `globals.css` và class ở `styles.ts` là cách nhanh nhất để đổi giao diện toàn app; các trang đều dùng chung chúng.
