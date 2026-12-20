# VITAMIN.LIVE — API upload video

> Phiên bản tài liệu: 1.0
> Trạng thái: đã triển khai ở server và client mobile
> Base URL local: `http://localhost:3000`

Tài liệu này mô tả luồng upload video trực tiếp lên object storage bằng signed PUT URL. API không nhận toàn bộ binary video qua application server. Server chỉ xác thực người dùng, kiểm tra metadata, tạo upload session và cấp URL tạm thời cho trình duyệt.

## 1. Luồng upload

Client thực hiện các bước sau:

1. Đọc metadata video trên thiết bị.
2. Gửi tên file, MIME type và kích thước tới `POST /api/media/uploads`.
3. Nhận `sessionId` và `uploadUrl` có chữ ký.
4. Gửi `PUT` trực tiếp tới `uploadUrl`.
5. Gọi `POST /api/media/uploads/:id/complete` với kích thước và thời lượng đã xác nhận.
6. Nhận trạng thái `ready` hoặc truy vấn lại bằng `GET /api/media/uploads/:id`.

```text
Mobile client
    │
    │ 1. POST /api/media/uploads
    ▼
VITAMIN.LIVE API ── 2. presign PUT ──► Object storage
    │                                      ▲
    │ 3. sessionId + uploadUrl             │
    └─────────────────────────────────────┘
             4. PUT binary trực tiếp
    │
    │ 5. POST /complete
    ▼
Trạng thái ready / processing / failed
```

## 2. Quy ước chung

### 2.1 Content type

Request JSON dùng:

```http
Content-Type: application/json
Accept: application/json
```

Request PUT tới object storage phải dùng đúng MIME type đã gửi khi tạo session. Client không được gửi video binary tới các endpoint JSON của VITAMIN.LIVE.

### 2.2 Authentication

Ba endpoint upload đều yêu cầu session xác thực:

- Cookie session do OAuth cung cấp.
- Hoặc `Authorization: Bearer <session-token>` trong môi trường Preview/WebView khi runtime đã cấp token.

Ví dụ header:

```http
Authorization: Bearer <session-token>
```

Server lấy người dùng bằng `sdk.authenticateRequest(req)`. Session upload được gắn với `ownerId`; người dùng khác không thể đọc hoặc hoàn tất session đó.

### 2.3 Giới hạn hiện tại

| Quy tắc | Giá trị |
|---|---:|
| MIME type | Phải bắt đầu bằng `video/` |
| Thời lượng tối đa | `1.800` giây, tương đương 30 phút |
| Kích thước tối đa | `4.294.967.296` byte, tương đương 4GB |
| Kích thước tối thiểu | Lớn hơn 0 byte |
| Tên file lưu trữ | Được chuẩn hóa, tối đa 120 ký tự |

Client kiểm tra sớm các giới hạn trên để báo lỗi trước khi tạo session. Server vẫn kiểm tra lại mọi giá trị vì dữ liệu từ client không được tin cậy.

### 2.4 Format lỗi

Các endpoint hiện trả lỗi theo dạng:

```json
{
  "error": "Mô tả lỗi bằng tiếng Việt"
}
```

Một số triển khai gateway có thể bổ sung `code` hoặc `requestId`. Client nên đọc trường `error` để hiển thị thông báo và dùng HTTP status để quyết định retry.

| Status | Trường hợp |
|---:|---|
| `200` | Hoàn tất session hoặc đọc trạng thái thành công |
| `201` | Tạo upload session thành công |
| `400` | MIME type, kích thước hoặc thời lượng không hợp lệ |
| `401` | Chưa đăng nhập hoặc session hết hạn |
| `404` | Session không tồn tại hoặc không thuộc người dùng hiện tại |
| `410` | Client gọi endpoint upload cũ đã ngừng sử dụng |
| `503` | Object storage hoặc dịch vụ presign chưa sẵn sàng |

## 3. Tạo upload session

### Request

```http
POST /api/media/uploads
Authorization: Bearer <session-token>
Content-Type: application/json
```

Body:

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---:|---|
| `filename` | string | Có | Tên file gốc từ thiết bị |
| `contentType` | string | Có | MIME type, ví dụ `video/mp4` |
| `sizeBytes` | integer | Có | Kích thước binary tính bằng byte |

Ví dụ:

```bash
curl -X POST http://localhost:3000/api/media/uploads \
  -H 'Authorization: Bearer <session-token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "filename": "dalat-night-walk.mp4",
    "contentType": "video/mp4",
    "sizeBytes": 52428800
  }'
```

### Response `201`

```json
{
  "sessionId": "9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f",
  "status": "pending",
  "key": "public/videos/42/dalat-night-walk_a1b2c3d4.mp4",
  "uploadUrl": "https://storage.example/signed-put-url",
  "publicUrl": "/manus-storage/public/videos/42/dalat-night-walk_a1b2c3d4.mp4",
  "maxDurationSeconds": 1800
}
```

