import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Local `npm run dev` proxies /api to this backend. Points at the deployed
// Railway backend by default; set VITE_PROXY_TARGET=http://localhost:4000 to
// develop against a local backend instead.
const proxyTarget =
  process.env.VITE_PROXY_TARGET ?? "https://brb-backend-production.up.railway.app";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target: proxyTarget, changeOrigin: true, secure: true },
    },
  },
});
