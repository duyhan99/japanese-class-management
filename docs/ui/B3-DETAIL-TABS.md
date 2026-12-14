# B3 — Chia tab cho các trang chi tiết của cô

Trạng thái: **đề xuất, chưa code** (14/12/2026). Thuộc đợt rà UI (xem `docs/ui/UI-SYSTEM.md` §7). Chỉ đổi bố cục; **không đổi logic nghiệp vụ**, truy vấn, Server Action hay RLS.

## 1. Vấn đề

Bốn trang chi tiết của cô xếp nhiều thẻ lên nhau, mọi thứ hiện cùng lúc:

| Trang | Hiện trạng (nguồn: `src/app/(teacher)/t/**/page.tsx`) |
|---|---|
| `/t/classes/[id]` | Thẻ đầu (màu lớp, `ClassStepper`) → cột trái: **học viên** (`ClassRoster`), **lịch** (`ClassSchedule`), **sửa lớp** (`ClassForm`) → cột phải: **trạng thái** (`lifecycle`), **học phí** (`fees`). |
| `/t/assignments/[id]` | Đầu trang → thẻ **file đề** (`AttachmentManager`) → thẻ **bài nộp** (từng học viên + `GradeForm`) → lưới 2 cột: **sửa bài** (`AssignmentForm`) \| **Chấm xong** (`ReleaseForm`), **trạng thái**, **xoá nháp**. |
| `/t/students/[id]` | Thẻ đầu → cột trái: **hồ sơ** (form) → cột phải: **lớp đang học**, **tài khoản đăng nhập**, **trạng thái hồ sơ**, vùng nguy hiểm **xoá dữ liệu** (`details`). |
| `/t/tuition` | Thẻ số liệu → danh sách theo lớp → cột phải **còn nợ**; form phụ đã nằm trong hộp thoại. |

Hệ quả: trang dài, việc hay làm (chấm bài, xem sĩ số) bị chôn dưới việc ít làm (sửa thông tin, xoá). Trên điện thoại cột phải rơi xuống cuối trang nên khó thấy.

## 2. Mục tiêu và không phải mục tiêu

Mục tiêu

- Mỗi trang chi tiết có **một việc chính hiện ngay**, việc phụ nằm ở tab khác.
- Đường dẫn sâu được: `?tab=` nằm trong URL, tải lại hoặc gửi link vẫn đúng tab.
- Không thêm vòng đi–về tới Singapore (OD-35): vẫn **một** `Promise.all` mỗi trang.
- Dùng chung một thành phần cho cả bốn trang; sáng/tối, điện thoại/máy tính.

Không phải mục tiêu

- Không đổi dữ liệu, quyền, thứ tự nghiệp vụ, nội dung chữ của form.
- Không đụng `@modal` (các trang "Thêm …" vẫn là hộp thoại chặn route).
- Không đổi trang của học viên (`/s/*`).

## 3. Đề xuất theo trang

### 3.1 `/t/classes/[id]`

Giữ thẻ đầu + `ClassStepper` luôn hiện (trạng thái lớp thấy ở mọi tab).

| Tab (`?tab=`) | Nội dung | Mặc định |
|---|---|---|
| `students` — Học viên | `ClassRoster` (đang học, chờ, lịch sử, ghi danh trực tiếp) | ✔ |
| `schedule` — Lịch học | `ClassSchedule` (lịch cố định, tạo buổi, sinh buổi) | |
| `info` — Thông tin | `ClassForm` + khối **trạng thái** (`lifecycle`) + **học phí** (`fees`) | |

### 3.2 `/t/assignments/[id]`

| Tab | Nội dung | Mặc định |
|---|---|---|
| `submissions` — Bài nộp | Danh sách bài nộp + `GradeForm`; **Chấm xong** (`ReleaseForm`) đặt ngay đầu tab | ✔ |
| `brief` — Đề bài | `AssignmentForm` + `AttachmentManager` (file/link đề) | |
| `settings` — Cài đặt | `AssignmentStatusForm` (nháp/mở/đóng) + xoá nháp | |

Bài nháp chưa có bài nộp: tab mặc định là `brief`.

### 3.3 `/t/students/[id]`

| Tab | Nội dung | Mặc định |
|---|---|---|
| `profile` — Hồ sơ | Form hồ sơ + trạng thái hồ sơ (ngừng/học lại) | ✔ |
| `classes` — Lớp học | Lớp đang học | |
| `account` — Tài khoản | Cấp/đặt lại mật khẩu, khoá; vùng nguy hiểm **xoá dữ liệu cá nhân** (`EraseForm`) ở cuối | |

### 3.4 `/t/tuition` (ưu tiên thấp)

Trang đã dùng hộp thoại cho form phụ nên ít cần tab. Nếu làm: `month` — Tháng này (số liệu + danh sách theo lớp) \| `owed` — Còn nợ. Để sau, quyết khi xem bản thật.

## 4. Thiết kế kỹ thuật

