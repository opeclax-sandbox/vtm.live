# VITAMIN.LIVE — API Endpoint cho đồng bộ và phát video tự động

> Phiên bản tài liệu: 1.0  
> Trạng thái: API media cơ bản đã triển khai; API đồng bộ/recommendation nâng cao là thiết kế đề xuất.  
> Base URL local: `http://localhost:3000`.

## 1. Phạm vi và trạng thái

Tài liệu này mô tả:

1. **API đã triển khai**: health, public runtime config, HTTP Range media proxy và presigned object-storage upload.
2. **API đề xuất**: source connectors, OAuth source account, webhooks, sync jobs, media ingestion, event tracking và feed recommendation.

Instagram API thật chưa được cấu hình. Không có endpoint nào trong project hiện tại được phép dùng cookie Instagram, private endpoint hoặc scraping feed cá nhân hóa.

## 2. Quy ước chung

### 2.1 Content type

Request JSON:

```http
Content-Type: application/json
Accept: application/json
```

Media endpoint trả `video/*` thay vì JSON thành công.

### 2.2 Authentication

- Endpoint public: không cần đăng nhập.
- Endpoint upload: cần session xác thực qua `sdk.authenticateRequest(req)`.
- Endpoint source/sync/admin đề xuất: dùng session người dùng hoặc server-to-server API key; token nguồn phải lưu server-side, không trả về browser.

### 2.3 Error format

```json
{
  "error": "Mô tả lỗi ngắn gọn",
  "code": "OPTIONAL_MACHINE_CODE",
  "requestId": "optional-request-id"
}
```

### 2.4 HTTP status

| Status | Ý nghĩa |
|---|---|
| `200` | Thành công |
| `201` | Tạo resource thành công |
| `202` | Đã nhận job/event, xử lý bất đồng bộ |
| `206` | Trả một phần byte range của video |
| `400` | Request hoặc dữ liệu không hợp lệ |
| `401` | Chưa xác thực hoặc token hết hạn |
| `403` | Đã xác thực nhưng không đủ quyền |
| `404` | Không tìm thấy resource |
| `409` | Trùng idempotency key hoặc resource đã tồn tại |
| `413` | Payload/file vượt giới hạn |
| `429` | Rate limit; client phải tôn trọng `Retry-After` |
| `500` | Lỗi server |
| `502/503` | Upstream hoặc storage tạm thời không sẵn sàng |

## 3. API đã triển khai

### 3.1 Health check

```http
GET /api/health
```

Không cần authentication.

Response `200`:

```json
{
  "status": "ok"
}
```

Dùng cho readiness check, deployment và monitoring. Không dùng endpoint này để kiểm tra Instagram token.

### 3.2 Public runtime config

```http
GET /api/platform/config.js
```

Trả JavaScript runtime config chỉ chứa các giá trị được phép công khai. Response hiện được đặt `Cache-Control: no-store`.

Không đưa access token, Meta App Secret, storage secret hoặc database URL vào response.

### 3.3 Phát video với HTTP Range

```http
GET /api/media/stream/:id
HEAD /api/media/stream/:id
```

Path parameter:

| Tên | Kiểu | Mô tả |
|---|---|---|
| `id` | string | ID video đã đăng ký trong `VIDEO_SOURCES` hiện tại |

Request ví dụ:

```bash
curl -i \
  -H 'Range: bytes=0-1048575' \
  http://localhost:3000/api/media/stream/mt-baker
```

Response thành công có thể giữ status `206` và forward các header media:

```http
HTTP/1.1 206 Partial Content
Content-Type: video/mp4
Accept-Ranges: bytes
Content-Length: 1048576
Content-Range: bytes 0-1048575/12345678
Cache-Control: public, max-age=60, s-maxage=3600, stale-while-revalidate=86400
Vary: Range
ETag: "..."
Last-Modified: ...
X-Content-Type-Options: nosniff
```

