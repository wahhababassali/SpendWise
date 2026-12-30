import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

const shell = ["/manifest.webmanifest", "/icon-192.png", "/icon-512.png"];

/** Writes sw.js with this build's files, and links the manifest. */
function pwa(): Plugin {
  return {
    name: "spendwise-pwa",
    apply: "build",
    transformIndexHtml: () => [
      { tag: "link", attrs: { rel: "manifest", href: "/manifest.webmanifest" }, injectTo: "head" },
      { tag: "link", attrs: { rel: "apple-touch-icon", href: "/apple-touch-icon.png" }, injectTo: "head" },
      { tag: "link", attrs: { rel: "icon", href: "/icon-192.png" }, injectTo: "head" },
      { tag: "meta", attrs: { name: "theme-color", content: "#a8140e" }, injectTo: "head" },
    ],
    generateBundle(_, bundle) {
      // Other alphabets' fonts are cached when first used.
      const built = Object.keys(bundle).filter((f) => !f.endsWith(".woff2") || /-latin-wght/.test(f)).map((f) => `/${f}`);
      const files = [...new Set(["/index.html", ...shell, ...built])];
      const template = readFileSync("src/sw.js", "utf8");
      const version = createHash("sha256").update(template + files.join()).digest("hex").slice(0, 12);
      this.emitFile({ type: "asset", fileName: "sw.js", source: template.replace("__VERSION__", version).replace("__FILES__", JSON.stringify(files)) });
    },
  };
}

export default defineConfig(({ mode }) => ({
  optimizeDeps: { entries: ["index.html"] },
  plugins: [react(), ...(mode === "preview" ? [viteSingleFile()] : [pwa()])],
  publicDir: mode === "preview" ? false : "public",
  build: { outDir: mode === "preview" ? "dist-preview" : "dist" },
}));
