// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 把“直播中”状态同步成真实状态：
// - 自建 HLS 频道：查 MediaMTX /v3/paths/list，path ready 才算直播中；
// - B 站 iframe 频道：查 B 站 room get_info，live_status=1 才算直播中；
// - 查不到（接口挂了/网络失败）就跳过，不把频道误判成离线。
//
// 用法：
//   node scripts/sync-live-status.mjs           # 只打印，不改
//   node scripts/sync-live-status.mjs --apply   # 真正写库
//
// 环境变量：
//   DATABASE_URL              默认本地 8810
//   MEDIAMTX_API_URL          默认 http://127.0.0.1:9997
//   MEDIAMTX_API_USER/PASS    可选，API 开了 Basic Auth 时填
import postgres from 'postgres'

const apply = process.argv.includes('--apply')
const dbUrl = process.env.DATABASE_URL || 'postgres://ihui:DSaeuJRtfm12dn5HgMVZ3T74@localhost:8810/ihui'
const apiUrl = (process.env.MEDIAMTX_API_URL || 'http://127.0.0.1:9997').replace(/\/$/, '')
const apiUser = process.env.MEDIAMTX_API_USER || ''
const apiPass = process.env.MEDIAMTX_API_PASS || ''

const sql = postgres(dbUrl, { max: 1 })

async function fetchJson(url, headers = {}) {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(8000) })
  if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
  return res.json()
}

async function getMediaMtxReady() {
  const headers = {}
  if (apiUser) {
    headers.Authorization = `Basic ${Buffer.from(`${apiUser}:${apiPass}`).toString('base64')}`
  }
  const data = await fetchJson(`${apiUrl}/v3/paths/list`, headers)
  const map = new Map()
  for (const item of data.items || []) map.set(item.name, Boolean(item.ready))
  return map
}

async function getBilibiliLive(cid) {
  const data = await fetchJson(`https://api.live.bilibili.com/room/v1/Room/get_info?room_id=${cid}`)
  if (data.code !== 0 || !data.data) throw new Error(`bilibili code=${data.code}`)
  return data.data.live_status === 1
}

const channels = await sql`
  select id, title, play_url, is_live
  from live_channels
  where is_published = true
  order by sort desc
`

let mediaMtx = null
try {
  mediaMtx = await getMediaMtxReady()
  console.log(`MediaMTX 在线，${mediaMtx.size} 条 path`)
} catch (e) {
  console.warn(`MediaMTX 查询失败，自建频道本轮跳过：${e.message}`)
}

const changes = []
for (const ch of channels) {
  if (!ch.play_url) continue
  let live = null
  let source = ''

  const hls = ch.play_url.match(/^https?:\/\/[^/]+\/(live\/[^/]+)\/index\.m3u8/i)
  if (hls) {
    source = `mediamtx:${hls[1]}`
    if (mediaMtx) live = mediaMtx.get(hls[1]) ?? false
  }

  if (live === null) {
    const bili = ch.play_url.match(/[?&]cid=(\d+)/i)
    if (bili) {
      source = `bilibili:${bili[1]}`
      try {
        live = await getBilibiliLive(bili[1])
      } catch (e) {
        console.warn(`B 站 ${bili[1]} 查询失败，跳过：${e.message}`)
      }
    }
  }

  if (live === null) continue
  const changed = Boolean(ch.is_live) !== live
  changes.push({ id: ch.id, title: ch.title, source, was: ch.is_live, now: live, changed })
}

console.log(JSON.stringify(changes, null, 2))

if (!apply) {
  console.log('\n这是 dry-run，没有改任何数据。确认后加 --apply 执行。')
  await sql.end()
  process.exit(0)
}

const toUpdate = changes.filter((c) => c.changed)
for (const c of toUpdate) {
  await sql`update live_channels set is_live = ${c.now} where id = ${c.id}`
}
console.log(`\n已更新 ${toUpdate.length} 条直播状态。`)
await sql.end()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
