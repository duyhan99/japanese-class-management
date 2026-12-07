# UAT script (Phase 9)

Real-world acceptance test with the teacher on production, **before real student data is entered** (or with 1–2 real students who agree). The steps are written in Vietnamese because the teacher runs them.

- **Who does what:** the teacher uses a computer and her phone; the owner plays one or two students on a **real iPhone** and a **real Android phone**, on 4G/5G (not Wi-Fi) at least once.
- **Test students:** use made-up names (e.g. "Học viên Thử A"). At the end, the teacher erases their data (step 19).
- **Recording results:** tick ✅ or write what went wrong in the "Ghi chú" column. Send the notes to Claude in a cloud session to fix.

**Chuẩn bị:** địa chỉ trang web (Cloudflare, `https://haku.….workers.dev`), tài khoản cô giáo, 2 điện thoại.

| # | Bước (ai làm) | Kết quả mong đợi | Máy tính | iPhone | Android | Ghi chú |
|---|---|---|---|---|---|---|
| 1 | **Cô** đăng nhập lần đầu bằng mật khẩu tạm | Bị yêu cầu đặt mật khẩu mới; sau đó vào trang Tổng quan | | | | |
| 2 | **Cô** vào Địa điểm → thêm 1 địa điểm có link Google Maps | Địa điểm hiện trong danh sách; bấm "Mở bản đồ" mở đúng chỗ | | | | |
| 3 | **Cô** vào Học viên → thêm "Học viên Thử A" **có tài khoản** (e-mail thật của người đóng vai) | Hiện mật khẩu tạm một lần; danh sách ghi "Chờ đổi mật khẩu" | | | | |
| 4 | **Cô** thêm "Học viên Thử B" **không có tài khoản** | Danh sách ghi "Chưa có tài khoản" | | | | |
| 5 | **Học viên A** đăng nhập trên điện thoại bằng mật khẩu tạm, đặt mật khẩu mới | Vào trang chủ học viên; thanh tab dưới cùng dùng được một tay | | | | |
| 6 | **Cô** tạo lớp mới (mã, tên, địa điểm, sức chứa) → thêm học phí lớp từ tháng này → chuyển trạng thái "Đang mở đăng ký" | Lớp hiện ở Lớp học với đúng trạng thái và học phí | | | | |
| 7 | **Học viên A** vào Lớp học → gửi yêu cầu vào lớp | Học viên thấy "đang chờ duyệt"; học viên **không** thấy học phí | | | | |
| 8 | **Cô** vào Yêu cầu vào lớp → duyệt. Rồi thêm trực tiếp Học viên B vào lớp | Lớp có 2 học viên; Tổng quan đếm đúng | | | | |
| 9 | **Cô** vào Lịch dạy → thêm lịch hằng tuần (2 buổi/tuần) → tạo buổi học cho 4 tuần (xem trước rồi tạo) → huỷ 1 buổi (ghi lý do) → đổi giờ 1 buổi | Lịch hiện đúng ngày giờ Việt Nam; không cho tạo 2 buổi trùng giờ | | | | |
| 10 | **Học viên A** mở trang chủ và tab Lịch | Thấy buổi tiếp theo, buổi bị huỷ có lý do, buổi đổi giờ đúng giờ mới; có link bản đồ | | | | |
| 11 | **Cô** vào Học phí → Tạo học phí tháng này cho lớp (xem trước rồi tạo) → ghi nhận Học viên A đã đóng (chuyển khoản) → miễn cho Học viên B (ghi lý do) | Trạng thái đúng ("Đã đóng", "Miễn"); Tổng quan hiện số đã thu | | | | |
| 12 | **Cô** huỷ ghi nhận đóng tiền của A (ghi lý do) rồi ghi nhận lại | Lần huỷ vẫn hiện (gạch ngang), trạng thái cuối là "Đã đóng" | | | | |
| 13 | **Cô** bấm "Tải file CSV" ở Học viên, Lớp học, Học phí → mở bằng Excel hoặc Google Sheets | Tiếng Việt hiển thị đúng; số tiền là số; ngày dạng dd/MM/yyyy | | | | |
| 14 | **Học viên A** vào "Tôi" → đổi tên, tải ảnh đại diện (ảnh chụp từ điện thoại) | Cô thấy tên và ảnh mới ở danh sách học viên | | | | |
| 15 | **Học viên A** thử mở `…/t/tuition` (dán vào thanh địa chỉ) | Bị đưa về trang của học viên; không thấy dữ liệu học phí | | | | |
| 16 | **Cô** đặt lại mật khẩu cho A → A đăng nhập bằng mật khẩu tạm mới | Bị yêu cầu đặt mật khẩu mới | | | | |
| 17 | **Cô** cho A nghỉ lớp → Khóa tài khoản A | A không đăng nhập được nữa | | | | |
| 18 | **Cô** đóng lớp thử | Buổi học tương lai của lớp bị huỷ; học viên còn lại chuyển "Hoàn thành" | | | | |
| 19 | **Cô** vào A → "Xoá dữ liệu cá nhân" (đánh dấu xác nhận). Làm tương tự cho B (ngưng học viên trước) | Tên đổi thành "Học viên đã xoá …"; học phí cũ vẫn còn trong Học phí và CSV | | | | |
| 20 | **Cả hai** dùng thử vài phút trên 4G: mở các trang chính | Cảm nhận tốc độ chấp nhận được (OD-32). Ghi lại trang nào chậm khó chịu | | | | |
| 21 | **Bất kỳ ai** mở `/privacy` từ trang đăng nhập | Đọc được thông báo quyền riêng tư | | | | |

**Ký duyệt:** cô giáo ______ · chủ dự án ______ · ngày ______

After sign-off, tick step 20 of [`GO-LIVE.md`](GO-LIVE.md).
