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
  page.on("console", (m) => {
    if (m.type() === "error") console.error(m.text().slice(0, 150));
  });
  await click("Escanear repisa");
  const photo = Buffer.from(
    await page.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = 390;
      c.height = 1400;
      const ctx = c.getContext("2d");
      for (const [i, name] of ["EL BOSQUE", "LA LUNA", "EL CAMINO"].entries()) {
        ctx.save();
        ctx.fillStyle = ["#ffedbd", "#79adbf", "#f3d8b8"][i];
        ctx.fillRect(i * 130, 0, 130, 700);
        ctx.translate(i * 130 + 65, 350);
        ctx.rotate(-Math.PI / 2);
        ctx.fillStyle = "#111";
        ctx.textAlign = "center";
        ctx.font = "bold 58px Arial";
        ctx.fillText(name, 0, 20);
        ctx.restore();
      }
      ctx.drawImage(c, 0, 0, 390, 700, 0, 700, 390, 700);
      return c.toDataURL().split(",")[1];
    }),
    "base64",
  );
  await upload("Elegir foto", {
    name: "shelf.png",
    mimeType: "image/png",
    buffer: photo,
  });
  await page.locator(".scan-line").first().waitFor();
  assert.equal(await page.locator(".scan-line").count(), 2);
  await page.getByLabel("Filas en la foto").selectOption("2");
  await page.getByLabel("Ajustar fila").selectOption("1");
  await click("Leer lomos (6)");
  await page.locator(".scan-record").first().waitFor({ timeout: 30000 });
  const titles = await page
    .locator('.scan-record input[placeholder="Título"]')
    .evaluateAll((ns) => ns.map((n) => n.value));
  console.log(titles, await page.locator(".ph-note").last().innerText());
  assert.deepEqual(titles, [
    "EL BOSQUE",
    "LA LUNA",
    "EL CAMINO",
    "EL BOSQUE",
    "LA LUNA",
    "EL CAMINO",
  ]);
  await page.locator(".scan-record input[type=checkbox]").nth(2).uncheck();
  await click("Guardar selección");
  await page.locator(".ph-item").first().waitFor();
  assert.equal(await page.locator(".ph-item").count(), 2);

  await page.locator(".ph-item").first().click();
  await page.getByText("Ficha, ubicación y préstamos").click();
  await page.getByText("Código ISBN").click();
  const bar = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 360;
    canvas.height = 210;
    const c = canvas.getContext("2d");
    c.fillStyle = "white";
    c.fillRect(0, 0, 360, 210);
    c.fillStyle = "black";
    const L = [
        "0001101",
        "0011001",
        "0010011",
        "0111101",
        "0100011",
        "0110001",
        "0101111",
        "0111011",
        "0110111",
        "0001011",
      ],
      flip = (s) => s.replace(/[01]/g, (b) => (b === "1" ? "0" : "1"));
    const digits = "9780306406157";
    const str =
      "101" +
      [...digits.slice(1, 7)]
        .map((d, i) =>
          "LGGLGL"[i] === "L" ? L[d] : flip([...L[d]].reverse().join("")),
        )
        .join("") +
      "01010" +
      [...digits.slice(7)].map((d) => flip(L[d])).join("") +
      "101";
    for (let i = 0; i < str.length; i++)
      if (str[i] === "1") c.fillRect(36 + i * 3, 10, 3, 190);
    return canvas.toDataURL().split(",")[1];
  });
  const holder = page.waitForEvent("filechooser");
  await page
    .locator("details")
    .filter({ has: page.locator("summary", { hasText: "Código ISBN" }) })
    .last()
    .getByText("Elegir foto")
    .click();
  await (
    await holder
  ).setFiles({
    name: "bar.png",
    mimeType: "image/png",
    buffer: Buffer.from(bar, "base64"),
  });
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll("input")).some(
      (n) => n.value === "9780306406157",
    ),
  );
  console.log("ISBN pass");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  await server.httpServer.close();
}
