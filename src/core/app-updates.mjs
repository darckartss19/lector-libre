const releaseTag =
  /^v(\d{1,6})\.(\d{1,6})\.(\d{1,6})(?:-[\da-z]+(?:[.-][\da-z]+)*)?$/i;

function versionParts(version) {
  if (typeof version !== "string") return null;
  return releaseTag
    .exec(version.startsWith("v") ? version : `v${version}`)
    ?.slice(1, 4)
    .map(Number);
}

function compareVersions(left, right) {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

function installerPattern({ platform, architecture }) {
  const arm64 = architecture === "aarch64";
  const x64 = architecture === "x86_64";
  switch (platform) {
    case "windows":
      if (arm64) return /[._-](?:arm64|aarch64)(?:[._-].*)?\.(?:exe|msi)$/i;
      return x64 ? /(?:-windows|[._-]x64[._-].*)\.(?:exe|msi)$/i : null;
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
    versionParts(platform.releaseVersion) && installerPattern(platform),
  );
}

export function selectAppUpdate(releases, platform) {
  const installed = versionParts(platform.releaseVersion);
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
    if (compareVersions(version, installed) <= 0) continue;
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
    const priority = selected ? compareVersions(version, selected.version) : 1;
    if (
      priority > 0 ||
      (priority === 0 && selected.prerelease && !release.prerelease)
    ) {
      selected = {
        tag,
        version,
        prerelease: release.prerelease,
        filename: asset.name,
      };
    }
  }
  return selected;
}
