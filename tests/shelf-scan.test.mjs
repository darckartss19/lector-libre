import test from "node:test";
import assert from "node:assert/strict";
import { seams, isbn13, matchKey } from "../src/core/shelf-scan.mjs";
test("splits three different spines and skips isolated lettering", () => {
  const data = new Uint8ClampedArray(300 * 100 * 4);
  assert.deepEqual(seams({ data, width: 300, height: 100 }), []);
  for (let y = 0; y < 100; y++)
    for (let x = 0; x < 300; x++) {
      let i = (300 * y + x) * 4;
      data[i] = y < 10 && x % 2 ? 255 : x < 65 ? 22 : x < 193 ? 190 : 90;
    }
  assert.deepEqual(
    seams({ data, width: 300, height: 100 }).map((p) => Math.round(p * 300)),
    [65, 193],
  );
});
test("ISBN check digits and normalization", () => {
  assert.equal(isbn13("0-306-40615-2"), "9780306406157");
  assert.equal(isbn13("9780306406158"), "");
  assert.equal(matchKey("  El ÁRBOL!"), matchKey("el arbol"));
});
import { details, preferences, readingStats } from "../src/core/catalog.mjs";
import { seal, unseal } from "../src/shelf-exchange.mjs";
test("calendar and grouped readings count pages only in the requested period", () => {
  const meta = details({
    added: "2026-12-01",
    genre: "Novela",
    series: "Luna",
    log: [
      { date: "2025-12-24", pages: 300, seconds: 7200 },
      { date: "2026-10-24", pages: 40, seconds: 600 },
      { date: "2026-12-24", pages: 20, seconds: 600 },
    ],
  });
  const stats = readingStats(
    [{ author: "Sol", meta, page: 60, total: 60 }],
    "2026",
    "2026-12",
  );
  assert.equal(stats.pages, 60);
  assert.equal(stats.monthly, 20);
  assert.equal(stats.finished, 1);
  assert.equal(stats.groups[1].get("Novela"), 60);
  assert.equal(stats.growth[11], 1);
  assert.throws(() => details({ rating: 8 }));
  assert.throws(() => details({ pose: "invalid" }));
  assert.throws(() => preferences({ background: "url(https://example.com)" }));
});
test("private shelf can be reopened with its passphrase", async () => {
  const value = { books: [{ title: "El faro" }] };
  const packet = await seal(value, "clave-de-prueba");
  assert.ok(!JSON.stringify(packet).includes("El faro"));
  assert.deepEqual(await unseal(packet, "clave-de-prueba"), value);
  await assert.rejects(unseal(packet, "otra-clave"));
});
