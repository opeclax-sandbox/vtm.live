import { expect, test, type Page } from "@playwright/test";

async function swipeVertically(
  page: Page,
  direction: "up" | "down",
) {
  const feed = page.locator(".feed-scroller");
  const box = await feed.boundingBox();
  if (!box) throw new Error("Feed scroller is not visible");

  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.wheel(0, direction === "up" ? box.height * 0.9 : -box.height * 0.9);
}

async function readScrollTop(page: Page) {
  return page.locator(".feed-scroller").evaluate((element) => element.scrollTop);
}

test.describe("mobile vertical video feed", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page.locator(".feed-scroller")).toBeVisible();
    await expect(page.locator(".video-card")).toHaveCount(3);
  });

  test("uses a portrait player and prevents horizontal page overflow", async ({ page }) => {
    const feed = page.locator(".feed-scroller");
    const player = page.locator(".video-player").first();

    await expect(player).toHaveAttribute("playsinline", "");
    await expect(player).toHaveAttribute("disablepictureinpicture", "");
    await expect(player).toHaveAttribute("controlslist", /nodownload/);

    const metrics = await feed.evaluate((element) => ({
      scrollWidth: element.scrollWidth,
      clientWidth: element.clientWidth,
      scrollSnapType: getComputedStyle(element).scrollSnapType,
    }));
    expect(metrics.scrollWidth).toBe(metrics.clientWidth);
    expect(metrics.scrollSnapType).toContain("y");

    const ratio = await player.evaluate((element) => getComputedStyle(element).aspectRatio);
    expect(ratio).toMatch(/0\.5625|9\s*\/\s*16/);
  });

  test("swiping up moves to the next video and snaps vertically", async ({ page }) => {
    const feed = page.locator(".feed-scroller");
    const firstCard = page.locator(".video-card").nth(0);
    const secondCard = page.locator(".video-card").nth(1);

    const initialScrollTop = await readScrollTop(page);
    await swipeVertically(page, "up");

    await expect.poll(() => readScrollTop(page), { timeout: 5_000 }).toBeGreaterThan(initialScrollTop + 20);
    await expect(secondCard).toBeInViewport();

    await expect.poll(
      () => feed.evaluate((element) => {
        const rect = element.getBoundingClientRect();
        const card = element.querySelectorAll<HTMLElement>(".video-card")[1];
        return Math.abs(card.getBoundingClientRect().top - rect.top);
      }),
      { timeout: 5_000 },
    ).toBeLessThan(12);

    const snap = await feed.evaluate((element) => {
      const rect = element.getBoundingClientRect();
      const card = element.querySelectorAll<HTMLElement>(".video-card")[1];
      const cardRect = card.getBoundingClientRect();
      return { cardHeight: cardRect.height, feedHeight: rect.height };
    });

    expect(Math.abs(snap.cardHeight - snap.feedHeight)).toBeLessThan(4);
    await expect(firstCard).not.toBeInViewport();
  });

  test("swiping down returns to the first video and keeps vertical snap behavior", async ({ page }) => {
    await swipeVertically(page, "up");
    await expect.poll(() => readScrollTop(page), { timeout: 5_000 }).toBeGreaterThan(20);

    await swipeVertically(page, "down");
    await expect.poll(() => readScrollTop(page), { timeout: 5_000 }).toBeLessThan(4);
    await expect(page.locator(".video-card").first()).toBeInViewport();
  });

  test("pausing a video reveals its metadata and action rail", async ({ page }) => {
    const player = page.locator(".video-player").first();
    const clickLayer = page.locator(".video-click-layer").first();

    await expect(page.locator(".video-info").first()).toHaveCount(0);
    await clickLayer.click();
    await expect(clickLayer).toHaveAttribute("aria-label", "Phát video");
    await expect(page.locator(".video-info").first()).toBeVisible();
    await expect(page.locator(".action-rail").first()).toBeVisible();
  });
});