Chính sách cache hiện tại:

- Browser cache khoảng 60 giây.
- Shared/CDN cache khoảng 1 giờ.
- `stale-while-revalidate` khoảng 24 giờ.
- `Vary: Range` để edge không trả nhầm đoạn byte.

Lỗi:

```json
HTTP/1.1 404 Not Found
{
  "error": "Video not found"
}
```

Hoặc:

```json
HTTP/1.1 502/503
{
  "error": "Video source unavailable"
}
```

Route hiện proxy một nguồn sample khai báo tĩnh. Production nên thay `VIDEO_SOURCES` bằng metadata trong database và URL object storage/CDN đã kiểm soát. Không proxy URL tùy ý do client gửi lên; phải chống SSRF bằng allowlist provider và storage key đã xác thực.

### 3.4 Cấp presigned PUT URL cho upload

```http
POST /api/media/upload-url
```

Bắt buộc session đăng nhập.

Request:

```json
{
  "filename": "my-live-video.mp4",
  "contentType": "video/mp4"
}
```

Validation hiện tại:

- `contentType` phải bắt đầu bằng `video/`.
- Filename được normalize NFKC, loại ký tự nguy hiểm và giới hạn khoảng 120 ký tự.
- Server tạo key ngẫu nhiên dưới vùng public storage.
- Thời lượng tối đa `1800` giây được trả về cho client; client phải kiểm tra duration trước khi upload.

Response `200`:

```json
{
  "key": "public/videos/my-live-video_a1b2c3d4.mp4",
  "uploadUrl": "https://signed-object-storage-url/...",
  "publicUrl": "/manus-storage/public/videos/my-live-video_a1b2c3d4.mp4",
  "maxDurationSeconds": 1800
}
```

Flow upload:

```text
1. Client đăng nhập.
2. Client gọi POST /api/media/upload-url.
3. Server xác thực và cấp signed PUT URL.
4. Client PUT bytes trực tiếp lên object storage.
5. Client dùng publicUrl để tạo/persist media record ở bước tiếp theo.
```

Upload trực tiếp:

```bash
curl -X PUT \
  -H 'Content-Type: video/mp4' \
  --upload-file ./video.mp4 \
  'SIGNED_UPLOAD_URL'
```

Các lỗi chính:

- `401`: `Đăng nhập để tải video lên`.
- `400`: `Chỉ chấp nhận tệp video`.
- `503`: `Object storage hiện chưa sẵn sàng`.

Production cần thêm `POST /api/media` để lưu metadata sau PUT, kiểm tra object tồn tại, lấy duration bằng worker, moderation và chuyển trạng thái `pending` thành `approved`.

## 4. API đề xuất cho source account và đồng bộ

Các endpoint trong phần này **chưa được triển khai**. Đây là contract đề xuất để implement connector hợp lệ với Instagram professional account, creator upload hoặc partner feed.

### 4.1 Tạo source connection

```http
POST /api/sources
```

Bắt buộc người dùng đăng nhập.

Request:

```json
{
  "provider": "instagram",
  "connectionMode": "oauth",
  "displayName": "Instagram của tôi"
}
```

Response `201`:

```json
{
  "sourceId": "src_01H...",
  "provider": "instagram",
  "status": "authorization_required",
  "authorizeUrl": "https://provider.example/oauth/authorize?..."
}
```

Không trả access token trong response.

### 4.2 Callback OAuth

```http
GET /api/sources/:sourceId/oauth/callback?code=...&state=...
```

Xử lý server-side:

1. Kiểm tra `state` chống CSRF.
2. Đổi authorization code lấy token.
3. Lưu token được mã hóa hoặc qua secret manager.
4. Lấy account ID và quyền đã cấp.
5. Đặt trạng thái source thành `connected` hoặc `permission_required`.
6. Redirect về giao diện kết nối.

Response browser có thể là redirect, không trả token thô.

### 4.3 Xem source connections

