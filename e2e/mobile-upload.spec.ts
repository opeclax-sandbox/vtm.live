import { expect, test } from "@playwright/test";

const authenticatedUser = {
  id: 42,
  openId: "e2e-upload-user",
  name: "E2E Upload User",
  email: "e2e@example.com",
  loginMethod: "e2e",
  teamRole: null,
  role: "user",
};

test.describe("mobile video upload", () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const mediaPrototype = HTMLMediaElement.prototype;
      const sourceDescriptor = Object.getOwnPropertyDescriptor(mediaPrototype, "src");
      Object.defineProperty(mediaPrototype, "duration", {
        configurable: true,
        get: () => 12,
      });
      if (sourceDescriptor?.set && sourceDescriptor.get) {
        Object.defineProperty(mediaPrototype, "src", {
          configurable: true,
          get: sourceDescriptor.get,
          set(value: string) {
            sourceDescriptor.set?.call(this, value);
            if (this instanceof HTMLVideoElement) {
              setTimeout(() => this.dispatchEvent(new Event("loadedmetadata")), 0);
            }
          },
        });
      }
    });

    await page.route("**/api/trpc**", async route => {
      if (!route.request().url().includes("auth.me")) {
        await route.continue();
        return;
      }
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ result: { data: { json: authenticatedUser } } }),
      });
    });
  });

  test("uploads a video directly to object storage and reaches ready status", async ({ page }) => {
    let uploadedBytes = 0;
    let completeBody: Record<string, unknown> | null = null;

    await page.route("**/api/media/uploads", async route => {
      expect(route.request().method()).toBe("POST");
      const body = route.request().postDataJSON() as Record<string, unknown>;
      expect(body.contentType).toBe("video/mp4");
      expect(body.sizeBytes).toBeGreaterThan(0);
      await route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          sessionId: "e2e-session-1",
          status: "pending",
          key: "public/videos/42/demo.mp4",
          uploadUrl: "https://upload.example/video-1",
          publicUrl: "/manus-storage/public/videos/42/demo.mp4",
          maxDurationSeconds: 1800,
        }),
      });
    });

    await page.route("https://upload.example/video-1", async route => {
      expect(route.request().method()).toBe("PUT");
      uploadedBytes = route.request().postDataBuffer()?.length ?? 0;
      await route.fulfill({ status: 200, body: "" });
    });

    await page.route("**/api/media/uploads/e2e-session-1/complete", async route => {
      expect(route.request().method()).toBe("POST");
      completeBody = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          sessionId: "e2e-session-1",
          status: "ready",
          publicUrl: "/manus-storage/public/videos/42/demo.mp4",
        }),
      });
    });

    await page.goto("/");
    await expect(page.getByTestId("open-video-upload")).toBeVisible();
    await page.getByTestId("video-upload-input").setInputFiles({
      name: "demo.mp4",
      mimeType: "video/mp4",
      buffer: Buffer.from("mock-mp4-content"),
    });

    await expect(page.getByText(/sẵn sàng phát/i)).toBeVisible();
    expect(uploadedBytes).toBeGreaterThan(0);
    const completed = completeBody as unknown as Record<string, unknown>;
    expect(completed.sizeBytes).toBe(uploadedBytes);
    expect(completed.durationSeconds).toBe(12);
  });
});
