// Drive the production UI and read the same ray target, roster and chat that visitors see.
import { expect, test } from "@playwright/test";

/** Use exact labels so a hotbar item cannot masquerade as a menu action. */
function button(page, name) {
  return page.getByRole("button", { name, exact: true });
}

/** Wait for both the local room and the geometry around the plaza. */
async function title(page) {
  await page.goto("/");
  await expect(page.getByText(/^\d+ online$/)).toBeVisible();
  await expect(button(page, "Play")).toBeEnabled();
}

/** Start with a named visitor when the roster must distinguish two connections. */
async function visit(page, name) {
  await title(page);
  if (name) {
    await button(page, "Customize character").click();
    await page.getByLabel("username").fill(name);
    await button(page, "Save character").click();
  }
  await button(page, "Play").click();
  await page.keyboard.press("F3");
}

/** Sample only the WebGL surface. The HUD and the CSS sky cannot make this check pass. */
async function checkScene(page) {
  const pixels = await page.getByLabel("Voxel park").evaluate((canvas) => {
    const gl = canvas.getContext("webgl2");
    const sample = document.createElement("canvas");
    sample.width = 64;
    sample.height = 36;
    const ctx = sample.getContext("2d");
    ctx.drawImage(canvas, 0, 0, 64, 36);
    const { data } = ctx.getImageData(0, 0, 64, 36);
    return {
      preserved: gl.getContextAttributes().preserveDrawingBuffer,
      colors: new Set(new Uint32Array(data.buffer)).size,
    };
  });
  expect(pixels.preserved).toBe(true);
  expect(pixels.colors).toBeGreaterThan(128);
}

/** Compare the centre of the scene before input and after its first scheduled draw. */
async function watchDraw(page, event) {
  await page.getByLabel("Voxel park").evaluate((canvas, event) => {
    const gl = canvas.getContext("webgl2");
    const sample = () => {
      const bytes = new Uint8Array(32 * 32 * 4);
      gl.readPixels(canvas.width / 2 - 16, canvas.height / 2 - 16, 32, 32, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
      return bytes;
    };
    window.nextDraw = new Promise((resolve) => {
      document.addEventListener(event, () => {
        const before = sample();
        requestAnimationFrame(() => {
          const after = sample();
          resolve(before.filter((value, i) => Math.abs(value - after[i]) > 8).length);
        });
      }, { once: true });
    });
  }, event);
}

/** A click with coordinates first moves the locked pointer, which turns the camera. */
async function clickLocked(page, button) {
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.ariaLabel)).toBe("Voxel park");
  await page.mouse.down({ button });
  await page.mouse.up({ button });
}

/** Use the public command box for both chat and reproducible viewpoints. */
async function say(page, text) {
  await page.keyboard.press("t");
  const message = page.getByRole("textbox", { name: "Message" });
  await message.fill(text);
  await message.press("Enter");
  await expect(message).toBeHidden();
}

/** The target comes from the collision grid, not a network event or input echo. */
async function target(page, value) {
  await expect(page.getByLabel("Frame stats")).toContainText(`Target ${value}`);
}

/** Check a live roster entry, not a join message that can outlive its sender. */
async function roster(page, name, present) {
  await page.keyboard.down("Tab");
  const players = page.getByLabel("Players");
  await expect(players).toBeVisible();
  await expect(players.getByText(name, { exact: true })).toHaveCount(present ? 1 : 0);
  await page.keyboard.up("Tab");
}

test("the retained canvas draws, walks, looks and cycles the camera without a reload", async ({ page }) => {
  await visit(page);
  const stats = page.getByLabel("Frame stats");
  await expect(stats).toContainText("XYZ 0.50 48.00 20.50");
  await expect(stats).toContainText("First person");
  await checkScene(page);
  await expect.poll(() => page.evaluate(() => document.pointerLockElement?.ariaLabel)).toBe("Voxel park");
  await page.keyboard.down("w");
  try {
    await expect.poll(() => stats.evaluate((node) => Number(node.innerText.split(" ")[1]))).toBeLessThan(-0.5);
  } finally {
    await page.keyboard.up("w");
  }
  for (const view of ["Behind", "Front", "First person"]) {
    await page.keyboard.press("F5");
    await expect(stats).toContainText(view);
  }
  await say(page, "/tp -13.5 48 -6.5");
  await target(page, "-14 49 -11 / Jam brick");
  await watchDraw(page, "mousemove");
  await page.mouse.move(100, 250);
  expect(await page.evaluate(() => window.nextDraw)).toBeGreaterThan(128);
  await expect(stats).not.toContainText("Target -14 49 -11");
});

test("a protected painting survives a break and opens from the painted side", async ({ page }) => {
  await title(page);
  await button(page, "Take a tour").click();
  await expect(page.getByRole("heading", { name: "About me" })).toBeVisible();
  await button(page, "End tour").click();
  const prompt = page.getByText("Right-click: About me", { exact: true });
  await expect(prompt).toBeVisible();
  await clickLocked(page, "left");
  await expect(page.getByText("This sign stays here.")).toBeVisible();
  await clickLocked(page, "right");
  const about = page.getByRole("dialog", { name: "About me" });
  await expect(about).toBeVisible();
  await expect(about).toContainText("living playground for my experiments");
  await page.keyboard.press("Escape");
  await expect(prompt).toBeVisible();
});

test("the arcade deep link, Escape, sign and browser history agree", async ({ page }) => {
  await page.goto("/arcade/");
  const arcade = page.getByRole("heading", { name: "Agent Arcade", exact: true });
  const prompt = page.getByText("Right-click: Agent Arcade", { exact: true });
  await expect(arcade).toBeVisible();
  await expect(page.getByText("four machines from the workshop floor.")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL("/");
  await expect(prompt).toBeVisible();
  await page.getByLabel("Voxel park").click({ button: "right" });
  await expect(page).toHaveURL("/arcade");
  await expect(arcade).toBeVisible();
  await page.goBack();
  await expect(prompt).toBeVisible();
  await page.goForward();
  await expect(arcade).toBeVisible();
});

test("two visitors share edits, chat and a saved column, but not stale presence", async ({ page, browser }) => {
  const guest = await browser.newPage();
  const wall = "-14 49 -11 / Jam brick";
  const brick = "-14 49 -10 / Bubblegum brick";
  const lobby = "/tp -13.5 48 -6.5";
  try {
    await visit(page, "Peach");
    await visit(guest, "Lime");
    await roster(page, "Lime", true);
    await roster(guest, "Peach", true);
    await say(guest, "Meet at the gallery");
    await expect(page.getByRole("log")).toContainText("Lime: Meet at the gallery");
    await say(guest, lobby);
    await say(page, lobby);
    await Promise.all([target(page, wall), target(guest, wall)]);
    await watchDraw(page, "pointerdown");
    await clickLocked(page, "right");
    expect(await page.evaluate(() => window.nextDraw)).toBeGreaterThan(128);
    await Promise.all([target(page, brick), target(guest, brick)]);

    // Lose the live replica. The replacement must learn the edit from SQLite.
    await guest.reload();
    await expect(guest.getByText("2 online", { exact: true })).toBeVisible();
    await button(guest, "Play").click();
    await guest.keyboard.press("F3");
    await say(guest, lobby);
    await target(guest, brick);
    await clickLocked(guest, "left");
    await Promise.all([target(page, wall), target(guest, wall)]);
  } finally {
    await guest.close();
  }
  await roster(page, "Lime", false);
});
