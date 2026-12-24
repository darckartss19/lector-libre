import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import { preview } from "vite";
import { chromium } from "playwright";
import { createLibrary } from "../src/core/library.mjs";
import { installStateBridge } from "./helpers/state-bridge.mjs";
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({
  channel: "msedge",
  headless: true,
  args: [
    "--use-fake-device-for-media-stream",
    "--use-fake-ui-for-media-stream",
  ],
});
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  userAgent:
    "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36",
});
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on("dialog", (d) => d.accept());
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const open = () => page.locator('[data-action="physical-books"]').click();
try {
  await installStateBridge(page);
  await page.addInitScript((library) => {
    window.saved = library;
    window.__TAURI_INTERNALS__ = {
      metadata: {
        currentWindow: { label: "main" },
        currentWebview: { label: "main" },
      },
      transformCallback: () => 1,
      unregisterCallback: () => {},
      invoke: async (command, args) => {
        if (command === "platform_info")
          return {
            platform: "android",
            mobile: true,
            speech: false,
            drive: false,
          };
        if (command === "load_state") return structuredClone(library);
        if (command === "book_availability") return [];
        if (command === "plugin:event|listen") return args.handler;
      },
    };
  }, createLibrary());
  await page.goto(server.resolvedUrls.local[0]);
  await click("Abrir menú");
  await open();
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 150));
  });
  await click("Escanear repisa");

  const photo = fileURLToPath(
    new URL("./fixtures/estante-prueba.png", import.meta.url),
  );
  const chooser = page.waitForEvent("filechooser");
  await click("Cámara");
  const picker = await chooser;
  assert.equal(await picker.element().getAttribute("capture"), "environment");
  assert.equal(await picker.element().getAttribute("accept"), "image/*");
  await picker.setFiles(photo);
  await page.locator(".scan-line").first().waitFor();
  await page.getByLabel("Filas en la foto").selectOption("2");

  await click("Leer lomos (6)");
  await page.locator(".scan-record").first().waitFor({ timeout: 90000 });
  const titles = await page
    .locator('.scan-record input[placeholder="Título"]')
    .evaluateAll((ns) => ns.map((n) => n.value));
  console.log(titles);
  assert.deepEqual(titles, [
    "EL BOSQUE",
    "LA LUNA",
    "EL CAMINO",
    "MAREA",
    "LA NOCHE",
    "EL FARO",
  ]);
  await click("Guardar selección");
  await page.locator(".ph-item").first().waitFor();
  assert.equal(await page.locator(".ph-item").count(), 6);
  await page.reload();
  await click("Abrir menú");
  await open();
  await page.locator(".ph-item").first().waitFor();
  assert.equal(await page.locator(".ph-item").count(), 6);
  assert.deepEqual(errors, []);
  console.log("mobile ok");
} finally {
  await browser.close();
  server.httpServer.close();
}