```http
GET /api/sources
```

Response `200`:

```json
{
  "items": [
    {
      "sourceId": "src_01H...",
      "provider": "instagram",
      "providerAccountId": "ig_business_id",
      "displayName": "Instagram của tôi",
      "status": "connected",
      "lastSyncAt": "2026-12-19T12:00:00Z",
      "nextSyncAt": "2026-12-19T12:05:00Z",
      "rightsMode": "owner_account"
    }
  ]
}
```

Không trả access token, refresh token hoặc ingest key.

### 4.4 Ngắt kết nối source

```http
DELETE /api/sources/:sourceId
```

Response `204` nếu ngắt thành công.

Tác vụ cần thực hiện:

- Revoke hoặc xóa token reference.
- Dừng sync job mới.
- Giữ hoặc gỡ media tùy quyền sử dụng và chính sách retention.
- Xóa source khỏi candidate pool.

### 4.5 Nhận webhook từ provider

```http
GET /api/webhooks/:provider
POST /api/webhooks/:provider
```

`GET` dùng để verify callback theo yêu cầu provider.

`POST` phải:

1. Kiểm tra chữ ký request.
2. Trả `2xx` nhanh.
3. Ghi `eventId` để chống duplicate.
4. Đẩy payload vào queue.
5. Worker mới gọi API provider lấy dữ liệu chi tiết.

Response nhận event:

```json
{
  "accepted": true
}
```

Không tải video hoặc xử lý nặng trực tiếp trong webhook request.

### 4.6 Tạo sync job thủ công

```http
POST /api/sources/:sourceId/sync
```

Request:

```json
{
  "mode": "incremental",
  "cursor": null,
  "maxItems": 20
}
```

Header khuyến nghị:

```http
Idempotency-Key: sync-src_01H-20261219-001
```

Response `202`:

```json
{
  "jobId": "job_01H...",
  "status": "queued",
  "sourceId": "src_01H..."
}
```

Các mode:

- `incremental`: chỉ lấy media mới sau cursor cuối.
- `backfill`: lấy một khoảng lịch sử được phép.
- `metadata_only`: chỉ đồng bộ metadata, không tải media.

### 4.7 Xem trạng thái sync job

```http
GET /api/sync/jobs/:jobId
```

Response:

```json
{
  "jobId": "job_01H...",
  "sourceId": "src_01H...",
  "status": "running",
  "discovered": 12,
  "downloaded": 7,
  "transcoded": 4,
  "published": 3,
  "failed": 1,
  "nextRetryAt": null,
  "lastError": null
}
```

Trạng thái job:

```text
queued -> running -> completed
                 -> partial
                 -> failed
                 -> cancelled
```

### 4.8 Liệt kê source media

```http
GET /api/sources/:sourceId/media?status=published&cursor=...
```

Query parameters:

| Tên | Mô tả |
|---|---|
| `status` | `discovered`, `pending_rights`, `downloading`, `processing`, `published`, `blocked`, `removed` |
| `cursor` | Cursor phân trang opaque |
| `limit` | Giới hạn 1–100 |

Response:

```json
{
  "items": [
    {
      "mediaId": "srcmedia_01H...",
      "providerMediaId": "provider-media-id",
      "title": "Video của creator",
      "durationSeconds": 92,
      "publishedAt": "2026-12-19T11:30:00Z",
      "rightsStatus": "authorized",
      "syncStatus": "published",
      "videoId": "vid_01H..."
    }
  ],
  "nextCursor": "opaque-cursor"
}
```

## 5. API media ingestion và phát tự động đề xuất

### 5.1 Tạo media record sau upload/import

```http
POST /api/media
```

Request:

```json
{
  "storageKey": "public/videos/my-video_a1b2c3d4.mp4",
  "sourceType": "creator_upload",
  "sourceMediaId": null,
  "title": "Tiêu đề video",
  "caption": "Mô tả",
  "durationSeconds": 120,
  "topics": ["music", "live"],
  "rights": {
    "status": "owner_owned",
    "ownerId": "user_01H..."
  }
}
```