**Thành phần dùng chung `TabNav`** (`src/components/shared/tab-nav.tsx`)

- Là danh sách **liên kết** `<nav aria-label="…"><ul>…</ul></nav>`, mỗi mục `aria-current="page"` khi đang chọn (điều hướng bằng máy chủ nên **không** dùng `role="tablist"`/`role="tab"` của kiểu tab trong trang).
- Dùng `NavLink` + `NavTransition` có sẵn (`nav-transition.tsx`) để chuyển tab mượt như lịch; `NavContent viewKey` cho hiệu ứng vào. Tắt khi `prefers-reduced-motion` (đã có sẵn).
- Cao 44px, cuộn ngang được trên điện thoại hẹp (`overflow-x-auto`), không xuống dòng; mục đang chọn dùng token `bg-brand-soft text-primary` như thanh bên.
- Chữ nhãn trong `vi.ts` (`vi.teacher.tabs.*`), không viết cứng.

**Đọc tab:** `searchParams.tab` qua một hàm thuần `parseTab(value, allowed, fallback)` trong `logic.ts` của từng feature (có test Vitest): giá trị lạ → mặc định, không lỗi.

**Dữ liệu (OD-35):** mỗi trang vẫn gọi mọi truy vấn trong một `Promise.all` rồi chỉ **render** phần của tab đang chọn. Cách này không thêm vòng đi–về và không đổi truy vấn. Nếu sau này thấy tab nào nặng, mới cân nhắc bỏ truy vấn của tab không hiển thị (chỉ khi đo được lợi).

**Server Action:** `revalidatePath` hiện có giữ nguyên; sau khi lưu, người dùng ở lại đúng tab vì URL không đổi. `FormMessage` hiển thị trong tab chứa form.

**Hộp thoại/route chặn:** không đổi.

## 5. Tiêu chí hoàn thành

- AC1. Mở `/t/classes/<id>`, `/t/assignments/<id>`, `/t/students/<id>` không có `?tab=` → hiện tab mặc định ở §3.
- AC2. `?tab=` sai → tab mặc định, không lỗi 500.
- AC3. Chuyển tab không tải lại toàn trang, không mất cuộn quá mức, có hiệu ứng ≤ 250 ms (tắt khi giảm chuyển động).
- AC4. Bàn phím: Tab tới từng mục, Enter chọn; mục chọn có `aria-current`; focus nhìn thấy.
- AC5. Điện thoại 390px: thanh tab cuộn ngang được, không làm trang tràn ngang; vùng chạm ≥ 44px.
- AC6. Sáng/tối: tương phản chữ mục chọn ≥ 4,5:1 (token có sẵn).
- AC7. Mọi form còn nguyên: lưu, báo lỗi, xác nhận (`ConfirmForm`) hoạt động như trước. Không đổi migration, RLS, action.
- AC8. `lint`, `typecheck`, `npm test`, `npm run build`, `test:db`, E2E, `cf:build`/`check:worker` xanh.

## 6. Rủi ro

| Rủi ro | Cách giảm |
|---|---|
| E2E đang trỏ tới phần tử nay nằm ở tab khác (làm hỏng smoke test) | Rà `tests/e2e/` trước; nếu cần thì thêm `?tab=` vào URL trong test, không đổi hành vi. |
| Việc quan trọng bị giấu (ví dụ Chấm xong, đổi trạng thái lớp) | `ClassStepper` luôn ở thẻ đầu; `ReleaseForm` ở đầu tab Bài nộp; xem lại sau khi cô dùng thử. |
| Form dài ở tab Thông tin vẫn nặng | Chấp nhận ở bước này; tách tiếp nếu cô thấy cần. |
| Lệch giữa bốn trang | Một `TabNav` duy nhất và một bảng nhãn trong `vi.ts`. |

## 7. Kế hoạch làm

Mỗi bước một nhánh `haku/update-<tên>` và một PR; làm sau khi các PR giao diện trước đã gộp và deploy, để chụp màn hình **trang thật** trước khi sửa.

1. `haku/update-tab-nav` — `TabNav`, `parseTab` + test, nhãn `vi.ts`; áp dụng cho `/t/assignments/[id]` (lợi nhất: chấm bài).
2. `haku/update-class-tabs` — `/t/classes/[id]`.
3. `haku/update-student-tabs` — `/t/students/[id]`.
4. (Tuỳ chọn) `/t/tuition`.

## 8. Cần cô/ní quyết trước khi code

1. Tên và thứ tự tab ở §3 có hợp không (ví dụ "Cài đặt" của bài tập có nên gộp vào "Đề bài")?
2. Có làm tab cho `/t/tuition` không, hay giữ như hiện tại?
3. Tab mặc định của lớp là **Học viên** (đề xuất) hay **Lịch học**?
4. Có muốn nhớ tab lần trước (cookie) thay vì luôn về tab mặc định? Đề xuất **không**: URL rõ ràng, ít trạng thái ẩn.
