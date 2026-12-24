let engine;
async function start() {
  const mod = await TesseractCore({ TesseractProgress: () => {} });
  const bytes = Uint8Array.from(atob(self.spanishModel), (c) =>
    c.charCodeAt(0),
  );
  mod.FS.writeFile("/spa.traineddata", bytes);
  const api = new mod.TessBaseAPI();
  if (api.Init("/", "spa", 1) !== 0) throw Error("init");
  return { mod, api };
}
self.onmessage = async ({ data: { pixels, width, height, mode } }) => {
  try {
    const { mod, api } = await (engine ??= start());
    const address = mod._malloc(pixels.length);
    try {
      mod.HEAPU8.set(pixels, address);
      api.SetPageSegMode(mode);
      api.SetImage(address, width, height, 4, width * 4);
      const text = api.GetUTF8Text().trim();
      self.postMessage({ text, score: api.MeanTextConf() });
    } finally {
      api.Clear();
      mod._free(address);
    }
  } catch (e) {
    self.postMessage({ error: String(e) });
  }
};
