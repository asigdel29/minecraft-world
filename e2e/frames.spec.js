// Measure presentation intervals in the production scene, independent of the HUD clock.
import { expect, test } from "@playwright/test";

const profiles = [
  { name: "desktop", width: 1280, height: 720, touch: false, distance: 8, ratio: 1, target: 8.3 },
  { name: "touch", width: 844, height: 390, touch: true, distance: 4, ratio: 1.5, target: 16.7 },
];

/** Keep long intervals. A background tab or a resolution change invalidates the whole trace. */
async function measure(canvas) {
  const gl = canvas.getContext("webgl2");
  const renderer = gl.getExtension("WEBGL_debug_renderer_info");
  const width = canvas.width;
  const height = canvas.height;
  const intervals = [];
  let start;
  let previous;
  await new Promise((resolve, reject) => {
    function frame(time) {
      if (document.hidden || width !== canvas.width || height !== canvas.height) {
        reject(new Error("Visibility or resolution changed during the sample"));
        return;
      }
      start ??= time;
      if (previous !== undefined) intervals.push(time - previous);
      previous = time;
      if (time - start < 10000) requestAnimationFrame(frame);
      else resolve();
    }
    requestAnimationFrame(frame);
  });
  return {
    renderer: gl.getParameter(renderer ? renderer.UNMASKED_RENDERER_WEBGL : gl.RENDERER),
    preserved: gl.getContextAttributes().preserveDrawingBuffer,
    width, height, intervals, duration: previous - start,
  };
}

for (const { name, width, height, touch, distance, ratio, target } of profiles) {
  test.describe(name, () => {
    test.use({ viewport: { width, height }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });

    test(`records ten seconds at ${distance} columns with auto quality off`, async ({ page }, info) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Options", exact: true }).click();
      const quality = page.getByLabel("Auto quality");
      await expect(quality).toBeChecked();
      await quality.uncheck();
      await page.getByLabel("Frame stats").check();
      await page.getByRole("button", { name: "Done" }).click();
      await page.getByRole("button", { name: "Play", exact: true }).click();
      const debug = page.getByLabel("Frame stats");
      const fixed = `${distance} columns / ${ratio.toFixed(2)}x`;
      await expect(debug).toContainText(fixed);
      await expect(debug).toContainText("/ 0 queued sections", { timeout: 30000 });
      const trace = await page.getByLabel("Voxel park").evaluate(measure);
      await expect(debug).toContainText(fixed);
      await expect(debug).toContainText("frames / p99");
      expect(trace).toMatchObject({ width: width * ratio, height: height * ratio, preserved: true });
      expect(trace.duration).toBeGreaterThanOrEqual(10000);
      expect(trace.intervals.length).toBeGreaterThan(0);
      const sorted = trace.intervals.slice().sort((a, b) => a - b);
      const at = (q) => Number(sorted[Math.ceil(q * sorted.length) - 1].toFixed(2));
      const result = {
        name, distance, renderer: trace.renderer, frames: sorted.length,
        p50: at(0.5), p95: at(0.95), p99: at(0.99), target, met: at(0.99) <= target,
      };
      console.log(JSON.stringify(result));
      await info.attach("frame-times.json", {
        body: JSON.stringify({ ...trace, ...result }), contentType: "application/json",
      });
      expect(result.p99, `${name} presentation p99 exceeds ${target} ms at fixed quality`).toBeLessThanOrEqual(target);
    });
  });
}
