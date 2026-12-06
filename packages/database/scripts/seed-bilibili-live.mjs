// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 只写入/更新一条 B 站官方活动播放器频道，适合“零服务器主链路”上线。
//
// 用法：
//   BILIBILI_ROOM_ID=6 DATABASE_URL=postgres://... node scripts/seed-bilibili-live.mjs
//   node scripts/seed-bilibili-live.mjs --room 6 --dry-run
//
// 说明：
// - 支持短号/真实房间号；脚本会先查 B 站 get_info，拿真实 room_id，避免 cid=6 报“无效的cid”。
// - 只 upsert 标题为“【B站】官方活动播放器”的这一条，不删除、不改其他频道。
// - 生产库请显式传 DATABASE_URL；不传时默认写本地 8810 库，避免误写。
import postgres from 'postgres'
import { randomUUID } from 'node:crypto'

const argRoom = process.argv.find((v) => v.startsWith('--room='))?.split('=')[1]
const argRoomNext = process.argv.indexOf('--room') >= 0 ? process.argv[process.argv.indexOf('--room') + 1] : undefined
const dryRun = process.argv.includes('--dry-run')
const roomInput = String(process.env.BILIBILI_ROOM_ID || argRoom || argRoomNext || '').trim()

if (!/^\d+$/.test(roomInput)) {
  console.error('缺少房间号：用 BILIBILI_ROOM_ID=6 或 --room 6 传入纯数字短号/真实房间号。')
  process.exit(2)
}

const infoRes = await fetch(
  `https://api.live.bilibili.com/room/v1/Room/get_info?room_id=${encodeURIComponent(roomInput)}`,
  { headers: { 'user-agent': 'IHUI-live-seed/1.0' } },
)
if (!infoRes.ok) {
  console.error(`B 站房间查询失败：HTTP ${infoRes.status}`)
  process.exit(3)
}
const info = await infoRes.json()
if (info.code !== 0 || !info.data?.room_id) {
  console.error(`B 站房间号无效：${info.message || info.msg || info.code}`)
  process.exit(4)
}

const roomId = String(info.data.room_id)
const liveStatus = Number(info.data.live_status)
const title = process.env.BILIBILI_TITLE || '【B站】官方活动播放器'
const intro =
  process.env.BILIBILI_INTRO ||
  `零服务器兜底：嵌 B 站官方活动播放器，房间 ${roomId}，内容在 B 站。`
const playUrl = `https://www.bilibili.com/blackboard/live/live-activity-player.html?cid=${roomId}&danmaku=0`

const target = process.env.DATABASE_URL || 'postgres://ihui:DSaeuJRtfm12dn5HgMVZ3T74@localhost:8810/ihui'
const safeTarget = target.replace(/:\/\/([^:]+):[^@]+@/, '://$1:***@')
console.log(
  JSON.stringify(
    {
      target: safeTarget,
      inputRoom: roomInput,
      roomId,
      liveStatus,
      live: liveStatus === 1,
      title,
      playUrl,
      dryRun,
    },
    null,
    2,
  ),
)
if (dryRun) process.exit(0)

const sql = postgres(target, { max: 1 })
const now = new Date()
const end = new Date(now.getTime() + 6 * 60 * 60 * 1000)
const rows = await sql`
  insert into live_channels
    (id, title, cover_image, intro, lecturer_name, play_url, start_time, end_time,
     is_live, is_published, view_count, sort, status)
  values
    (${randomUUID()}, ${title}, ${null}, ${intro}, ${'B 站直播'}, ${playUrl},
     ${now}, ${end}, ${liveStatus === 1}, true, 0, 200, 1)
  on conflict (title) do update set
    intro = excluded.intro,
    lecturer_name = excluded.lecturer_name,
    play_url = excluded.play_url,
    start_time = excluded.start_time,
    end_time = excluded.end_time,
    is_live = excluded.is_live,
    is_published = true,
    sort = excluded.sort,
    status = 1
  returning title, play_url, is_live, is_published, sort
`
console.log(JSON.stringify(rows, null, 2))
await sql.end()
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
