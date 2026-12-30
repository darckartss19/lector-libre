import assert from "node:assert/strict";
import { preview } from "vite";
import { createLibrary } from "../src/core/library.mjs";
import { installStateBridge } from "./helpers/state-bridge.mjs";

const { chromium } = await import(
  process.env.LECTOR_PLAYWRIGHT_PATH || "playwright"
);
const server = await preview({ preview: { host: "127.0.0.1", port: 0 } });
const browser = await chromium.launch({ channel: "msedge", headless: true });
try {
  for (const platform of ["windows", "android"]) {
    const page = await browser.newPage({
      viewport: { width: platform === "android" ? 390 : 1280, height: 900 },
    });
    await installStateBridge(page);
    await page.addInitScript(
      ({ platform, initial }) => {
        window.saved = initial;
        window.calls = [];
        window.__TAURI_INTERNALS__ = {
          metadata: {
            currentWindow: { label: "main" },
            currentWebview: { label: "main" },
          },
          transformCallback: () => 1,
          unregisterCallback: () => {},
          invoke: async (command, args) => {
            window.calls.push(command);
            if (command === "platform_info")
              return {
                platform,
                architecture: platform === "windows" ? "x86_64" : "aarch64",
                releaseVersion: "0.12.6",
                mobile: platform === "android",
                drive: false,
                publicPreview: true,
                speech: false,
                imageClipboard: false,
              };
            if (command === "check_app_releases") {
              if (window.offline) throw Error("offline");
              return ["v0.13.0", "v0.14.0-beta.1", "v0.15.0-nightly.1"].map(
                (tag_name, index) => ({
                  tag_name,
                  draft: false,
                  prerelease: index > 0,
                  body: "<img src=x> Texto local",
                  assets: [
                    {
                      state: "uploaded",
                      name:
                        "Lector-Libre-" +
                        tag_name.slice(1) +
                        (platform === "windows"
                          ? "-Windows-x64.zip"
                          : "-Android-arm64.apk"),
                    },
                  ],
                }),
              );
            }
            if (command === "open_app_release") {
              window.openedTag = args.tag;
              return;
            }
            if (command === "save_state") {
              window.saved = structuredClone(args.value);
              return;
            }
            if (command === "load_state") return structuredClone(window.saved);
            if (command === "book_availability") return [];
            if (command === "speech_timer_status") return { deadline: null };
            if (command === "plugin:event|listen") return args.handler;
            if (
              [
                "diagnostic_event",
                "mobile_background",
                "mobile_chrome",
              ].includes(command)
            )
              return;
            throw new Error(`Unexpected command ${command}`);
          },
        };
      },
      { platform, initial: createLibrary() },
    );
    await page.goto(server.resolvedUrls.local[0]);
    if (platform === "android")
      await page.locator("[data-mobile-menu]").click();
    await page.locator('.sidebar [data-action="settings"]').click();
    await page
      .getByText(
        "La sincronización con Drive está desactivada en esta versión pública.",
        { exact: false },
      )
      .waitFor();
    assert.equal(
      await page.locator('[data-action="connect-google"]').count(),
      0,
    );
    assert.equal(await page.locator('[data-action="sync-google"]').count(), 0);
    assert.deepEqual(
      await page.evaluate(() =>
        window.calls.filter((command) => command.startsWith("drive_")),
      ),
      [],
    );
    const channel = page.locator("#update-channel");
    const status = page.locator("#app-update-status");
    const check = page.locator('[data-action="check-app-updates"]');
    const notes = page.locator("#update-details");
    await page.getByText(/Versión disponible v0.13.0/).waitFor();
    assert.equal(await channel.inputValue(), "stable");
    await notes.locator("summary").click();
    assert.equal(
      await notes.locator("p").textContent(),
      "<img src=x> Texto local",
    );
    assert.equal(await notes.locator("img").count(), 0);
    for (const [value, tag] of [
      ["nightly", "v0.15.0-nightly.1"],
      ["beta", "v0.14.0-beta.1"],
    ]) {
      await channel.selectOption(value);
      assert.equal(await status.textContent(), "");
      assert.equal(await notes.isVisible(), false);
      await check.click();
      await page.getByText(tag, { exact: false }).waitFor();
      await page.locator('[data-action="open-app-release"]').click();
      assert.equal(await page.evaluate(() => window.openedTag), tag);
    }
    await page.reload();
    if (platform === "android")
      await page.locator("[data-mobile-menu]").click();
    await page.locator('.sidebar [data-action="settings"]').click();
    await page.getByText("v0.14.0-beta.1", { exact: false }).waitFor();
    assert.equal(await channel.inputValue(), "beta");
    await page.evaluate(() => {
      window.offline = true;
    });
    await check.click();
    await page.getByText(/No se pudo consultar GitHub/).waitFor();
    assert.equal(await notes.isVisible(), false);
    await page.locator('[data-action="open-app-release"]').click();
    assert.equal(await page.evaluate(() => window.openedTag), null);
    await page.close();
  }
  console.log(
    "Windows and Android: local update channels, notes, offline fallback and disabled Drive OK.",
  );
} finally {
  await browser.close();
  await new Promise((resolve) => server.httpServer.close(resolve));
}
