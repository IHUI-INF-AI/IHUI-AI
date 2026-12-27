// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用 14 张表的应用角色授权（迁移后执行，只授权 gen_app_* 表，不改 RLS）
// 用法：DATABASE_OWNER_URL=postgresql://owner:...@host:port/db \
//   node scripts/grant-gen-app-privileges.mjs [appRole]
// 输出 JSON 只包含角色名、表名与布尔结果，不打印连接串。
import postgres from 'postgres'

const ownerUrl = process.env.DATABASE_OWNER_URL
const appRole = process.argv[2] ?? process.env.DATABASE_APP_ROLE ?? 'ihui_app'
if (!ownerUrl) {
  console.error(JSON.stringify({ ok: false, error: 'DATABASE_OWNER_URL missing' }))
  process.exit(2)
}

const sql = postgres(ownerUrl, { max: 1, connect_timeout: 10 })
const tables = []
let roleExists = false
let roleCanLogin = false

try {
  const [role] = await sql`
    select rolname, rolcanlogin, rolsuper, rolbypassrls
    from pg_roles
    where rolname = ${appRole}
  `
  roleExists = Boolean(role)
  roleCanLogin = Boolean(role?.rolcanlogin)
  if (!role) {
    console.error(JSON.stringify({ ok: false, error: `role not found: ${appRole}` }))
    process.exit(2)
  }

  const rows = await sql`
    select tablename
    from pg_tables
    where schemaname = 'public' and tablename like 'gen_app_%'
    order by tablename
  `
  for (const row of rows) tables.push(row.tablename)
  if (tables.length !== 14) {
    console.error(JSON.stringify({ ok: false, error: `expected 14 gen_app tables, got ${tables.length}`, tables }))
    process.exit(2)
  }

  await sql`grant usage on schema public to ${sql(appRole)}`
  for (const table of tables) {
    await sql`grant select, insert, update, delete on table ${sql(`public.${table}`)} to ${sql(appRole)}`
  }

  const checks = []
  for (const table of tables) {
    const [row] = await sql`
      select
        has_table_privilege(${appRole}, ${`public.${table}`}, 'SELECT') as can_select,
        has_table_privilege(${appRole}, ${`public.${table}`}, 'INSERT') as can_insert,
        has_table_privilege(${appRole}, ${`public.${table}`}, 'UPDATE') as can_update,
        has_table_privilege(${appRole}, ${`public.${table}`}, 'DELETE') as can_delete
    `
    checks.push({ table, ...row })
  }

  const ok = checks.every((c) => c.can_select && c.can_insert && c.can_update && c.can_delete)
  console.log(JSON.stringify({
    ok,
    appRole,
    roleExists,
    roleCanLogin,
    tableCount: tables.length,
    checks,
  }, null, 2))
  process.exit(ok ? 0 : 1)
} finally {
  await sql.end({ timeout: 5 })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
