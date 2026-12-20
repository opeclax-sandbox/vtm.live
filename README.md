# VITAMIN.LIVE — Social Video

Nền tảng social video mobile-first kiểu TikTok, xây dựng bằng React, Vite, Express, tRPC và Drizzle.

## Tính năng hiện có

- Feed video dọc mobile-first.
- LIVE, Khám phá và Hồ sơ.
- Đăng nhập OAuth.
- Upload video trực tiếp lên object storage.
- Giới hạn video tối đa 30 phút.
- HTTP Range streaming, `206 Partial Content` và caching.
- Giao diện kết nối Instagram prototype.
- Thiết kế thuật toán đề xuất video hot riêng cho VITAMIN.LIVE.

## Phát triển cục bộ

```bash
pnpm install
pnpm dev
```

Các lệnh khác:

```bash
pnpm build
pnpm start
pnpm check
pnpm test
pnpm test:e2e
pnpm db:migrate
pnpm db:push
```

Server dùng `PORT` (mặc định `3000`). Lệnh `pnpm test:e2e` tự khởi động dev server, dùng viewport mobile 390×844 và kiểm tra portrait player, horizontal overflow, vertical scroll-snap, swipe lên/xuống, upload object storage và hiển thị metadata/action rail khi pause.

## CI/CD

GitHub Actions trong [.github/workflows/ci.yml](./.github/workflows/ci.yml) tự chạy khi có commit push hoặc pull request vào branch `feature/vitaminlive-complete`. Pipeline cài Node.js 22 và pnpm 10.18.0, sau đó chạy `pnpm check`, unit tests, production build và Playwright E2E trên Chromium mobile.

## Upload video

Client tạo upload session qua `POST /api/media/uploads`, nhận signed PUT URL và upload trực tiếp lên object storage. Sau khi PUT thành công, client gọi `POST /api/media/uploads/:id/complete` để xác nhận kích thước/thời lượng; trạng thái có thể truy vấn qua `GET /api/media/uploads/:id`. Video được giới hạn tối đa 30 phút và 4GB.

Các trạng thái session hiện có là `pending`, `uploaded`, `processing`, `ready` và `failed`. Phiên bản hiện tại hoàn tất bước xử lý metadata ngay sau khi object storage xác nhận; transcoding worker/HLS sẽ được nối vào bước `processing` ở giai đoạn tiếp theo.

## Tài liệu

- [API upload video](./video-upload-api.md)
- [Kiểm tra Instagram Live API](./instagram-live-api-check.md)
- [Thiết kế thuật toán đề xuất](./recommendation-design.md)
- [Sơ đồ kiến trúc đề xuất](./recommendation-architecture.md)
- [Mermaid kiến trúc](./recommendation-architecture.mmd)
- [Mermaid luồng dữ liệu](./recommendation-data-flow.mmd)

## Trạng thái Instagram

Instagram API thật chưa được cấu hình vì cần Meta App ID, App Secret, access token, account ID và webhook. API chính thức không cung cấp feed đề xuất cá nhân hóa để tải hàng loạt video; hướng tích hợp phù hợp là nội dung do chủ sở hữu cấp quyền và multistream RTMP.

## Bảo mật và cấu hình

- `server/_core/publicConfig.ts` chỉ expose các giá trị runtime được phép công khai.
- Private keys và access token phải được lưu server-side qua secret/configuration manager.
- Không commit `.env`, token, App Secret hoặc credential vào repository.
- Object storage và CDN/cache tiếp tục được dùng cho media delivery.
