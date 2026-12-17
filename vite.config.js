import { readFileSync, readdirSync } from "node:fs";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Publish only portfolio prints and current site art. Never copy legacy game assets. */
const parkAssets = {
  name: "park-assets",
  apply: "build",
  generateBundle() {
    const images = readdirSync("public/images").filter((file) => file.endsWith(".webp"));
    const files = [
      ...images.map((file) => `images/${file}`),
      "media/favicon/site.webmanifest", "media/favicon/heart.svg",
      "media/favicon/heart-192.png", "media/favicon/heart-512.png", "media/og/park.webp",
    ];
    for (const fileName of files) {
      this.emitFile({ type: "asset", fileName, source: readFileSync(`public/${fileName}`) });
    }
    for (const pkg of ["@fontsource/titan-one", "@fontsource-variable/dm-sans"]) {
      const fileName = `fonts/${pkg.split("/")[1]}-OFL.txt`;
      this.emitFile({ type: "asset", fileName, source: readFileSync(`node_modules/${pkg}/LICENSE`) });
    }
  },
};

export default defineConfig({
  plugins: [react(), parkAssets],
  build: {
    copyPublicDir: false,
    // Split rarely-changing third-party code into its own long-lived,
    // content-hashed chunks. three.js is large but stable, so isolating it
    // keeps it cached across application deploys and speeds up repeat visits.
    rollupOptions: {
      output: {
        manualChunks: {
          three: ["three"],
          r3f: ["@react-three/fiber"],
        },
      },
    },
    // three.js alone exceeds the default 500 kB advisory; raise the threshold
    // so the build log only warns on genuinely unexpected bloat.
    chunkSizeWarningLimit: 1500,
    // Skip the per-chunk gzip-size pass to shave build time; bundle size is
    // tracked separately when needed.
    reportCompressedSize: false,
  },
});