Server phải kiểm tra:

- Caller có quyền với `storageKey`.
- Object tồn tại trong storage.
- `durationSeconds <= 1800`.
- MIME type là video.
- Không trùng `sourceMediaId`.
- Rights record hợp lệ.

Response `201`:

```json
{
  "videoId": "vid_01H...",
  "status": "processing",
  "maxDurationSeconds": 1800
}
```

### 5.2 Trạng thái media

```http
GET /api/media/:videoId
```

Response:

```json
{
  "videoId": "vid_01H...",
  "status": "published",
  "durationSeconds": 120,
  "playback": {
    "type": "range_mp4",
    "url": "/api/media/stream/vid_01H..."
  },
  "thumbnailUrl": "/manus-storage/public/thumbnails/vid_01H....jpg",
  "rightsStatus": "authorized",
  "createdAt": "2026-12-19T12:00:00Z"
}
```

Khi có adaptive bitrate, `playback.type` có thể là `hls` và trả `manifestUrl` thay vì chỉ Range MP4.

### 5.3 Lấy feed tự động

```http
GET /api/feed?surface=for_you&sessionId=...&cursor=...&limit=10
```

Không bắt buộc login. `sessionId` phải là ID ngẫu nhiên do VITAMIN.LIVE tạo, không phải token Instagram.

Query parameters:

| Tên | Giá trị |
|---|---|
| `surface` | `for_you`, `hot`, `latest`, `live`, `long_form` |
| `sessionId` | Anonymous session ID hoặc user session ID |
| `cursor` | Cursor opaque |
| `limit` | 1–20, mặc định 10 |

Response:

```json
{
  "items": [
    {
      "videoId": "vid_01H...",
      "impressionId": "imp_01H...",
      "title": "Video nổi bật",
      "caption": "...",
      "durationSeconds": 120,
      "creator": {
        "id": "creator_01H...",
        "displayName": "Creator"
      },
      "playback": {
        "type": "range_mp4",
        "url": "/api/media/stream/vid_01H..."
      },
      "ranking": {
        "surface": "for_you",
        "reason": "Đang được xem nhiều"
      }
    }
  ],
  "nextCursor": "opaque-cursor",
  "cacheTtlSeconds": 30
}
```

Không trả raw score nội bộ, access token hoặc thông tin moderation nhạy cảm.

### 5.4 Ghi event xem và tương tác

```http
POST /api/events
```

Request:

```json
{
  "impressionId": "imp_01H...",
  "videoId": "vid_01H...",
  "sessionId": "anon_01H...",
  "events": [
    {
      "type": "watch_progress",
      "positionSeconds": 38,
      "createdAt": "2026-12-19T12:01:10Z"
    },
    {
      "type": "like",
      "positionSeconds": 38,
      "createdAt": "2026-12-19T12:01:11Z"
    }
  ]
}
```

Event hợp lệ:

```text
feed_impression
play_start
watch_2s
watch_25
watch_50
watch_75
watch_95
complete
pause
seek
skip
rewatch
like
comment
share
follow_creator
not_interested
report
live_join
live_leave
```

Response `202`:

```json
{
  "accepted": true,
  "eventBatchId": "evt_01H..."
}
```

Không dùng event client làm bằng chứng duy nhất cho view hợp lệ. Worker phải lọc bot, refresh bất thường và lượt xem dưới ngưỡng tối thiểu.

### 5.5 Báo cáo hoặc không quan tâm

```http
POST /api/videos/:videoId/feedback
```

Request:

```json
{
  "type": "not_interested",
  "sessionId": "anon_01H...",
  "reason": "not_relevant"
}
```

`type` có thể là `not_interested`, `report`, `copyright_claim`.

Response `202`:

```json
{
  "accepted": true
}
```

