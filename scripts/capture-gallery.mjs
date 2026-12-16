// Captures the project gallery grid from the live portfolio (Vercel) into assets/.
import { chromium } from "playwright";

const url = process.env.PORTFOLIO_URL ?? "https://gabrieldmonteiro.com.br/projects";
const out = process.env.OUT ?? "assets/projects-gallery.jpg";

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(url, { waitUntil: "networkidle" });

  // Gallery grid = last div.grid.gap-6 on the page (the skeleton grid is unmounted after loading).
  const grid = page.locator("div.grid.gap-6").last();
  await grid.waitFor({ state: "visible", timeout: 30_000 });
  // DEBUG: log what the runner actually sees
  const dbg = await page.evaluate(() => {
    const g = [...document.querySelectorAll("div.grid.gap-6")].pop();
    return { cards: g.children.length, titles: [...g.children].map((c) => (c.innerText || "").split("\n")[0]).slice(0, 25) };
  });
  console.log("DEBUG cards=" + dbg.cards + " titles=" + JSON.stringify(dbg.titles));
  // Scroll once so lazy-loaded card images get requested, then wait for them.
  await page.evaluate(async () => {
    for (let y = 0; y < document.body.scrollHeight; y += 400) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 150));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForFunction(
    () => [...document.querySelectorAll("div.grid.gap-6 img")].every((img) => img.complete),
    null,
    { timeout: 30_000 },
  );

  // Hide fixed/sticky overlays (site header) so they don't cover the first row of cards
  // when the grid is scrolled into view for the element screenshot.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll("body *")) {
      const pos = getComputedStyle(el).position;
      if (pos === "fixed" || pos === "sticky") el.style.setProperty("visibility", "hidden", "important");
    }
  });

  await grid.screenshot({ path: out, type: "jpeg", quality: 90 });
  console.log(`Saved ${out} from ${url}`);
} finally {
  await browser.close();
}
