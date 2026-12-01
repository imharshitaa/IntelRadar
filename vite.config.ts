import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

// GitHub Pages serves this project from https://<user>.github.io/intelradar/,
// not the domain root — every asset URL and route must resolve under that
// subpath, which is what `base` below guarantees for build output.
export default defineConfig({
  base: "/intelradar/",
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
