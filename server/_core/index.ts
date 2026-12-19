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

async function startServer() {
  const app = express();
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
  app.post("/api/media/upload-url", async (req, res) => {
    try {
      await sdk.authenticateRequest(req);
    } catch {
      res.status(401).json({ error: "Đăng nhập để tải video lên" });
      return;
    }

    const filename = typeof req.body?.filename === "string" ? req.body.filename : "";
    const contentType = typeof req.body?.contentType === "string" ? req.body.contentType : "";
    if (!contentType.startsWith("video/")) {
      res.status(400).json({ error: "Chỉ chấp nhận tệp video" });
      return;
    }

    const safeName = filename
      .normalize("NFKC")
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 120) || "video.mp4";

    try {
      const { key, url } = await storageGetSignedPutUrl(`videos/${safeName}`);
      res.json({
        key,
        uploadUrl: url,
        publicUrl: `/manus-storage/${key}`,
        maxDurationSeconds: 30 * 60,
      });
    } catch (error) {
      console.error("[Storage] Failed to create video upload URL", error);
      res.status(503).json({ error: "Object storage hiện chưa sẵn sàng" });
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
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
