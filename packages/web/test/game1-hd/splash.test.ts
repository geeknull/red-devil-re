import assert from "node:assert/strict";
import { getCachedImage, type Image } from "@red-devil/j2me-shim";
import { loadGameFixtures } from "../../../behavior-net/src/fixtures.ts";
import { matchSplash } from "../../src/hd/splash.ts";

for (const game of [1, 2] as const) {
  await loadGameFixtures(game);
  const path = game === 1 ? "/res/image.bin" : "/res/logo.bin";
  const ids = game === 1 ? [0, 1, 7, 8] : [1, 2, 3, 4];
  const other = getCachedImage<Image>(path, game === 1 ? 2 : 0);
  for (const id of ids) {
    const image = getCachedImage<Image>(path, id);
    const w = image.getWidth(), h = image.getHeight();
    const key = [0, 0, w, h].join();
    assert.equal(typeof matchSplash(game, image, key), "function", path + "#" + id);
    assert.equal(matchSplash(game, other, key), undefined);
    assert.equal(matchSplash(game, image, [1, 0, w - 1, h].join()), undefined);
    assert.equal(matchSplash(game === 1 ? 2 : 1, image, key), undefined);
  }
}
console.log("两代开机 8 张图标的原包图号、尺寸与错误裁片回退通过");
