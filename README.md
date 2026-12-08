# Vocab App

Web app giúp người Việt học từ vựng và cụm từ tiếng Anh theo band IELTS. Học từ mới qua 3 Stage, rồi ôn dài hạn bằng FSRS tới khi thuộc.

## Tính năng

- **4.665 từ vựng** và **1.766 cụm từ** (phrasal verb, collocation, cụm nối ý, thành ngữ), chia theo 7 band từ 4.0–5.0 đến 8.0+. Mỗi mục có IPA giọng Anh-Anh, từ loại, nghĩa tiếng Việt và câu ví dụ song ngữ. Nghĩa và câu ví dụ đều tự viết.
- **Họ từ và gốc từ:** 892 họ, gom theo gốc Latin / Hy Lạp (tract = kéo → attract, distract…). Cả họ được học cùng một lượt.
- **Học theo Stage:**
  1. Giới thiệu: xem thẻ nghĩa, ví dụ, nghe phát âm.
  2. Trắc nghiệm nghĩa: từ → nghĩa, nghĩa → từ, nghe → chọn từ.
  3. Viết lại: gõ từ, điền dạng đúng của từ, điền cụm vào câu, xếp từ thành cụm.
  4. Ôn dài hạn: FSRS 90%, cách tối đa 180 ngày.
- Mỗi band chia theo chủ đề, mở khoá lần lượt, có sao và mốc thành tựu.
- Kho từ để tra, lọc, đánh dấu mức đã biết và luyện riêng.
- Tài khoản username + mật khẩu (đăng ký cần mã mời). Tiến độ đồng bộ giữa các máy, mất mạng vẫn học tiếp.

Đặc tả đầy đủ: [SCOPE.md](SCOPE.md).

## Công nghệ

- Giao diện: React 18 + [htm](https://github.com/developit/htm), chạy thẳng trên trình duyệt, không cần bước build.
- Máy chủ: Vercel Functions (Node.js 22+), [Better Auth](https://www.better-auth.com/) cho tài khoản.
- Database: Neon Postgres. Khi chạy ở máy dùng [PGlite](https://pglite.dev/), không cần cài Postgres.

## Chạy ở máy

```bash
npm install
npm run dev
```

Mở <http://localhost:3000>, đăng ký bằng mã mời `thu-nghiem`. Dữ liệu thử nằm trong thư mục `.pglite`.

Chạy test:

```bash
npm test
```

## Triển khai

Cài đặt database, biến môi trường và cách đặt lại mật khẩu: [HUONG-DAN-TAI-KHOAN.md](HUONG-DAN-TAI-KHOAN.md).

## Cấu trúc thư mục

| Thư mục | Nội dung |
| --- | --- |
| `index.html`, `js/`, `css/` | Giao diện app |
| `api/` | API tài khoản và đồng bộ tiến độ |
| `data/` | Từ vựng, cụm từ, họ từ (JSON cho app, CSV để xem và sửa) |
| `scripts/` | Máy chủ chạy ở máy, đặt lại mật khẩu, công cụ thêm từ, IPA, câu ví dụ, họ từ |
| `tests/` | Test cho logic học, FSRS, đồng bộ và API |
