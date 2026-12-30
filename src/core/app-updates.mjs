const releaseTag =
  /^v(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-(?:(?:macos|linux|windows|android)-)?(nightly|preview|beta|rc)\.(\d{1,12}))?$/;

const stages = { nightly: 0, preview: 1, beta: 2, rc: 3, stable: 4 };

function installedParts(version) {
  if (typeof version !== "string") return null;
  const legacy = /^v?(\d+\.\d+\.\d+)-scan\.\d+(?:-multiplataforma)?$/.exec(
    version,
  );
  if (!legacy) return versionParts(version);
  const parts = versionParts(legacy[1]);
  return parts && [...parts.slice(0, 3), -1, 0];
}

function versionParts(version) {
  if (typeof version !== "string") return null;
  const match = releaseTag.exec(
    version.startsWith("v") ? version : "v" + version,
  );
  if (!match) return null;
  const [, major, minor, patch, stage = "stable", build = "0"] = match;
  return [+major, +minor, +patch, stages[stage], +build];
}

function compareVersions(left, right) {
  for (let i = 0; i < left.length; i++) {
    if (left[i] !== right[i]) return left[i] - right[i];
  }
  return 0;
}

export function updateChannel(value) {
  return value === "nightly" || value === "beta" ? value : "stable";
}

function installerPattern({ platform, architecture }) {
  const arm64 = architecture === "aarch64";
  const x64 = architecture === "x86_64";
  switch (platform) {
    case "windows":
      if (arm64) return /[._-](?:arm64|aarch64)(?:[._-].*)?\.(?:exe|msi)$/i;
      return x64
        ? /(?:(?:-windows|[._-]x64[._-].*)\.(?:exe|msi)|-windows-x64\.zip)$/i
        : null;
    case "macos":
      if (arm64) return /(?:apple[._-]silicon|aarch64|arm64|universal)\.dmg$/i;
      return x64 ? /(?:intel|x64|x86_64|universal)\.dmg$/i : null;
    case "linux":
      if (arm64) return /(?:aarch64|arm64)\.(?:deb|rpm|appimage)$/i;
      return x64 ? /(?:amd64|x86_64|x64)\.(?:deb|rpm|appimage)$/i : null;
    case "android":
      if (arm64) return /(?:arm64(?:-v8a)?|universal)\.apk$/i;
      return x64 || architecture === "x86"
        ? /(?:memu|x86_64|universal)\.apk$/i
        : null;
    default:
      return null;
  }
}

export function supportsAppUpdates(platform) {
  return Boolean(
    installedParts(platform.releaseVersion) && installerPattern(platform),
  );
}

export function selectAppUpdate(releases, platform, channel = "stable") {
  const minimumStage = {
    stable: stages.stable,
    beta: stages.preview,
    nightly: stages.nightly,
  }[updateChannel(channel)];
  const installed = installedParts(platform.releaseVersion);
  const installer = installerPattern(platform);
  if (!installed || !installer || !Array.isArray(releases)) return null;

  let selected = null;
  for (const release of releases) {
    if (
      !release ||
      release.draft !== false ||
      typeof release.prerelease !== "boolean"
    )
      continue;
    const tag = release.tag_name;
    if (typeof tag !== "string" || !releaseTag.test(tag)) continue;
    const version = versionParts(tag);
    const stage = version[3];
    if (
      release.prerelease !== (stage !== stages.stable) ||
      stage < minimumStage ||
      compareVersions(version, installed) <= 0
    )
      continue;
    const asset =
      Array.isArray(release.assets) &&
      release.assets.find(
        (file) =>
          file?.state === "uploaded" &&
          typeof file.name === "string" &&
          /^lector[ _-]libre[ _-]/i.test(file.name) &&
          installer.test(file.name),
      );
    if (!asset) continue;
    if (!selected || compareVersions(version, selected.version) > 0) {
      selected = {
        tag,
        version,
        prerelease: release.prerelease,
        filename: asset.name,
        notes:
          typeof release.body === "string"
            ? release.body.trim().slice(0, 1200)
            : "",
      };
    }
  }
  return selected;
}
