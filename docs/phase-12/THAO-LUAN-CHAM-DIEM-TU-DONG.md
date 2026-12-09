# Chấm điểm tự động (Scoring Engine) — ghi chép thảo luận

Ngày ghi: 09-12-2026. Trạng thái: **đang thảo luận, chưa quyết định, chưa làm.**
Tài liệu này để chủ app nói chuyện với cô Huế. Chưa có quyết định nào ở đây được đưa vào hệ thống.

## 1. Hiện tại app chấm điểm thế nào

- Cô nhập một con số từ 0 tới điểm tối đa, có thể kèm nhận xét, cho từng bài nộp.
- Học viên chưa thấy gì cho tới khi cô bấm **Chấm xong**. Sau đó học viên thấy điểm và nhận xét.
- Bài đã chấm thì học viên không nộp lại được, cho tới khi cô bấm **Cho nộp lại**.
- Không trừ điểm nộp muộn, không có điểm trung bình (quyết định OD-11).

## 2. Ý tưởng: chấm tự động có cô duyệt lại

Flow chủ app đưa ra (đã được đồng ý về hướng):

1. Học viên nộp bài.
2. Xử lý file (kiểm tra, lưu).
3. Đọc nội dung bài làm (OCR / AI nhìn ảnh).
4. Chuẩn hoá đáp án thành dữ liệu có cấu trúc.
5. **Scoring Engine**: đối chiếu với đáp án và tính điểm.
6. Cô duyệt những câu hệ thống chưa chắc.
7. Công bố điểm vào hồ sơ học viên (Gradebook).

Nguyên tắc em (Claude) đề xuất:
- AI chỉ **đọc** bài, không **chấm**. Chấm bằng đoạn code cố định để cùng bài làm luôn ra cùng điểm và kiểm thử được.
- Cô luôn là người quyết định điểm cuối. Học viên chỉ thấy điểm sau khi cô bấm **Chấm xong**.
- Chỉ áp dụng cho bài có đáp án cố định (trắc nghiệm, điền từ, kana↔kanji, chia động từ, dịch câu ngắn). Tự luận vẫn chấm tay.

## 3. Hai nhánh, làm theo hai giai đoạn

```
Assignment
 ├─ Online Questions → Student Answers → Scoring Engine ─┐
 └─ File Submission → OCR / AI Vision → Extracted Answers → Scoring Engine ─┴→ Cô duyệt → Gradebook
```

- **Giai đoạn 1: câu hỏi online.** Học viên làm bài trực tiếp trên web. Không cần AI đọc bài của học viên, không tốn tiền, không gửi dữ liệu học viên ra ngoài.
- **Giai đoạn 2: nộp file.** Học viên nộp ảnh/PDF, OCR/AI Vision đọc, rồi đi qua cùng Scoring Engine.
- Scoring Engine viết một lần, dùng cho cả hai nhánh.

## 4. Cô upload đề (PDF / Word)

Ý muốn: cô upload đề, hệ thống tách thành câu hỏi, cô xem lại rồi xuất bản.

```
Cô upload đề → đọc nội dung → AI tách câu hỏi + gợi ý đáp án
→ cô sửa, chốt đáp án và điểm → xuất bản → học viên làm online
→ Scoring Engine → cô duyệt → "Chấm xong" → Gradebook
```

- AI ở bước này chỉ đọc **đề của cô**, không đọc bài của học viên, nên không có vấn đề quyền riêng tư.
- Đáp án: nếu file có phần đáp án thì lấy; nếu không, AI chỉ gợi ý và đánh dấu "chưa chắc" để cô chốt.
- Cô cũng phải soạn tay được, không bắt buộc upload.

## 5. Chọn AI nào (DeepSeek, Claude, Gemini)

- DeepSeek rẻ, nhưng theo hiểu biết hiện tại API chính của DeepSeek **chỉ nhận chữ, không nhận ảnh** (chưa kiểm tra lại tài liệu mới nhất).
  - Dùng được cho: tách đề từ file Word hoặc PDF có chữ chọn được.
  - Không dùng được cho: PDF scan, ảnh chụp, chữ viết tay.
- Đọc ảnh và chữ viết tay cần mô hình nhìn được ảnh (Claude, Gemini trả phí; hoặc Google Cloud Vision). Với dưới 50 học viên chi phí thấp. Em sẽ ước tính cụ thể trước khi làm.
- Quyền riêng tư: gửi dữ liệu cho bên thứ ba (đặc biệt bài làm của học viên) cần cô đồng ý và ghi vào thông báo quyền riêng tư. Bản Gemini miễn phí có thể dùng dữ liệu để huấn luyện, không nên dùng cho bài học viên.
- Thiết kế: lớp nhà cung cấp AI **thay được** (đổi DeepSeek, Claude, Gemini chỉ cần đổi cấu hình và key trong Cloudflare).
- Key do chủ app tự dán vào Cloudflare; không đưa key vào chat.
- **Chưa thử DeepSeek thật** (chưa có key và chưa có đề dạng chữ).

