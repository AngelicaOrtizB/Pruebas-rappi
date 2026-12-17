import { defineConfig } from "@playwright/test";

// Pruebas E2E: npm run test:e2e  (contra localhost:3000)
// Contra producción: BASE_URL=https://pruebas-rappi.vercel.app npm run test:e2e
export default defineConfig({
  testDir: "e2e",
  timeout: 120_000,
  reporter: "list",
  use: {
    baseURL: process.env.BASE_URL || "http://localhost:3000",
    channel: "chrome", // usa el Google Chrome instalado (no descarga navegadores)
    headless: true,
  },
});
