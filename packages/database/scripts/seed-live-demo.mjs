// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 写入两条“真实可播”的演示频道：一条自建 HLS，一条 B 站 iframe。
// 仅用于本地/验收环境；生产不要跑。
//
// 用法：
//   node scripts/seed-live-demo.mjs
//   DEMO_HLS_URL=https://live.aizhs.top/live/test/index.m3u8 \
//   DEMO_BILIBILI_URL='https://www.bilibili.com/blackboard/live/live-activity-player.html?cid=7734200&danmaku=0' \
//   node scripts/seed-live-demo.mjs
import postgres from 'postgres'
import { randomUUID } from 'node:crypto'

const url = process.env.DATABASE_URL || 'postgres://ihui:DSaeuJRtfm12dn5HgMVZ3T74@localhost:8810/ihui'
const hlsUrl = process.env.DEMO_HLS_URL || 'http://127.0.0.1:8888/live/test/index.m3u8'
const bilibiliUrl =
  process.env.DEMO_BILIBILI_URL ||
  'https://www.bilibili.com/blackboard/live/live-activity-player.html?cid=7734200&danmaku=0'

const sql = postgres(url, { max: 1 })
const now = new Date()
const end = new Date(now.getTime() + 2 * 60 * 60 * 1000)

const rows = [
  {
    title: '【自建】MediaMTX 真流测试',
    intro: 'OBS/ffmpeg 推 RTMP，MediaMTX 转 HLS，低延迟播放。',
    playUrl: hlsUrl,
    lecturerName: 'IHUI 直播栈',
    sort: 100,
  },
  {
    title: '【B站】官方活动播放器 iframe',
    intro: '零服务器兜底：嵌 B 站官方活动播放器，内容在 B 站。',
    playUrl: bilibiliUrl,
    lecturerName: 'B 站直播',
    sort: 99,
  },
]

for (const r of rows) {
  await sql`
    insert into live_channels
      (id, title, cover_image, intro, lecturer_name, play_url, start_time, end_time,
       is_live, is_published, view_count, sort, status)
    values
      (${randomUUID()}, ${r.title}, ${null}, ${r.intro}, ${r.lecturerName}, ${r.playUrl},
       ${now}, ${end}, true, true, 0, ${r.sort}, 1)
    on conflict (title) do update set
      intro = excluded.intro,
      lecturer_name = excluded.lecturer_name,
      play_url = excluded.play_url,
      start_time = excluded.start_time,
      end_time = excluded.end_time,
      is_live = true,
      is_published = true,
      sort = excluded.sort,
      status = 1
  `
}

const all = await sql`
  select title, play_url, is_live, is_published
  from live_channels
  where title in (${rows[0].title}, ${rows[1].title})
  order by sort desc
`
console.log(JSON.stringify(all, null, 2))
await sql.end()


// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