Ý nghĩa các trường:

| Trường | Mô tả |
|---|---|
| `sessionId` | ID dùng cho các request complete và status |
| `status` | Trạng thái ban đầu của session, hiện là `pending` |
| `key` | Object key do server tạo; client không tự thay đổi |
| `uploadUrl` | Signed PUT URL dùng một lần hoặc trong thời gian ngắn tùy storage provider |
| `publicUrl` | URL ứng dụng dùng sau khi video sẵn sàng phát |
| `maxDurationSeconds` | Giới hạn thời lượng do server công bố |

### Lỗi thường gặp

MIME type không phải video:

```http
400 Bad Request
```

```json
{
  "error": "Chỉ chấp nhận tệp video"
}
```

Kích thước không hợp lệ hoặc vượt quá 4GB:

```http
400 Bad Request
```

```json
{
  "error": "Kích thước video không hợp lệ hoặc vượt quá 4GB"
}
```

Storage không cấp được signed URL:

```http
503 Service Unavailable
```

```json
{
  "error": "Object storage hiện chưa sẵn sàng"
}
```

## 4. Upload binary trực tiếp lên object storage

Client dùng `uploadUrl` nhận được từ bước tạo session. Không gửi request này qua Base URL của VITAMIN.LIVE.

```http
PUT <uploadUrl>
Content-Type: video/mp4
Content-Length: 52428800

<video binary>
```

Ví dụ JavaScript trên browser:

```ts
const response = await fetch(session.uploadUrl, {
  method: "PUT",
  headers: {
    "Content-Type": file.type,
  },
  body: file,
});

if (!response.ok) {
  throw new Error("Object storage từ chối file video");
}
```

Client nên giữ nguyên `Content-Type` đã gửi ở bước tạo session. Nếu storage provider ký cả header này, việc thay đổi MIME type sẽ làm chữ ký không hợp lệ.

Ứng dụng không nên ghi access key, secret key hoặc storage credential vào browser. Browser chỉ nhận signed URL có thời hạn.

## 5. Hoàn tất upload và xác nhận metadata

Request này xác nhận rằng binary đã được PUT thành công và gửi metadata được đọc từ file trên thiết bị.

### Request

```http
POST /api/media/uploads/:id/complete
Authorization: Bearer <session-token>
Content-Type: application/json
```

Path parameter:

| Tên | Kiểu | Mô tả |
|---|---|---|
| `id` | UUID string | Giá trị `sessionId` từ bước tạo session |

Body:

| Trường | Kiểu | Bắt buộc | Mô tả |
|---|---|---:|---|
| `sizeBytes` | integer | Có | Phải trùng kích thước lúc tạo session |
| `durationSeconds` | number | Có | Thời lượng video, lớn hơn 0 và không quá 1.800 |

Ví dụ:

```bash
curl -X POST \
  http://localhost:3000/api/media/uploads/9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f/complete \
  -H 'Authorization: Bearer <session-token>' \
  -H 'Content-Type: application/json' \
  -d '{
    "sizeBytes": 52428800,
    "durationSeconds": 184.52
  }'
```

### Response `200`

```json
{
  "sessionId": "9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f",
  "status": "ready",
  "publicUrl": "/manus-storage/public/videos/42/dalat-night-walk_a1b2c3d4.mp4"
}
```

API kiểm tra hai điều kiện trước khi chuyển session sang xử lý:

1. `sizeBytes` phải là số nguyên an toàn và trùng với session.
2. `durationSeconds` phải lớn hơn 0 và không vượt quá 1.800.

Lỗi kích thước không khớp:

```http
400 Bad Request
```

```json
{
  "error": "Kích thước video không khớp phiên upload"
}
```

Lỗi thời lượng:

```http
400 Bad Request
```

```json
{
  "error": "Thời lượng video phải từ 0 đến 30 phút"
}
```

## 6. Đọc trạng thái upload

### Request

```http
GET /api/media/uploads/:id
Authorization: Bearer <session-token>
Accept: application/json
```

Ví dụ:

```bash
curl http://localhost:3000/api/media/uploads/9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f \
  -H 'Authorization: Bearer <session-token>'
```

### Response `200`

```json
{
  "sessionId": "9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f",
  "status": "ready",
  "filename": "dalat-night-walk_a1b2c3d4.mp4",
  "sizeBytes": 52428800,
  "durationSeconds": 184.52,
  "publicUrl": "/manus-storage/public/videos/42/dalat-night-walk_a1b2c3d4.mp4",
  "errorMessage": null
}
```

Khi session lỗi:

