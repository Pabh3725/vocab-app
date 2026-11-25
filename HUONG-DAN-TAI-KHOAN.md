# Cài đặt tài khoản

Người quản lý app tự làm các bước này. Không gửi mật khẩu hay chuỗi kết nối vào chat.

**Mọi lệnh `npm` phải chạy trong thư mục dự án**, không phải thư mục nhà:

```bash
cd ~/Projects/vocab-app
```

## 1. Tạo database Neon

1. <https://vercel.com> → project **vocab-app** → **Storage** → **Create Database** → **Neon**.
2. Region **Singapore**, gói **Free**. Nối vào project, chọn cả **Production** và **Preview**.
3. Vercel tự thêm biến `DATABASE_URL`. Bảng dữ liệu tự tạo ở lần dùng đầu tiên.

## 2. Thêm hai biến môi trường

Project **vocab-app** → **Settings** → **Environment Variables**, chọn cả **Production** và **Preview**:

| Tên | Giá trị |
| --- | --- |
| `BETTER_AUTH_SECRET` | Chuỗi ngẫu nhiên từ 32 ký tự. Đổi chuỗi này là mọi người phải đăng nhập lại |
| `INVITE_CODE` | Mã mời bạn tự đặt, từ 6 ký tự. Nhiều mã thì cách nhau bằng dấu phẩy. Bỏ trống là đóng đăng ký |

Tạo chuỗi ngẫu nhiên:

```bash
openssl rand -base64 32
```

Thêm biến xong phải deploy lại thì mới có hiệu lực.

## 3. Đặt lại mật khẩu cho người quên

Vercel giấu giá trị `DATABASE_URL` (kiểu Secret) nên `vercel env pull` không lấy về được. Lấy từ Neon, làm một lần:

1. Vercel → **vocab-app** → **Storage** → chọn database → **Open in Neon** → **Connect** → sao chép chuỗi kết nối.
2. Tạo file `.env.local` trong thư mục `vocab-app` (file này không vào Git), dán một dòng `DATABASE_URL=` kèm chuỗi vừa chép, đặt trong dấu nháy kép.

Đặt lại, lệnh in ra mật khẩu tạm:

```bash
npm run reset-password -- ten_dang_nhap
```

## 4. Chạy thử ở máy, không cần Neon

```bash
npm install
```

```bash
npm run dev
```

Mở <http://localhost:3000>, mã mời `thu-nghiem`. Dữ liệu thử nằm trong thư mục `.pglite`.
