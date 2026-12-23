import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { Readable } from "node:stream";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { sdk } from "./sdk";
import { storageGetSignedPutUrl } from "../storage";
import {
  MAX_VIDEO_DURATION_SECONDS,
  MAX_VIDEO_SIZE_BYTES,
  createMediaUploadSession,
  getMediaUploadSession,
  markMediaUploadProcessing,
  markMediaUploadReady,
  sanitizeVideoFilename,
} from "../mediaUploads";

const VIDEO_SOURCES: Record<string, string> = {
  "mt-baker": "https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4",
};

async function streamVideo(req: express.Request, res: express.Response) {
  const source = VIDEO_SOURCES[req.params.id];
  if (!source) {
    res.status(404).json({ error: "Video not found" });
    return;
  }

  const range = req.headers.range;
  const upstream = await fetch(source, {
    headers: {
      Accept: "video/mp4,video/*;q=0.9,*/*;q=0.8",
      ...(range ? { Range: range } : {}),
    },
  });

  if (!upstream.ok && upstream.status !== 206) {
    res.status(upstream.status).json({ error: "Video source unavailable" });
    return;
  }

  const contentType = upstream.headers.get("content-type") || "video/mp4";
  const contentLength = upstream.headers.get("content-length");
  const contentRange = upstream.headers.get("content-range");
  const etag = upstream.headers.get("etag");
  const lastModified = upstream.headers.get("last-modified");

  res.status(upstream.status);
  res.setHeader("Content-Type", contentType);
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=3600, stale-while-revalidate=86400");
  res.setHeader("Vary", "Range");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (contentLength) res.setHeader("Content-Length", contentLength);
  if (contentRange) res.setHeader("Content-Range", contentRange);
  if (etag) res.setHeader("ETag", etag);
  if (lastModified) res.setHeader("Last-Modified", lastModified);

  if (req.method === "HEAD" || !upstream.body) {
    res.end();
    return;
  }

  Readable.fromWeb(upstream.body as import("node:stream/web").ReadableStream).pipe(res);
}

export const app = express();
const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  // Keep long videos seekable: browsers request byte ranges and the edge may reuse them.
  app.get("/api/media/stream/:id", streamVideo);
  app.head("/api/media/stream/:id", streamVideo);
  app.post("/api/media/uploads", async (req, res) => {
    let user;
    try {
      user = await sdk.authenticateRequest(req);
    } catch {
      res.status(401).json({ error: "Đăng nhập để tải video lên" });
      return;
    }

    try {
      const filename = typeof req.body?.filename === "string" ? req.body.filename : "";
      const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "";
      const sizeBytes = Number(req.body?.sizeBytes);
      if (!contentType.startsWith("video/")) {
        res.status(400).json({ error: "Chỉ chấp nhận tệp video" });
        return;
      }
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_VIDEO_SIZE_BYTES) {
        res.status(400).json({ error: "Kích thước video không hợp lệ hoặc vượt quá 4GB" });
        return;
      }

      const safeName = sanitizeVideoFilename(filename);
      const { key, url } = await storageGetSignedPutUrl(`videos/${user.id}/${safeName}`);
      const session = createMediaUploadSession({
        ownerId: user.id,
        filename: safeName,
        contentType,
        storageKey: key,
        publicUrl: `/manus-storage/${key}`,
        sizeBytes,
      });
      res.status(201).json({
        sessionId: session.id,
        status: session.status,
        key,
        uploadUrl: url,
        publicUrl: session.publicUrl,
        maxDurationSeconds: MAX_VIDEO_DURATION_SECONDS,
      });
    } catch {
      res.status(503).json({ error: "Object storage hiện chưa sẵn sàng" });
    }
  });
  app.post("/api/media/upload-url", async (req, res) => {
    // Deprecated endpoint retained so older clients receive an actionable response.
    res.status(410).json({ error: "Endpoint đã thay đổi, dùng /api/media/uploads" });
  });
  app.post("/api/media/uploads/:id/complete", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      const session = getMediaUploadSession(req.params.id, user.id);
      if (!session) {
        res.status(404).json({ error: "Không tìm thấy phiên upload" });
        return;
      }
      const sizeBytes = Number(req.body?.sizeBytes);
      const durationSeconds = Number(req.body?.durationSeconds);
      if (!Number.isSafeInteger(sizeBytes) || sizeBytes !== session.sizeBytes) {
        res.status(400).json({ error: "Kích thước video không khớp phiên upload" });
        return;
      }
      if (!Number.isFinite(durationSeconds) || durationSeconds <= 0 || durationSeconds > MAX_VIDEO_DURATION_SECONDS) {
        res.status(400).json({ error: "Thời lượng video phải từ 0 đến 30 phút" });
        return;
      }
      const processing = markMediaUploadProcessing(session, {
        sizeBytes,
        durationSeconds,
      });
      // Transcoding worker sẽ thay thế bước này ở giai đoạn tiếp theo.
      const ready = markMediaUploadReady(processing);
      res.json({ sessionId: ready.id, status: ready.status, publicUrl: ready.publicUrl });
    } catch {
      res.status(401).json({ error: "Đăng nhập để hoàn tất upload" });
    }
  });
  app.get("/api/media/uploads/:id", async (req, res) => {
    try {
      const user = await sdk.authenticateRequest(req);
      const session = getMediaUploadSession(req.params.id, user.id);
      if (!session) {
        res.status(404).json({ error: "Không tìm thấy phiên upload" });
        return;
      }
      res.json({
        sessionId: session.id,
        status: session.status,
        filename: session.filename,
        sizeBytes: session.sizeBytes,
        durationSeconds: session.durationSeconds,
        publicUrl: session.publicUrl,
        errorMessage: session.errorMessage,
      });
    } catch {
      res.status(401).json({ error: "Đăng nhập để xem trạng thái upload" });
    }
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
// Vercel invokes the exported Express app as a serverless function.
// Local development retains the Vite middleware and standalone HTTP listener.
if (process.env.NODE_ENV === "development" && process.env.VERCEL !== "1") {
  void setupVite(app, server).catch(error => {
    console.error("Vite setup failed:", error);
    process.exitCode = 1;
  });
} else {
  serveStatic(app);
}

if (process.env.VERCEL !== "1") {
  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

export default app;
