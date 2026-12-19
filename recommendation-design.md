# Thiết kế thuật toán đề xuất video hot cho VITAMIN.LIVE

## 1. Mục tiêu

VITAMIN.LIVE tự tạo bảng xếp hạng video từ dữ liệu nội bộ: lượt xem có chất lượng, thời gian xem, tỷ lệ xem tiếp, lượt thích, bình luận, chia sẻ, theo dõi creator, báo cáo và độ mới. Không lấy feed đề xuất cá nhân của Instagram.

## 2. Các loại feed

- **Dành cho bạn**: cá nhân hóa theo session/người dùng và lịch sử tương tác.
- **Đang hot**: video tăng trưởng tốt trên toàn nền tảng trong cửa sổ 1 giờ, 6 giờ và 24 giờ.
- **Mới nhất**: ưu tiên nội dung mới, có bộ lọc chất lượng tối thiểu.
- **Đang LIVE**: livestream đang hoạt động, xếp theo viewer hợp lệ, thời gian xem và mức tương tác.
- **Video dài**: shelf riêng cho video 5–30 phút, dùng tỷ lệ giữ chân và thời gian xem chuẩn hóa, không để video ngắn luôn thắng vì completion rate cao hơn.

## 3. Sự kiện cần thu thập

Mỗi lần hiển thị phải có `impression_id`. Ghi các sự kiện: `feed_impression`, `play_start`, `watch_2s`, `watch_25`, `watch_50`, `watch_75`, `watch_95`, `complete`, `pause`, `seek`, `skip`, `rewatch`, `like`, `comment`, `share`, `follow_creator`, `not_interested`, `report`, `live_join` và `live_leave`.

Không gửi dữ liệu định danh không cần thiết. Với người xem chưa đăng nhập, dùng `anonymous_session_id` ngẫu nhiên trong cookie/local storage; cho phép xóa hoặc tắt cá nhân hóa.

## 4. Điểm video hot — MVP

Dùng các giá trị đã chuẩn hóa và làm mượt Bayes để video ít view không bị dao động quá lớn:

```text
quality_rate = bayes_rate(positive_actions, impressions)
retention    = weighted_watch_ratio(video_length, watch_seconds)
velocity     = growth_rate(valid_views, last_1h, previous_1h)
freshness    = exp(-age_hours / 18)

hot_score =
  0.28 * log1p(valid_watch_seconds_per_impression)
+ 0.22 * retention
+ 0.16 * velocity
+ 0.10 * share_rate
+ 0.08 * comment_rate
+ 0.07 * like_rate
+ 0.05 * rewatch_rate
+ 0.04 * freshness
- 0.20 * skip_rate
- 0.35 * report_rate
- 0.10 * duplicate_penalty
```

`valid_views` chỉ tính sau khi người xem xem tối thiểu 2 giây và loại bỏ các lượt phát lặp bất thường, bot, refresh liên tục hoặc cùng IP/device trong ngưỡng đáng ngờ.

Không dùng raw total views làm tín hiệu chính vì video cũ, creator lớn và video được nhúng ngoài hệ thống sẽ luôn thắng.

## 5. Cá nhân hóa

Điểm cuối cho một người dùng hoặc anonymous session:

```text
final_score =
  0.45 * hot_score
+ 0.25 * topic_affinity
+ 0.12 * creator_affinity
+ 0.08 * format_affinity
+ 0.10 * exploration_score
+ diversity_bonus
- repetition_penalty
- safety_penalty
```

- `topic_affinity`: chủ đề người xem thường xem hết hoặc xem lại.
- `creator_affinity`: creator đã thích, theo dõi hoặc xem nhiều.
- `format_affinity`: video ngắn/dài, LIVE, âm thanh, tỷ lệ khung hình.
- `exploration_score`: khoảng 10% slot thử nội dung mới để tránh feed bị kẹt.
- `diversity_bonus`: giới hạn số video liên tiếp của cùng creator/chủ đề.
- `repetition_penalty`: giảm điểm nếu video đã xuất hiện gần đây hoặc bị bỏ qua nhiều lần.

