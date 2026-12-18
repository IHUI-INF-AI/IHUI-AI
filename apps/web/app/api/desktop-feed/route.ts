// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 桌面端更新器 feed(2026-09-17 终极方案;2026-09-24 覆盖四平台)。
 *
 * 背景:更新 feed 此前放在 Gitee 分支——被仓库「单分支守门」规则删除三次;
 * 改放 Gitee release 附件——同名附件下载直链恒取旧文件;而"附件无法删除"这句已被实测推翻
 * (2026-09-24:GET /repos/{o}/{r}/releases/{id}/attach_files 会返回每个附件的 id,
 *  DELETE /repos/{o}/{r}/releases/{id}/attach_files/{file_id} 返回 204 即真删)。
 * 最终方案:**本站点作为 feed 真源**(与官网下载页共用 desktop-feed.generated.ts 快照,
 * 由 scripts/resolve-desktop-download.mjs 在发版时自动刷新)。
 *
 * 2026-09-24:payload 改由 @/config/desktop-feed-payload 统一拼装(与
 * /desktop-feed.json 同源,两 route 不再各自按 /Windows/i 挑单条);
 * platforms 四键映射来自快照 updaterPlatforms(生成侧已做空签名/dmg/宿主白名单过滤)。
 *
 * 端点可达性(2026-09-28 实测,取代本段此前那句错误声称):本站点 nginx 把 `location /api/` 整段
 * `proxy_pass http://blue_api`(见 deploy/nginx/nginx-blue-green.conf),所以这条 Next App Route
 * **经公网域名到不了** —— `https://www.aizhs.top/api/desktop-feed` 现读 404(由后端 Fastify 给出),
 * 只有 Next 自身端口(`http://localhost:8801/api/desktop-feed`)可达。
 * Tauri 更新器真正用的端点是 `/desktop-feed.json`:`apps/desktop/src-tauri/tauri.conf.json` 的
 * `plugins.updater.endpoints` 第一项现读为 `https://www.aizhs.top/desktop-feed.json`(2026-09-28 现读 200、
 * 四档 windows-x86_64 / linux-x86_64 / darwin-x86_64 / darwin-aarch64、version 0.1.49)。
 * 本文件是该 feed 的同源别名,全仓无运行期调用方(只有注释互引)—— 不得把它当更新器出口来"修"。
 */
import { buildDesktopFeedPayload } from '@/config/desktop-feed-payload'
import { resolveDesktopFeedForUpdater } from '@/config/desktop-feed-live'

export const revalidate = 600

export async function GET() {
  const feed = await resolveDesktopFeedForUpdater()
  const payload = buildDesktopFeedPayload(feed)
  if (!payload) {
    return Response.json({ error: 'no windows asset in snapshot' }, { status: 404 })
  }
  return Response.json(payload, {
    headers: {
      'Cache-Control': 'public, max-age=300',
      'X-Desktop-Feed-Version': feed.version,
    },
  })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
