# Sơ đồ kiến trúc và luồng dữ liệu đề xuất video

## Phạm vi

Hai sơ đồ mô tả kiến trúc MVP cho feed **Dành cho bạn**, **Đang hot**, **Mới nhất**, **Đang LIVE** và **Video dài** của VITAMIN.LIVE.

- [Sơ đồ kiến trúc Mermaid](./recommendation-architecture.mmd)
- [Sơ đồ luồng dữ liệu Mermaid](./recommendation-data-flow.mmd)
- Ảnh PNG sẽ được render từ hai file Mermaid.

## Thành phần chính

1. Client tạo `impression_id`, gửi event xem và dùng `anonymous_session_id` nếu chưa đăng nhập.
2. Feed API đọc cache; khi cache miss, Candidate Generator lấy ứng viên từ video hot, video mới, LIVE, creator/topic liên quan và exploration.
3. Ranker kết hợp `hot_score` với session profile; lớp Diversity/Frequency Cap giới hạn lặp creator/chủ đề.
4. Safety/Moderation Filter loại nội dung chưa duyệt, có report cao, trùng lặp hoặc có dấu hiệu gian lận.
5. Event Store ghi dữ liệu append-only; worker lọc qualified views, tính retention, velocity và cập nhật SQL stats.
6. Hot Score Job chạy mỗi 1–5 phút để làm mới các cửa sổ 1h/6h/24h; Feed Cache phục vụ nhanh 10–20 video kế tiếp.
7. CDN/object storage chỉ chịu trách nhiệm phân phối media; ranking service chỉ trả metadata và URL phát.

## Quyết định hạ tầng

Project hiện đang tắt database. Để triển khai luồng này cần bật database trước; Redis/KV có thể bổ sung để cache feed/counter nóng. Object storage và HTTP Range cache hiện có tiếp tục dùng cho media.
