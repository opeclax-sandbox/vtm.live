import crypto from "node:crypto";

export const MAX_VIDEO_DURATION_SECONDS = 30 * 60;
export const MAX_VIDEO_SIZE_BYTES = 4 * 1024 * 1024 * 1024;

export type MediaUploadStatus = "pending" | "uploaded" | "processing" | "ready" | "failed";

export type MediaUploadSession = {
  id: string;
  ownerId: number;
  filename: string;
  contentType: string;
  storageKey: string;
  publicUrl: string;
  sizeBytes: number;
  durationSeconds: number | null;
  status: MediaUploadStatus;
  errorMessage: string | null;
  createdAt: string;
  updatedAt: string;
};

const sessions = new Map<string, MediaUploadSession>();

export function createMediaUploadSession(input: {
  ownerId: number;
  filename: string;
  contentType: string;
  storageKey: string;
  publicUrl: string;
  sizeBytes: number;
}): MediaUploadSession {
  const now = new Date().toISOString();
  const session: MediaUploadSession = {
    id: crypto.randomUUID(),
    ...input,
    durationSeconds: null,
    status: "pending",
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  sessions.set(session.id, session);
  return session;
}

export function getMediaUploadSession(id: string, ownerId: number): MediaUploadSession | undefined {
  const session = sessions.get(id);
  return session?.ownerId === ownerId ? session : undefined;
}

export function markMediaUploadProcessing(
  session: MediaUploadSession,
  details: { sizeBytes: number; durationSeconds: number },
): MediaUploadSession {
  const now = new Date().toISOString();
  const updated: MediaUploadSession = {
    ...session,
    ...details,
    status: "processing",
    errorMessage: null,
    updatedAt: now,
  };
  sessions.set(updated.id, updated);
  return updated;
}

export function markMediaUploadReady(session: MediaUploadSession): MediaUploadSession {
  const updated: MediaUploadSession = {
    ...session,
    status: "ready",
    updatedAt: new Date().toISOString(),
  };
  sessions.set(updated.id, updated);
  return updated;
}

export function markMediaUploadFailed(session: MediaUploadSession, errorMessage: string): MediaUploadSession {
  const updated: MediaUploadSession = {
    ...session,
    status: "failed",
    errorMessage,
    updatedAt: new Date().toISOString(),
  };
  sessions.set(updated.id, updated);
  return updated;
}

export function sanitizeVideoFilename(filename: string): string {
  return filename
    .normalize("NFKC")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^\.+/, "")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120) || "video.mp4";
}

export function clearMediaUploadSessionsForTests() {
  sessions.clear();
}
