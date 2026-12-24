import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(process.cwd(), "src"),
    },
  },
  define: {
    "import.meta.env.VITE_VERCEL": JSON.stringify(
      process.env.VITE_VERCEL ?? (process.env.VERCEL === "1" ? "1" : ""),
    ),
    "import.meta.env.VITE_VERCEL_ENV": JSON.stringify(
      process.env.VITE_VERCEL_ENV ?? process.env.VERCEL_ENV ?? "",
    ),
    "import.meta.env.VITE_LIVE_SITE_URL": JSON.stringify(
      process.env.VITE_LIVE_SITE_URL ?? process.env.NEXT_PUBLIC_LIVE_SITE_URL ?? "",
    ),
    "import.meta.env.VITE_NETLIFY": JSON.stringify(
      process.env.VITE_NETLIFY ?? (process.env.NETLIFY === "true" ? "true" : ""),
    ),
    "import.meta.env.VITE_NETLIFY_CONTEXT": JSON.stringify(
      process.env.VITE_NETLIFY_CONTEXT ?? process.env.CONTEXT ?? "",
    ),
    "import.meta.env.VITE_CF_BEACON_TOKEN": JSON.stringify(
      process.env.VITE_CF_BEACON_TOKEN ?? "",
    ),
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      output: {
        manualChunks: {
          "react-vendor": ["react", "react-dom", "react-router-dom"],
          motion: ["framer-motion"],
        },
      },
    },
  },
  server: {
    port: 3000,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8788",
        changeOrigin: false,
      },
    },
  },
});