## 6. Thử với đề thật: "Zettai gokaku đề 2 – choukai"

- Là bản scan 12 trang một đề **nghe** (聴解), kiểu JLPT. Không có lớp chữ, mỗi trang là một ảnh.
- Phần lớn câu có 4 **tranh** để chọn (1–4); vài câu có lựa chọn bằng chữ.
- Nội dung câu hỏi nằm trong **file nghe (CD)**, không có trong PDF. Trong các trang đã xem không thấy bảng đáp án.
- Kết luận: DeepSeek (chỉ nhận chữ) không xử lý được file này, và AI cũng không tự suy ra được đáp án vì đáp án nằm trong đoạn nghe.
- Đề xuất cho đề nghe (không dùng AI): một loại câu hỏi riêng:
  - cô upload PDF, hệ thống tách mỗi trang thành ảnh, cô chọn ảnh cho từng câu;
  - mỗi câu có ảnh hoặc lựa chọn chữ (tối đa 4), một đáp án đúng, số điểm, và tuỳ chọn một file nghe (mp3);
  - học viên nghe và bấm chọn 1–4, Scoring Engine chấm.
- Cần kiểm tra dung lượng file mp3 so với giới hạn lưu trữ gói free của Supabase.

## 7. Gradebook

- Hiện app chưa có sổ điểm theo học viên. Mỗi bài tập có điểm riêng.
- Gradebook đề xuất: điểm đã công bố lưu vào hồ sơ học viên, cô xem bảng học viên × bài tập theo lớp.
- Đã chốt trước đó "không có điểm trung bình" → chỉ làm bảng điểm, không tính trung bình. Nếu muốn có trung bình hoặc trọng số thì phải đổi quyết định này.

## 8. Các kiểu chấm khác đã nêu (chưa chọn)

- **Chấm theo tiêu chí (rubric):** nhiều tiêu chí có điểm riêng (từ vựng, ngữ pháp, kana/kanji…), hệ thống tự cộng. Hợp với bài viết tay.
- **Quy tắc tính điểm:** trừ điểm nộp muộn, lấy lần nộp cao nhất, điểm tổng kết theo lớp. Trái với hai quyết định cũ (không trừ điểm muộn, không trung bình) nên phải bàn lại.

## 9. Câu hỏi để hỏi cô Huế

1. Cô thường ra loại bài nào: trắc nghiệm, điền từ, dịch, nghe, viết? Loại nào chiếm nhiều nhất?
2. Cô muốn học viên thấy gì sau khi chấm: chỉ điểm và nhận xét, hay thêm ✓/✗ từng câu, hay cả đáp án đúng?
3. Cho làm lại không giới hạn (cô bấm "Cho nộp lại"), hay giới hạn số lần?
4. Với câu điền từ tiếng Nhật: coi hiragana và katakana là khác nhau, hay cho tuỳ câu? Nhận nhiều đáp án đúng (たべます / 食べます) không?
5. Đề của cô thường ở dạng nào: Word, PDF có chữ, hay ảnh scan sách? Cô có thể đưa 1–2 đề mẫu dạng chữ để thử.
6. Bài nghe: cô có file mp3 không, và muốn học viên nghe ngay trên web không?
7. Cô có đồng ý gửi **đề** của cô cho một dịch vụ AI để tách câu hỏi không? Còn **bài làm của học viên** (giai đoạn 2) thì có đồng ý gửi cho dịch vụ AI không?
8. Cô có muốn bảng điểm theo lớp (học viên × bài tập) không, và có cần điểm trung bình không?
9. Cô có hạn mức chi phí AI mỗi tháng không?

## 10. Việc cần làm khi bắt đầu (chưa làm)

1. Chốt câu trả lời của cô, ghi thành quyết định mới (OD-44 trở đi) trong `docs/05-OPEN-DECISIONS.md`.
2. Viết kế hoạch chi tiết giai đoạn 1, chủ app duyệt.
3. Làm theo từng giai đoạn: soạn câu hỏi (tay, rồi upload), học viên làm online, Scoring Engine, cô duyệt, Gradebook.
4. Giai đoạn 2: nộp file + OCR, sau khi chọn nhà cung cấp AI và có key.
