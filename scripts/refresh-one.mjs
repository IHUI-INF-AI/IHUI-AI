import postgres from 'postgres'
import { readAccountForRefresh, refreshOne } from '../apps/api/src/services/relay-account-pool-scheduler.ts'
const sql = postgres({ host: '127.0.0.1', port: 8810, user: 'ihui', password: process.env.PGPASSWORD || 'fa6ZJRVkG1_vdTDCAGX0fUMZ8y0cDAbi', database: 'ihui_dev' })
const name = process.argv[2] || 'ok502319984@gmail.com'
const [r] = await sql`select id,name,cred_version,refresh_expires_at from ai_relay_account_pool where provider_code='workbuddy' and name=${name} limit 1`
if (!r) { console.log('not found'); process.exit(0) }
const row = await readAccountForRefresh(r.id)
console.log('before', r)
const ok = await refreshOne(row)
console.log('refresh', ok)
const [after] = await sql`select id,name,health_status,temp_unschedulable,cred_version,token_expires_at,refresh_expires_at,last_refresh_at from ai_relay_account_pool where id=${r.id}`
console.log('after', after)
await sql.end()
