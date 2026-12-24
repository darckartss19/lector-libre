import assert from "node:assert/strict";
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
const page = await browser.newPage({ viewport: { width: 1440, height: 860 } });
page.setDefaultTimeout(5000);
const errors = [];
page.on("pageerror", (e) => {
  errors.push(e.message);
  console.error(e.message);
});
page.on("dialog", (d) => d.accept());
const click = (name) => page.getByRole("button", { name, exact: true }).click();
const open = () => page.locator('[data-action="physical-books"]').click();
async function upload(name, file) {
  const selected = page.waitForEvent("filechooser");
  await click(name);
  await (await selected).setFiles(file);
}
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
            platform: "windows",
            mobile: false,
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
  await open();
  await click("Decorar");
  for (const label of [
    "Bosque",
    "Luces",
    "Guirnalda",
    "Lámpara",
    "Planta",
    "Reloj de arena",
    "Bajar",
    "Derecha",
  ])
    await click(label);
  await click("Guardar decoración");
  await page.locator(".ph-shelf.lights.greenery[data-theme=forest]").waitFor();
  assert.equal(await page.locator(".ph-object").count(), 3);
  await click("Añadir libro físico");
  await page.fill(".ph input[name=title]", "El bosque");
  await page.fill(".ph input[name=total]", "250");
  await page.fill(".ph input[name=page]", "60");
  await click("Cámara");
  const stream = await page.waitForFunction(
    () => document.querySelector("video")?.srcObject?.getVideoTracks()[0],
  );
  await click("Tomar foto");
  await click("Cancelar");
  await page.waitForFunction((track) => track.readyState === "ended", stream);
  const photo = Buffer.from(
    await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 320;
      canvas.height = 400;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, 320, 400);
      ctx.fillStyle = "#204832";
      ctx.fillRect(50, 64, 220, 270);
      return canvas.toDataURL().split(",")[1];
    }),
    "base64",
  );
  for (const name of [
    "Portada",
    "Lomo",
    "Canto",
    "Contraportada",
    "Superior",
    "Inferior",
  ]) {
    await click(name);
    await upload("Elegir foto", {
      name: "photo.png",
      mimeType: "image/png",
      buffer: photo,
    });
    const x = () =>
      page
        .locator(".ph-point")
        .first()
        .evaluate((n) => parseFloat(n.style.left));
    assert.ok(Math.abs((await x()) - 15.625) < 2);
    await click("Restablecer");
    assert.equal(await x(), 4);
    await click("Detectar");
    assert.ok(Math.abs((await x()) - 15.625) < 2);
    await page.locator(".ph-point").first().press("ArrowRight");
    await click("Girar foto");
    await click("Usar foto");
  }
  await page.locator(".ph-check input").check();
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 800 });
    assert(
      await page
        .locator(".ph")
        .evaluate((d) => d.scrollWidth <= d.clientWidth + 1),
    );
    if (process.env.PH_SHOTS)
      await page.screenshot({
        path: process.env.PH_SHOTS + "/" + width + ".png",
      });
  }
  await click("Guardar libro");
  await page.locator(".ph-item.narrow").waitFor();
  await page.reload();
  await page.locator("[data-mobile-menu]").click();
  await open();
  await page.locator(".ph-shelf").waitFor();
  assert.equal(await page.locator(".ph-object").count(), 3);
  await click("Decorar");
  await click("Planta 2");
  await click("Quitar adorno");
  await click("Cancelar");
  assert.equal(await page.locator(".ph-object").count(), 3);
  await page.locator(".ph-item").click();
  assert.equal(
    await page.locator(".ph-tabs button").filter({ hasText: "✓" }).count(),
    6,
  );
  assert.equal(await page.inputValue(".ph input[name=page]"), "60");
  await click("Guardar libro");
  await click("Añadir libro físico");
  await page.fill(".ph input[name=title]", "Río");
  await click("Guardar libro");
  await page.locator(".ph-item").last().click();
  await click("Mover antes");
  await page.locator(".ph-item").first().filter({ hasText: "Río" }).waitFor();
  const download = page.waitForEvent("download");
  await click("Exportar estante");
  const file = await (await download).path();
  await page.locator(".ph-item").last().click();
  await click("Eliminar");
  await page.locator(".ph-item.narrow").waitFor({ state: "detached" });
  await click("Decorar");
  await click("Roble");
  await click("Guardar decoración");
  await page.locator(".ph-shelf[data-theme=oak]").waitFor();
  await upload("Importar estante", file);
  await page.locator(".ph-shelf[data-theme=forest]").waitFor();
  await page.locator(".ph-item.narrow").waitFor();
  assert.equal(await page.locator(".ph-item").count(), 2);
  assert.deepEqual(errors, []);
  console.log("Physical shelf OK");
} finally {
  await browser.close();
  await server.httpServer.close();
}
