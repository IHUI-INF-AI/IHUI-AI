/**
 * 对外业务口径的统一排除条件。
 *
 * 内部自用算力（管理员账号、E2E/探针/压测等测试账号，以及带 internalTest / isTestCall
 * 标记的调用）与对外经营收入、成本、毛利、转化漏斗完全隔离，统一在这里定义判据，
 * 避免各监控/洞察查询各写一套导致口径漂移。
 */
import { sql, type SQL, type SQLWrapper } from 'drizzle-orm'

export const INTERNAL_TEST_USERNAME_PATTERN = '^(e2e|test_e2e|zz-e2e|vshot|rt-local-bench)'

/** 该用户不是内部账号（系统管理员、任意后台管理员角色或开发测试账号）。 */
export function notInternalUserSql(userIdColumn: SQLWrapper): SQL {
  return sql`not exists (select 1 from users u where u.id = ${userIdColumn} and (u.is_system_admin = true or coalesce(u.role_id, 0) >= 1 or lower(coalesce(u.username, '')) ~ ${INTERNAL_TEST_USERNAME_PATTERN}))`
}

/** llm_call_logs 对外业务调用条件（不带前置 and，供 Drizzle where(and(...)) 与别名查询复用）。 */
export function externalLlmCallCondition(
  metadataColumn: SQLWrapper,
  userIdColumn: SQLWrapper,
): SQL {
  return sql`coalesce(${metadataColumn}->>'internalTest', '') <> 'true' and (${metadataColumn}->>'isTestCall') is distinct from 'true' and ${notInternalUserSql(userIdColumn)}`
}

/** llm_call_logs 内部自用调用条件（对外业务条件的精确补集，供原始日志按口径分流）。 */
export function internalLlmCallCondition(
  metadataColumn: SQLWrapper,
  userIdColumn: SQLWrapper,
): SQL {
  return sql`(coalesce(${metadataColumn}->>'internalTest', '') = 'true' or coalesce(${metadataColumn}->>'isTestCall', '') = 'true' or exists (select 1 from users u where u.id = ${userIdColumn} and (u.is_system_admin = true or coalesce(u.role_id, 0) >= 1 or lower(coalesce(u.username, '')) ~ ${INTERNAL_TEST_USERNAME_PATTERN})))`
}

/**
 * 内部自用中的「测试/探测」调用（用于质量评级样本剔除）。
 * 管理员真实使用属于内部自用，但仍参与质量评级；只有带测试标记或测试账号的调用被剔除。
 */
export function internalTestProbeCallCondition(
  metadataColumn: SQLWrapper,
  userIdColumn: SQLWrapper,
): SQL {
  return sql`(coalesce(${metadataColumn}->>'internalTest', '') = 'true' or coalesce(${metadataColumn}->>'isTestCall', '') = 'true' or exists (select 1 from users u where u.id = ${userIdColumn} and lower(coalesce(u.username, '')) ~ ${INTERNAL_TEST_USERNAME_PATTERN}))`
}

/** llm_call_logs 对外业务调用过滤（带前置 and，用于已有 WHERE 子句之后）。 */
export const LIVE_INTERNAL_TEST_FILTER = sql`and ${externalLlmCallCondition(sql`metadata`, sql`llm_call_logs.user_id`)}`

/**
 * ai_cost_records 对外业务成本记录过滤（不带前置 and；可直接放入 Drizzle and()，
 * 原始 SQL 里需要显式写成 `and ${...}`）。
 */
export const LIVE_COST_RECORD_INTERNAL_TEST_FILTER = sql`coalesce(metadata::jsonb->>'internalTest', '') <> 'true' and coalesce(metadata::jsonb->>'isTestCall', '') <> 'true' and ${notInternalUserSql(sql`ai_cost_records.user_id`)}`

/** 消费端智汇值流水对外业务过滤（带前置 and）。 */
export const LIVE_CONSUMER_ADMIN_FILTER = sql`and ${notInternalUserSql(sql`zhihui_value_transactions.user_id`)}`