## 6. Rate limit, retry và idempotency

### 6.1 Client feed

- Feed request: khoảng 60 request/phút/session.
- Event batch: gộp event, không gửi một request cho mỗi frame video.
- Upload URL: giới hạn theo user/IP.
- Khi nhận `429`, đọc `Retry-After` và không retry ngay lập tức.

### 6.2 Provider sync

Connector phải tôn trọng quota của từng provider:

```text
429 -> đọc Retry-After -> reschedule job
5xx/timeout -> exponential backoff + jitter
401 -> refresh token hoặc chuyển permission_required
403 -> dừng connector và yêu cầu cấp quyền lại
404 -> đánh dấu media/account đã bị xóa
```

Công thức retry:

```text
delay = min(maxDelay, baseDelay * 2^attempt) + randomJitter
```

### 6.3 Idempotency

Các endpoint tạo job/import nên nhận:

```http
Idempotency-Key: unique-client-operation-id
```

Unique key cho source media:

```text
(provider, provider_account_id, provider_media_id)
```

Không tạo bản sao nếu cùng media đã tồn tại.

## 7. Security và quyền sử dụng

- Token nguồn chỉ lưu server-side, mã hóa hoặc dùng secret manager.
- Không log access token, refresh token, App Secret, ingest key hoặc signed URL đầy đủ.
- Kiểm tra chữ ký webhook.
- Kiểm tra `state` trong OAuth callback.
- Dùng allowlist provider để tránh SSRF.
- Tách vùng public và private storage.
- Mọi source media phải có `rightsStatus`.
- Khi rights bị thu hồi, gỡ video khỏi feed cache và chặn đề xuất ngay.
- Không lấy feed Instagram cá nhân hóa bằng cookie hoặc endpoint private.

## 8. Database và worker cần triển khai

Project hiện đang tắt database. Các bảng tối thiểu:

```text
source_accounts
source_media
sync_jobs
media_assets
rights_records
video_events
video_daily_stats
session_profiles
recommendation_impressions
```

Worker đề xuất:

```text
Webhook Worker
Sync Worker
Media Download Worker
Transcode Worker
Moderation/Anti-fraud Worker
Stats Aggregation Worker
Hot Score Worker
Feed Cache Worker
```

## 9. Ví dụ end-to-end upload và phát

```bash
# 1. Xin signed upload URL — cần session cookie
curl -X POST http://localhost:3000/api/media/upload-url \
  -H 'Content-Type: application/json' \
  -H 'Cookie: SESSION_COOKIE' \
  -d '{"filename":"demo.mp4","contentType":"video/mp4"}'

# 2. Upload trực tiếp — dùng uploadUrl trong response
curl -X PUT \
  -H 'Content-Type: video/mp4' \
  --upload-file ./demo.mp4 \
  'SIGNED_UPLOAD_URL'

# 3. Phát theo byte range
curl -i \
  -H 'Range: bytes=0-1048575' \
  http://localhost:3000/api/media/stream/VIDEO_ID

# 4. Khi recommendation API được triển khai
curl 'http://localhost:3000/api/feed?surface=for_you&sessionId=anon_demo&limit=10'
```

## 10. Ma trận triển khai

| Nhóm | Hiện tại | Bước kế tiếp |
|---|---|---|
| Health/config | Đã có | Thêm metrics nếu cần |
| Range MP4 | Đã có | Đổi sang storage metadata + CDN |
| Presigned upload | Đã có | Thêm media record và processing job |
| Database media | Chưa có | Bật database và migration |
| Source OAuth | Chưa có | Chọn Unified Login/connector chính thức |
| Webhook | Chưa có | HTTPS callback + signature validation |
| Sync worker | Chưa có | Queue + quota/backoff |
| Recommendation feed | Chưa có | Candidate + ranking + diversity |
| HLS/WebRTC live | Chưa có | Media plane RTMP ingest và transcoding |
