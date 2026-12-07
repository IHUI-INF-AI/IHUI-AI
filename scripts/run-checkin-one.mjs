import postgres from 'postgres'
import { postPoolRun } from '../apps/api/src/services/relay-account-pool-checkin-sync.ts'
const sql = postgres({ host: '127.0.0.1', port: 8810, user: 'ihui', password: process.env.PGPASSWORD || 'fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi', database: 'ihui_dev' })
const name = process.argv[2] || '19944895160'
const platform = process.argv[3] || 'doubao'
const [r] = await sql`select id, uid, owner_user_id, name from ai_relay_account_pool where provider_code=${platform} and is_enabled=true and name like ${name + '%'} order by updated_at desc limit 1`
if (!r) { console.log(JSON.stringify({ error: 'not found' })); process.exit(0) }
const out = await postPoolRun(platform, { poolAccountId: r.id, uid: r.uid, ownerUserId: r.owner_user_id })
console.log(JSON.stringify({ pool: { id: r.id, name: r.name, uid: r.uid }, out }, null, 2))
await sql.end()
