import assert from "node:assert/strict";
import test from "node:test";
import {
  createLibrary,
  exportLibrary,
  importLibrary,
} from "../src/core/library.mjs";
import {
  selectAppUpdate,
  supportsAppUpdates,
} from "../src/core/app-updates.mjs";

const windows = {
  platform: "windows",
  architecture: "x86_64",
  releaseVersion: "0.12.6",
};

test("keeps the startup opt-out when a library is exported and restored", () => {
  const library = createLibrary();
  library.preferences.checkAppUpdates = false;
  assert.equal(
    importLibrary(exportLibrary(library)).preferences.checkAppUpdates,
    false,
  );
  library.preferences.checkAppUpdates = "false";
  assert.throws(() => importLibrary(exportLibrary(library)), TypeError);
});

function release(tag_name, filenames, options = {}) {
  return {
    tag_name,
    draft: false,
    prerelease: true,
    assets: filenames.map((name) => ({ state: "uploaded", name })),
    ...options,
  };
}

test("only announces newer versions with an uploaded compatible installer", () => {
  const records = [
    release("v0.12.6-preview.2", ["Lector-libre-0.12.6-Windows.exe"]),
    release("v0.12.9", ["Lector-libre-0.12.9-Windows.exe"], { draft: true }),
    release("v0.12.8", ["Lector-libre-0.12.8-Android-arm64.apk"]),
    release("v0.12.7-rc.1", ["Lector-libre-0.12.7-codigo-fuente.zip"]),
    release("v0.12.7-preview.1", ["Lector-libre-0.12.7-Windows.exe"]),
    release("v0.12.7-rc.2", [], {
      assets: [{ state: "starter", name: "Lector-libre-0.12.7-Windows.exe" }],
    }),
    release("v0.12.7", ["Lector-libre-0.12.7-Windows.exe"], {
      prerelease: false,
    }),
  ];
  assert.equal(selectAppUpdate(records, windows).tag, "v0.12.7");
  assert.equal(selectAppUpdate(records.slice(0, 4), windows), null);
  assert.equal(
    selectAppUpdate(
      [release("v0.12.9/../other", ["Lector-libre-0.12.9-Windows.exe"])],
      windows,
    ),
    null,
  );
});

test("selects the correct macOS, Android and Linux packages", () => {
  const records = [
    release("v0.12.8-macos-preview.1", [
      "Lector-libre-0.12.8-macOS-Apple-Silicon.dmg",
    ]),
    release("v0.12.7-macos-preview.1", ["Lector-libre-0.12.7-macOS-Intel.dmg"]),
    release("v0.12.8-android-preview.1", [
      "Lector-libre-0.12.8-Android-arm64.apk",
      "Lector-libre-0.12.8-MEmu.apk",
    ]),
    release("v0.12.9-linux-preview.1", [
      "lector-libre_0.12.9_amd64.deb.sha256",
    ]),
    release("v0.12.7-linux-preview.1", ["lector-libre_0.12.7_amd64.deb"]),
  ];
  const find = (platform, architecture) =>
    selectAppUpdate(records, { ...windows, platform, architecture });
  assert.equal(find("macos", "x86_64").tag, "v0.12.7-macos-preview.1");
  assert.equal(find("macos", "aarch64").tag, "v0.12.8-macos-preview.1");
  assert.match(find("android", "aarch64").filename, /arm64\.apk$/);
  assert.match(find("android", "x86_64").filename, /MEmu\.apk$/);
  assert.equal(find("linux", "x86_64").tag, "v0.12.7-linux-preview.1");
  assert.equal(find("linux", "aarch64"), null);
  assert.equal(supportsAppUpdates({ ...windows, platform: "ios" }), false);
});

test("compares version components numerically and ignores older releases", () => {
  const records = [
    release("v0.12.9", ["Lector-libre-0.12.9-Windows.exe"]),
    release("v0.12.10", ["Lector-libre-0.12.10-Windows.exe"]),
  ];
  assert.equal(selectAppUpdate(records, windows).tag, "v0.12.10");
  assert.equal(
    selectAppUpdate(records, { ...windows, releaseVersion: "0.13.0" }),
    null,
  );
});
test("recognizes portable Windows x64 releases without confusing source or simulator archives", () => {
  const archives = [
    "Lector-Libre-0.12.6-iOS-Simulator.zip",
    "Lector-Libre-0.12.6-iOS-Xcode.zip",
    "Lector-Libre-0.12.6-Windows-arm64.zip",
    "Lector-Libre-0.12.6-Windows-x64.zip.sha256",
    "Lector-Libre-0.12.6-Windows-x64.zip",
  ];
  const platform = { ...windows, releaseVersion: "0.12.4" };
  const records = [release("v0.12.6", archives, { prerelease: false })];
  assert.equal(selectAppUpdate(records, platform)?.filename, archives.at(-1));
  assert.equal(selectAppUpdate(records, windows), null);
  assert.equal(
    selectAppUpdate(records, { ...platform, architecture: "aarch64" }),
    null,
  );
});

test("selects the matching macOS installer when a stable release has both architectures", () => {
  const intel = "Lector-libre-0.12.7-macOS-Intel.dmg";
  const appleSilicon = "Lector-libre-0.12.7-macOS-Apple-Silicon.dmg";
  const assets = [
    intel,
    "Lector-libre-0.12.7-SHA256SUMS.txt",
    "Lector-libre-0.12.7-codigo-fuente.zip",
    appleSilicon,
  ];
  const platform = { ...windows, platform: "macos" };
  for (const filenames of [assets, [...assets].reverse()]) {
    const records = [release("v0.12.7", filenames, { prerelease: false })];
    for (const [architecture, filename] of [
      ["x86_64", intel],
      ["aarch64", appleSilicon],
    ]) {
      const update = selectAppUpdate(records, { ...platform, architecture });
      assert.equal(update?.tag, "v0.12.7");
      assert.equal(update?.filename, filename);
    }
  }
});
