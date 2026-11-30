// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用 14 张表逐表跨租户写入复核（影子库 8899，应用角色 ihui_app，FORCE RLS）。
// 用法：node scripts/gen-app-rls-all-tables.mjs
// 连接串：127.0.0.1:8899 / shadow_owner；本机 trust，无需密码。
// 结论只认 SQLSTATE=42501；任何一张表允许写入即失败。
import postgres from 'postgres'

const host = process.env.SHADOW_PGHOST ?? '127.0.0.1'
const port = Number(process.env.SHADOW_PGPORT ?? 8899)
const database = process.env.SHADOW_PGDATABASE ?? 'shadow_owner'
const owner = postgres({ host, port, database, username: 'ihui_migrator', max: 2 })
const app = postgres({ host, port, database, username: 'ihui_app', max: 2 })

const A = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'
const B = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'
const UA = '11111111-1111-4111-8111-111111111111'
const UB = '22222222-2222-4222-8222-222222222222'
const APP_A = 'aaaaaaaa-0000-4000-8000-000000000001'
const COLL_A = 'aaaaaaaa-0000-4000-8000-000000000002'
const REC_A = 'aaaaaaaa-0000-4000-8000-000000000003'

const tables = [
  'gen_apps', 'gen_app_versions', 'gen_app_collections', 'gen_app_records', 'gen_app_record_events',
  'gen_app_permissions', 'gen_app_jobs', 'gen_app_assets', 'gen_app_notify_configs', 'gen_app_square_meta',
  'gen_app_code_blocks', 'gen_app_external_requests', 'gen_app_favorites', 'gen_app_notifications',
]

// 每张表的跨租户插入语句：tenant_id 固定 B，app_id 用 A 保证外键先过，RLS 的 WITH CHECK 必须拒绝。
const inserts = {
  gen_apps: `insert into gen_apps (tenant_id,owner_id,slug,short_code,name,spec) values ('${B}','${UB}','rls-leak-app', 'rlsleak', 'RLS leak app', '{}'::jsonb) returning id`,
  gen_app_versions: `insert into gen_app_versions (tenant_id,app_id,version,spec) values ('${B}','${APP_A}',999,'{}'::jsonb) returning id`,
  gen_app_collections: `insert into gen_app_collections (tenant_id,app_id,key,name,schema) values ('${B}','${APP_A}','rls-leak-collection','RLS leak collection','{}'::jsonb) returning id`,
  gen_app_records: `insert into gen_app_records (tenant_id,app_id,collection_id,status,data) values ('${B}','${APP_A}','${COLL_A}','pending','{}'::jsonb) returning id`,
  gen_app_record_events: `insert into gen_app_record_events (tenant_id,app_id,record_id,type,payload) values ('${B}','${APP_A}','${REC_A}','rls.leak','{}'::jsonb) returning id`,
  gen_app_permissions: `insert into gen_app_permissions (tenant_id,app_id,user_id,role) values ('${B}','${APP_A}','${UB}','visitor') returning id`,
  gen_app_jobs: `insert into gen_app_jobs (tenant_id,app_id,type,status,payload) values ('${B}','${APP_A}','rls_leak','queued','{}'::jsonb) returning id`,
  gen_app_assets: `insert into gen_app_assets (tenant_id,app_id,storage_key,mime,size_bytes,scan_status) values ('${B}','${APP_A}','rls/leak.txt','text/plain',1,'passed') returning id`,
  gen_app_notify_configs: `insert into gen_app_notify_configs (tenant_id,app_id,role,channel,config) values ('${B}','${APP_A}','owner','email','{}'::jsonb) returning id`,
  gen_app_square_meta: `insert into gen_app_square_meta (tenant_id,app_id,listed) values ('${B}','${APP_A}',false) returning id`,
  gen_app_code_blocks: `insert into gen_app_code_blocks (tenant_id,app_id,block_id,kind,source,source_hash,manifest) values ('${B}','${APP_A}','rls-leak','custom_html','<b>x</b>','rls','{}'::jsonb) returning id`,
  gen_app_external_requests: `insert into gen_app_external_requests (tenant_id,app_id,block_id,url,expires_at) values ('${B}','${APP_A}','rls-leak','https://example.com',now()+interval '1 hour') returning id`,
  gen_app_favorites: `insert into gen_app_favorites (tenant_id,app_id,user_id) values ('${B}','${APP_A}','${UB}') returning id`,
  gen_app_notifications: `insert into gen_app_notifications (tenant_id,app_id,user_id,type,title,body) values ('${B}','${APP_A}','${UB}','rls_leak','RLS leak','RLS leak') returning id`,
}

const results = []
try {
  await owner.begin(async (tx) => {
    await tx`select set_config('app.bypass_rls', 'true', false)`
    await tx`select set_config('app.current_user_role', '1', false)`
    await tx`delete from gen_apps where id = ${APP_A} or slug = 'rls-app-a' or short_code = 'rlsa'`
    await tx`delete from users where id in (${UA}, ${UB})`
    await tx`insert into users (id) values (${UA}), (${UB}) on conflict (id) do nothing`
    await tx`insert into gen_apps (id,tenant_id,owner_id,slug,short_code,name,spec)
             values (${APP_A}, ${A}, ${UA}, 'rls-app-a', 'rlsa', 'RLS App A', '{}'::jsonb)`
    await tx`insert into gen_app_collections (id,tenant_id,app_id,key,name,schema)
             values (${COLL_A}, ${A}, ${APP_A}, 'items', 'Items', '{}'::jsonb)`
    await tx`insert into gen_app_records (id,tenant_id,app_id,collection_id,status,data)
             values (${REC_A}, ${A}, ${APP_A}, ${COLL_A}, 'approved', '{}'::jsonb)`
  })
  console.log('SETUP ok')

  for (const table of tables) {
    const conn = await app.reserve()
    let blocked = false
    let code = null
    let message = null
    try {
      await conn`begin`
      await conn`select set_config('app.tenant_id', ${A}, true)`
      try {
        await conn.unsafe(inserts[table])
        // 走到这里说明 WITH CHECK 没拦住；立刻回滚，不把测试脏数据留下。
        await conn`rollback`
        blocked = false
        message = 'insert succeeded — RLS bypass'
      } catch (err) {
        await conn`rollback`
        code = err?.code ?? null
        message = err?.message ?? String(err)
        blocked = code === '42501'
      }
    } finally {
      conn.release()
    }
    results.push({ table, blocked, code, message })
    console.log(`${blocked ? 'PASS' : 'FAIL'} ${table} code=${code} ${blocked ? '跨租户写入被拒' : message}`)
  }
} finally {
  await owner.begin(async (tx) => {
    await tx`select set_config('app.bypass_rls', 'true', false)`
    await tx`select set_config('app.current_user_role', '1', false)`
    await tx`delete from gen_apps where id = ${APP_A} or slug = 'rls-app-a' or short_code = 'rlsa'`
    await tx`delete from users where id in (${UA}, ${UB})`
  }).catch(() => undefined)
  await owner.end({ timeout: 5 })
  await app.end({ timeout: 5 })
}

const ok = results.every((r) => r.blocked)
console.log(JSON.stringify({ ok, tested: results.length, results }, null, 2))
process.exit(ok ? 0 : 1)
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
