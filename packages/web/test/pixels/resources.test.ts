import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { promisify } from "node:util";
import { scenes } from "./cases.ts";
import { sha256 } from "./compare.ts";

const root = resolve(import.meta.dirname, "../../../..");

async function binNames(dir: string) {
  // 二代原包还带有 res/vssver.scc，只比较游戏读取的 .bin 文件。
  return (await readdir(dir, { recursive: true })).filter(name => /\.bin$/i.test(name)).sort();
}

for (const game of [1, 2] as const) {
  test(`第${game}代 Web 资源文件名和内容与原始 JAR 逐字节一致`, async t => {
    const scene = scenes.find(s => s.game === game);
    assert.ok(scene, `缺少第${game}代原包信息`);
    const bytes = await readFile(join(root, `reverse/game${game}/0-jar`, scene.jar));
    assert.equal(sha256(bytes), scene.jarHash, `${scene.jar} 原包 SHA-256 不符`);

    // 只展开刚核对过的归档，无需运行游戏，也不依赖仓库里预先解包的副本。
    const dir = await mkdtemp(join(tmpdir(), "red-devil-resources-"));
    t.after(() => rm(dir, { recursive: true, force: true }));
    await writeFile(join(dir, "game.jar"), bytes);
    await promisify(execFile)("jar", ["xf", "game.jar", "res/"], { cwd: dir });
    const original = join(dir, "res");
    const web = join(root, "packages/web/public", game === 1 ? "res" : "res2");
    const expected = await binNames(original);
    const actual = await binNames(web);
    assert.ok(expected.length > 0, `${scene.jar} 中未找到 .bin 资源`);
    assert.deepEqual(actual, expected);
    for (const name of expected) {
      const source = await readFile(join(original, name));
      const copy = await readFile(join(web, name));
      assert.ok(copy.equals(source), `${web}/${name} 与 ${scene.jar} 内的 res/${name} 内容不同`);
    }
  });
}