```json
{
  "sessionId": "9f3d4e7e-2a31-4d14-bb5a-7b68ad6e2c0f",
  "status": "failed",
  "filename": "dalat-night-walk_a1b2c3d4.mp4",
  "sizeBytes": 52428800,
  "durationSeconds": null,
  "publicUrl": "/manus-storage/public/videos/42/dalat-night-walk_a1b2c3d4.mp4",
  "errorMessage": "Thông tin lỗi xử lý video"
}
```

Client có thể poll endpoint này khi API trả `processing`. Khoảng cách poll đề xuất là 1–3 giây. Client dừng poll khi nhận `ready` hoặc `failed`.

## 7. State machine

```text
pending
   │ PUT object thành công + gọi complete
   ▼
uploaded ──► processing ──► ready
                    │
                    └────────► failed
```

| Trạng thái | Ý nghĩa | Client nên làm gì |
|---|---|---|
| `pending` | Đã tạo session và có signed URL | Upload binary tới `uploadUrl` |
| `uploaded` | Object storage đã nhận binary | Gọi endpoint complete |
| `processing` | Server hoặc worker đang kiểm tra/transcode | Poll endpoint status |
| `ready` | Video có thể được đưa vào feed | Hiển thị thành công hoặc refresh feed |
| `failed` | Xử lý thất bại | Hiển thị lỗi và cho phép tạo session mới |

Ở phiên bản hiện tại, server chuyển từ bước metadata validation sang `processing` rồi `ready` trong cùng request complete. Transcoding worker và HLS sẽ được nối vào khoảng giữa hai trạng thái này ở bước triển khai tiếp theo.

## 8. Ví dụ client đầy đủ

```ts
type CreateUploadResponse = {
  sessionId: string;
  status: "pending";
  key: string;
  uploadUrl: string;
  publicUrl: string;
  maxDurationSeconds: number;
};

type CompleteResponse = {
  sessionId: string;
  status: "ready" | "processing";
  publicUrl: string;
};

async function uploadVideo(file: File, durationSeconds: number) {
  const createResponse = await fetch("/api/media/uploads", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      contentType: file.type,
      sizeBytes: file.size,
    }),
  });

  const session = (await createResponse.json()) as CreateUploadResponse & { error?: string };
  if (!createResponse.ok) throw new Error(session.error || "Không thể tạo upload session");

  const putResponse = await fetch(session.uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": file.type },
    body: file,
  });
  if (!putResponse.ok) throw new Error("Upload object storage thất bại");

  const completeResponse = await fetch(`/api/media/uploads/${session.sessionId}/complete`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      sizeBytes: file.size,
      durationSeconds,
    }),
  });

  const completed = (await completeResponse.json()) as CompleteResponse & { error?: string };
  if (!completeResponse.ok) throw new Error(completed.error || "Không thể hoàn tất upload");
  return completed;
}
```

## 9. Retry và idempotency

Client có thể retry các request tạo session khi nhận `503`, nhưng mỗi lần retry hiện tạo một session mới. Client phải bỏ session cũ nếu đã nhận được `sessionId` nhưng upload thất bại.

PUT tới signed URL có thể retry nếu URL còn hạn. Nếu URL hết hạn hoặc storage trả lỗi chữ ký, client phải tạo session mới thay vì tự sửa URL.

Endpoint complete hiện chưa có idempotency key riêng. Client không nên gửi đồng thời nhiều request complete cho cùng một session. Nếu request complete timeout sau khi server đã xử lý, client nên gọi `GET /api/media/uploads/:id` trước khi tạo session mới.

## 10. Bảo mật và quyền truy cập

- Server tự tạo storage key theo `ownerId` và tên file đã chuẩn hóa.
- Client không được tự truyền storage key để ghi đè object khác.
- Người dùng chỉ đọc được session thuộc `ownerId` của mình.
- Signed URL không được lưu vào log, analytics hoặc query history.
- Access token của object storage chỉ tồn tại ở server.
- MIME type từ client chỉ là tín hiệu ban đầu; bước transcoding phải kiểm tra lại codec và container bằng worker.
- Video cần được quét nội dung và kiểm tra quyền sở hữu trước khi đưa vào feed công khai.

## 11. Tình trạng triển khai và phần tiếp theo

Đã triển khai:

- Signed PUT URL từ object storage.
- Upload session API.
- Validate MIME type, kích thước và thời lượng.
- Complete/status API.
- Giao diện upload mobile.
- Unit test state machine.
- Playwright E2E test mô phỏng upload trực tiếp lên storage.

Phần tiếp theo:

1. Lưu upload session vào database thay cho bộ nhớ process.
2. Thêm cleanup cho session quá hạn và object upload dở dang.
3. Xác minh object tồn tại bằng HEAD hoặc storage metadata trước khi complete.
4. Đẩy job transcoding vào worker.
5. Tạo HLS manifest, thumbnail và các mức chất lượng.
6. Lưu video ready vào bảng media/video để xuất hiện trong feed.
