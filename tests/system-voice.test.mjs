import test from "node:test";
import assert from "node:assert/strict";
import { settingsMarkup } from "../src/settings.mjs";

for (const [platform, label] of [
  ["linux", "eSpeak NG"],
  ["macos", "macOS"],
]) {
  test(`Guía de instalación y selección local de voz en ${platform}`, () => {
    const options = { platform, speechAvailable: true };
    const empty = settingsMarkup({}, [], [], options);
    assert.ok(empty.includes(label));
    assert.doesNotMatch(empty, /Voces para descargar|instalada en Windows/);
    assert.match(empty, /data-action="preview-voice" disabled/);
    const voice = {
      id: "system:es",
      language: "es",
      name: "Lectura en español",
    };
    const html = settingsMarkup({}, [voice], [], options);
    assert.match(html, /value="system:es" selected/);
    assert.match(html, /data-action="refresh-voices"/);
    assert.doesNotMatch(html, /data-action="preview-voice" disabled/);
  });
}
test("Windows y Android conservan sus opciones de voz", () => {
  assert.match(settingsMarkup({}, [], []), /Voces para descargar/);
  assert.match(
    settingsMarkup({}, [], [], { android: true }),
    /Descargar voces en Android/,
  );
});
