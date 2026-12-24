// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 公开分享页边缘路由回归（第 528 批）：
// /s/<shareId> 与 /api/shares/<id>/rt/_api/live 必须直连 API(8802)，不得落回 Next 的 404，
// 且 /a/ 仍保持只走本机回环，不随分享路由一起公开。
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const edge = readFileSync(join(ROOT, "deploy/win/ihui-local-edge.mjs"), "utf8");

function loadSharePortHelper() {
  const match = edge.match(
    /function artifactShareApiPortFor\(url\) \{[\s\S]*?\n\}/,
  );
  assert.ok(match, "边缘脚本缺少 artifactShareApiPortFor 路由判定函数");
  const fn = new Function(
    "API_PORT",
    `${match[0]}\nreturn artifactShareApiPortFor`,
  )(8802);
  return fn;
}

test("公开分享页与分享页实时 WebSocket 直连 API，查询串不影响判定", () => {
  const portFor = loadSharePortHelper();
  assert.equal(portFor("/s/abc123"), 8802);
  assert.equal(portFor("/s/abc123/sub/page.html?v=2"), 8802);
  assert.equal(portFor("/api/shares/abc123/rt/_api/live?t=token"), 8802);
  assert.equal(
    portFor("/a/abc123/"),
    null,
    "/a/ 仍是仅回环店主视图，不得经边缘公开",
  );
  assert.equal(portFor("/api/shares"), null);
  assert.equal(portFor("/api/shares/abc123/bundle"), null);
});

test("upstreamPortFor 与 HTTP 主分支都接入分享路由，且分支早于匿名 404 缓存", () => {
  assert.match(
    edge,
    /const sharePort = artifactShareApiPortFor\(path\)\s*\n\s*if \(sharePort\) return sharePort/,
  );
  const mainStart = edge.indexOf("// R58：公开分享页 `/s/<shareId>` 直连 API");
  const notFound = edge.indexOf("const notFoundKey = notFoundCacheKey(req)");
  assert.ok(
    mainStart > 0 && notFound > 0 && mainStart < notFound,
    "分享页分支必须早于匿名 404 缓存",
  );
  assert.match(
    edge,
    /if \(artifactShareApiPortFor\(req\.url\)\) \{\s*\n\s*proxyToUpstream\(req, res, started, API_PORT\)/,
  );
});
