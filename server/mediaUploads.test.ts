import { afterEach, describe, expect, it } from "vitest";
import {
  clearMediaUploadSessionsForTests,
  createMediaUploadSession,
  getMediaUploadSession,
  markMediaUploadProcessing,
  markMediaUploadReady,
  sanitizeVideoFilename,
} from "./mediaUploads";

afterEach(() => {
  clearMediaUploadSessionsForTests();
});

describe("media upload sessions", () => {
  it("keeps ownership and transitions a session to ready", () => {
    const session = createMediaUploadSession({
      ownerId: 7,
      filename: "demo.mp4",
      contentType: "video/mp4",
      storageKey: "public/videos/7/demo.mp4",
      publicUrl: "/manus-storage/public/videos/7/demo.mp4",
      sizeBytes: 1024,
    });

    expect(session.status).toBe("pending");
    expect(getMediaUploadSession(session.id, 8)).toBeUndefined();

    const processing = markMediaUploadProcessing(session, {
      sizeBytes: 1024,
      durationSeconds: 12,
    });
    expect(processing.status).toBe("processing");
    expect(processing.durationSeconds).toBe(12);

    const ready = markMediaUploadReady(processing);
    expect(ready.status).toBe("ready");
    expect(getMediaUploadSession(session.id, 7)?.status).toBe("ready");
  });

  it("normalizes filenames without allowing path separators", () => {
    expect(sanitizeVideoFilename("../clip 2026!.mp4")).toBe("clip-2026-.mp4");
    expect(sanitizeVideoFilename("")).toBe("video.mp4");
  });
});