Khi chưa có lịch sử, dùng cold-start: 50% hot toàn nền tảng, 25% mới có tín hiệu tốt, 15% theo khu vực/ngôn ngữ nếu người dùng cho phép, 10% exploration.

## 6. Candidate generation và xếp hạng

Không xếp hạng toàn bộ kho video trong mỗi request. Tạo candidate pool khoảng 300–1.000 video từ:

1. Top hot trong 1h/6h/24h.
2. Video mới có chất lượng tối thiểu.
3. Creator người dùng theo dõi hoặc đã tương tác.
4. Topic/hashtag người dùng quan tâm.
5. LIVE đang hoạt động.
6. 10% nội dung khám phá ngẫu nhiên có kiểm soát.

Sau đó áp dụng filter an toàn, quyền riêng tư, bản quyền, moderation và deduplication; cuối cùng mới tính `final_score` và trả 10–20 video mỗi lần cuộn.

## 7. Long-form và video 30 phút

Để video 30 phút không bị bất lợi:

- Dùng `watched_seconds / expected_watch_seconds`, không chỉ dùng completion rate.
- Theo dõi retention theo các mốc 10%, 25%, 50%, 75% và 90%.
- Tạo preview/thumbnail chính xác, bitrate adaptive và resume position.
- Có shelf “Xem dài hơn” riêng.
- Không tính pause khi người dùng chuyển tab là skip ngay.
- Đánh giá video dài bằng `qualified_watch_minutes_per_impression` nhưng giới hạn ảnh hưởng để creator không câu thời lượng.

## 8. Chống gian lận và chất lượng

- Giới hạn tốc độ like/comment/share theo account, session, IP và device fingerprint ở mức bảo vệ quyền riêng tư.
- Không tính lượt xem dưới 2 giây vào hot score.
- Giảm điểm khi report tăng đột biến, nội dung trùng lặp, re-upload không có quyền hoặc metadata spam.
- Dùng hàng đợi moderation cho video mới và giữ trạng thái `pending/approved/rejected`.
- Mỗi creator chỉ chiếm tối đa 2 vị trí trong 10 video đầu; một chủ đề không quá 40% feed đầu.
- Tạo kill switch để loại video/creator vi phạm khỏi mọi candidate pool.

## 9. Dữ liệu và hạ tầng cần thêm

Project hiện đang tắt database. MVP nên bật database và thêm các bảng:

- `videos`: metadata, duration, status, creator, topic, storage key.
- `video_events`: event append-only, timestamp, session, video, position, impression.
- `video_daily_stats`: views hợp lệ, watch seconds, retention, likes, shares, reports.
- `creator_stats`: quality, trust, growth, moderation state.
- `session_profiles`: topic/creator/format affinities cho người chưa đăng nhập.
- `recommendation_impressions`: dùng để đo ranking và A/B test.

Redis có thể dùng sau cho counters nóng, top-K cache và feed cache; object storage tiếp tục giữ file video và CDN/cache tiếp tục phục vụ media.

## 10. Lộ trình triển khai

### Giai đoạn 1 — MVP

Bật database, ghi event, tạo thống kê theo giờ, tính `hot_score` bằng job định kỳ 1–5 phút, trả feed bằng rule-based ranking và cache 30–60 giây.

### Giai đoạn 2 — Cá nhân hóa

Tạo session profile, affinity theo chủ đề/creator/format, exploration 10%, diversity và A/B test các trọng số.

### Giai đoạn 3 — Machine learning

Khi có đủ impression và outcome, huấn luyện learning-to-rank hoặc model dự đoán xác suất xem tiếp/chia sẻ. Model chỉ thay bước scoring; candidate generation, moderation và diversity vẫn giữ riêng để dễ kiểm soát.

## 11. KPI cần theo dõi

- Qualified watch seconds per impression.
- Tỷ lệ xem tiếp sau 2 giây và 5 giây.
- Retention tại 25/50/75/95%.
- Share rate, follow-creator rate và session length.
- Skip/report rate.
- Độ đa dạng creator/chủ đề.
- Tỷ lệ cache hit và thời gian phản hồi feed.
- So sánh A/B với feed hiện tại, không chỉ nhìn tổng lượt xem.
