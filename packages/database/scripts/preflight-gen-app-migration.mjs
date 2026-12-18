// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 生成式应用生产迁移前后体检（只读，不修改数据库）
// 用法：DATABASE_URL=postgresql://... node scripts/preflight-gen-app-migration.mjs
// 退出码：0=通过；1=存在阻断项；2=连接/查询失败
import postgres from 'postgres'

const url = process.env.DATABASE_URL
if (!url) {
  console.error('DATABASE_URL is required')
  process.exit(2)
}

const sql = postgres(url, { max: 1, connect_timeout: 10, idle_timeout: 5 })

try {
  const [identity] = await sql`
    SELECT current_user AS current_user,
           (SELECT rolsuper FROM pg_roles WHERE rolname = current_user) AS is_superuser
  `
  const [vector] = await sql`
    SELECT extversion FROM pg_extension WHERE extname = 'vector'
  `
  const [appRole] = await sql`
    SELECT rolname, rolcanlogin, rolsuper, rolbypassrls
    FROM pg_roles WHERE rolname = 'ihui_app'
  `
  const [tableProbe] = await sql`
    SELECT to_regclass('public.gen_apps') IS NOT NULL AS gen_app_present
  `

  const checks = []
  checks.push({
    name: 'current_user_not_app_role',
    ok: identity.current_user !== 'ihui_app',
    detail: `current_user=${identity.current_user}`,
  })
  checks.push({
    name: 'vector_extension',
    ok: Boolean(vector?.extversion),
    detail: vector?.extversion ?? 'missing; DBA must CREATE EXTENSION vector before migrate',
  })
  checks.push({
    name: 'app_role_exists',
    ok: Boolean(appRole?.rolcanlogin),
    detail: appRole ? `login=${appRole.rolcanlogin} super=${appRole.rolsuper} bypassrls=${appRole.rolbypassrls}` : 'missing; DBA must precreate ihui_app login role',
  })
  if (appRole) {
    checks.push({
      name: 'app_role_not_superuser',
      ok: appRole.rolsuper === false && appRole.rolbypassrls === false,
      detail: `rolsuper=${appRole.rolsuper} rolbypassrls=${appRole.rolbypassrls}`,
    })
  }

  let schema = null
  if (tableProbe.gen_app_present) {
    const [counts] = await sql`
      SELECT
        (SELECT count(*)::int FROM information_schema.tables
          WHERE table_schema='public' AND table_name LIKE 'gen_app_%') AS tables,
        (SELECT count(*)::int FROM pg_policies
          WHERE tablename LIKE 'gen_app_%') AS policies,
        (SELECT count(*)::int FROM pg_class c
          JOIN pg_namespace n ON n.oid=c.relnamespace
          WHERE n.nspname='public' AND c.relname LIKE 'gen_app_%'
            AND c.relrowsecurity AND c.relforcerowsecurity) AS forced_rls_tables
    `
    const ledger = await sql`
      SELECT count(*)::int AS applied FROM drizzle.__drizzle_migrations
    `.catch(() => [{ applied: 0 }])
    schema = { ...counts, migrationsApplied: ledger[0]?.applied ?? 0 }
    checks.push({ name: 'gen_app_table_count_14', ok: counts.tables === 14, detail: counts.tables })
    checks.push({ name: 'gen_app_policy_count_56', ok: counts.policies === 56, detail: counts.policies })
    checks.push({
      name: 'gen_app_forced_rls_14',
      ok: counts.forced_rls_tables === 14,
      detail: counts.forced_rls_tables,
    })
  }

  const ok = checks.every((check) => check.ok)
  console.log(
    JSON.stringify(
      {
        ok,
        mode: schema ? 'post-migration' : 'pre-migration',
        identity,
        vector: vector?.extversion ?? null,
        appRole: appRole ?? null,
        schema,
        checks,
      },
      null,
      2,
    ),
  )
  process.exit(ok ? 0 : 1)
} catch (error) {
  console.error(JSON.stringify({ ok: false, error: String(error?.message ?? error) }))
  process.exit(2)
} finally {
  await sql.end({ timeout: 3 })
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
