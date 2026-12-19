# Yêu cầu sản phẩm — VITAMIN.LIVE

## Mục tiêu
VITAMIN.LIVE là nền tảng social video mobile-first bằng tiếng Việt, lấy cảm hứng từ trải nghiệm video dọc kiểu TikTok và định hướng kết nối nguồn nội dung Instagram. Prototype dùng dữ liệu mẫu, nhưng UI và luồng sản phẩm phải sẵn sàng mở rộng để tích hợp Instagram API.

## Yêu cầu đã chốt
- Feed video dọc toàn màn hình, cuộn giữa các video bằng snap scroll.
- Video mẫu tự động phát khi người dùng xem; có tạm dừng/phát lại và bật/tắt âm thanh.
- Khi video đang phát, ẩn tiêu đề/caption và các nút thích, bình luận, chia sẻ, lưu để giữ khung hình sạch; khi người dùng tạm dừng, hiển thị lại các phần này.
- Tiêu đề video dùng cỡ chữ nhỏ gọn; tương tác video gồm thích, bình luận, chia sẻ, lưu.
- Luồng đăng video cho phép file video tối đa 30 phút và từ chối file vượt giới hạn ở phía trình duyệt.
- Video dài phải phát theo byte range/partial content, cho phép seek và buffer theo đoạn thay vì tải toàn bộ file một lần.
- Media lâu dài phải đi qua object storage/CDN; không phụ thuộc filesystem tạm hoặc commit video lớn vào Git.
- Upload phải đi qua presigned PUT URL do server cấp sau khi xác thực; browser upload trực tiếp lên object storage và nhận stable public URL.
- Hiển thị creator, caption, hashtag, âm thanh đang dùng, lượt xem và trạng thái LIVE.
- Tab LIVE có các phiên đang phát với thumbnail, creator, người xem và nút xem ngay.
- Khám phá có tìm kiếm, hashtag thịnh hành và creator nổi bật.
- Hồ sơ creator có avatar, bio, số liệu và lưới video.
- Modal đăng nhập/đăng ký theo phong cách ảnh tham chiếu: đen, viền sáng, gradient tím, Google/GitHub.
- Khu vực Kết nối Instagram hiển thị trạng thái kết nối và lời giải thích prototype chưa đồng bộ dữ liệu thật.
- Responsive ưu tiên mobile; desktop dùng bố cục showcase với feed ở trung tâm.

## Ràng buộc prototype
- Nội dung trong feed là dữ liệu mẫu; không giả lập việc gọi Instagram API.
- Các hành động tương tác phải phản hồi trực quan bằng state/toast/modal.
- Không lưu dữ liệu lâu dài trong bản prototype.

## Tiêu chí chấp nhận
- Trang `/` render được mà không cần đăng nhập.
- Có thể chuyển giữa 4 tab: Dành cho bạn, LIVE, Khám phá, Hồ sơ.
- Feed có snap scroll và các nút like/comment/share/save hoạt động.
- Khi phát video, title/action rail ẩn; khi pause, title/action rail hiện lại.
- Nút đăng video kiểm tra thời lượng file với ngưỡng 30 phút.
- Endpoint media trả `Accept-Ranges`, `Content-Range` khi có request range và cache policy phù hợp cho browser/CDN.
- Endpoint cấp upload URL từ chối request chưa đăng nhập và chỉ cấp URL cho MIME type video.
- Modal đăng nhập mở từ nút Đăng nhập.
- Kết nối Instagram có thể chuyển qua lại trạng thái demo kết nối/ngắt kết nối.
