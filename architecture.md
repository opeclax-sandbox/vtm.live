# Kiến trúc & thiết kế — VITAMIN.LIVE

## Design Movement
**Neon editorial streaming**: một giao diện video như sân khấu dọc, đặt nội dung vào trung tâm và dùng ánh tím như tín hiệu điều hướng thay vì phủ gradient lên mọi bề mặt.

## Core Principles
1. **Video là sân khấu chính** — mọi tab vẫn giữ nhịp trải nghiệm dọc, ít chrome và ưu tiên nội dung.
2. **Tím là tín hiệu sống** — dùng glow tím cho trạng thái đang phát, CTA và điểm nhấn tương tác; phần còn lại giữ đen sâu.
3. **Khoảng thở có chủ đích** — không nhồi sidebar trên mobile; các nhóm hành động được xếp thành cụm rõ ràng.
4. **Tương tác có phản hồi tức thì** — like/save/follow/login đều đổi trạng thái hoặc mở modal ngay, không để nút chết.

## Color Philosophy
Nền #050505 tạo cảm giác phòng chiếu tối để thumbnail và video nổi bật. Tím điện #8B5CFF và magenta #C026FF là “nhịp tim” của thương hiệu, dành cho active states, LIVE beacon và CTA. Trắng ngà #F4F0FF giữ độ tương phản mà không lạnh như trắng thuần; xám tím dùng cho metadata thứ cấp.

## Layout Paradigm
Bố cục **vertical stage + orbiting controls**: feed video nằm trong một sân khấu dọc có snap scroll; creator/caption neo ở góc trái dưới, action rail neo ở góc phải, thanh điều hướng nằm sát đáy. Trên desktop, sân khấu được đặt trong khung showcase và có rail phụ bên phải cho LIVE/Instagram.

## Signature Elements
- **VITAMIN mark**: biểu tượng play dạng capsule nghiêng, phát sáng tím ở góc logo.
- **LIVE beacon**: chấm tím nhấp nháy nhỏ cạnh nhãn LIVE, kèm viền pill mảnh.
- **Glass cards**: các panel phụ dùng nền trắng 4–7%, viền trắng 10% và blur nhẹ, không đổ bóng nặng.

## Interaction Philosophy
Chạm hoặc click vào video để pause/play. Khi đang phát, sân khấu giữ tối giản: chỉ còn video, trạng thái phát và âm thanh; title/caption cùng action rail được ẩn để không che nội dung. Khi pause, title nhỏ gọn và các action like/comment/share/save xuất hiện lại để người dùng thao tác. Nhấn đúp để like. Chuyển tab không reset trạng thái đã xem. Modal đăng nhập dùng lớp phủ tối và đường viền gradient tím để nối trực tiếp với reference screen.

## Animation
Feed snap mượt bằng CSS `scroll-snap-type`. Logo shimmer rất nhẹ khi tải. LIVE beacon pulse 2 giây. Các like/save có scale 1.08 trong 180ms; panel xuất hiện bằng translateY 8px + opacity. Tránh animation liên tục trên video để giảm phân tâm và hỗ trợ máy yếu. Video upload client-side chặn duration lớn hơn 30 phút.

## Typography System
Dùng Inter/system sans cho UI và metadata: 11–13px cho overline, 14–16px cho body, 20–26px cho tiêu đề. Wordmark dùng sans đậm, letter-spacing 0.12em; phần `.LIVE` màu tím. CTA dùng chữ hoa nhẹ, trọng lượng 750.

## Brand Essence
Nền tảng video sống dành cho creator và người xem muốn khám phá nhanh, kết nối trực tiếp với nhịp nội dung Instagram. **Nhanh, rực, gần.**

## Brand Voice
Ngắn, có năng lượng, không nói quá. Ví dụ: “Bắt đúng nhịp.” và “Đang có gì nóng trên feed?”

## Wordmark & Logo
Logo là wordmark `VITAMIN.LIVE` với dấu chấm như một LED tím. Mark phụ là capsule play màu tím gradient, dùng trong avatar app và nút home.

## Signature Brand Color
**Vitamin Violet — #8B5CFF**, tím điện hơi xanh, đủ nổi trên nền đen và khác biệt với magenta thuần.

## Kiến trúc ứng dụng
Frontend React/Vite hiện render một route `/` qua `Home.tsx`, dùng state cục bộ cho prototype feed và modal. Dữ liệu feed, LIVE, creator, hashtag là các collection typed trong page để dễ thay bằng tRPC/API sau này. Backend/server được bật trong project để dành chỗ cho Instagram OAuth/API, nhưng prototype không gọi API ngoài và không lưu token.

## Video delivery & caching
Video feed dùng endpoint cùng domain `/api/media/stream/:id` thay vì gọi trực tiếp nguồn ngoài. Endpoint chuyển tiếp header `Range`, trả `206 Partial Content` khi trình duyệt seek/buffer theo đoạn, đồng thời đặt `Accept-Ranges`, `Vary: Range` và `Cache-Control: public, max-age=60, s-maxage=3600, stale-while-revalidate=86400` để browser/CDN tái sử dụng các đoạn đã tải. `preload="auto"` giúp bắt đầu buffer sớm hơn nhưng không tải toàn bộ video 30 phút ngay lập tức. Upload video lâu dài dùng presigned PUT URL từ helper object storage trong `server/storage.ts`; browser upload thẳng lên `public/videos/...` sau khi server xác thực phiên và kiểm tra MIME, nên Express không phải nhận toàn bộ bytes. Response upload trả object key và stable public URL để bước tiếp theo có thể lưu metadata vào database. Không lưu media lớn trong Git hoặc filesystem tạm của container.
