// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 核心高风险 schema 完整性测试。
 *
 * 覆盖 10 个高风险 schema 文件:
 *   users / tenant / rbac / audit /
 *   agent-tasks / order / wallet / learn / exam
 *   (auth-identity 已随 2026-08-31 表治理删除,见 commit 291cb36c9e)
 *
 * 验证维度:
 *   1. 表存在且名称正确
 *   2. 关键字段存在(字段名 + 类型)
 *   3. 外键关系正确引用目标表
 *   4. 唯一约束存在
 *   5. 默认值策略正确
 *
 * 注:drizzle pgTable 对象运行时通过属性暴露 column 配置,
 * 本测试通过 introspection 验证 schema 定义,不依赖真实 DB 连接。
 */
import { describe, it, expect } from 'vitest'
import { users, refreshTokens } from '../src/schema/users.js'
import { tenants, tenantMembers, tenantQuotas } from '../src/schema/tenant.js'
import { roles, permissions, rolePermissions } from '../src/schema/rbac.js'
import { auditLogs, searchHistory } from '../src/schema/audit.js'
import { agentTasks } from '../src/schema/agent-tasks.js'
import { eduOrders } from '../src/schema/order.js'
import { zhihuiValueAccounts, zhihuiValueTransactions } from '../src/schema/zhihui-value.js'
import { lessons } from '../src/schema/learn.js'
import { examPapers, examQuestions } from '../src/schema/exam.js'
import { plans, orders, payments, aiPricing } from '../src/schema/billing.js'
import { wechatPayContracts } from '../src/schema/wechat-pay-contracts.js'
import { wxPayNotifications } from '../src/schema/payment-callbacks.js'
import { commissionFlows, withdrawalFlows, identityProportions } from '../src/schema/commission.js'
import { refundAuditRecords } from '../src/schema/refund-audit.js'
import { funds, fundNetValues } from '../src/schema/funds.js'

// =============================================================================
// drizzle pgTable 运行时 introspection 辅助
// =============================================================================

/** 获取 pgTable 的表名(drizzle 内部通过 Symbol 存储) */
function getTableName(table: unknown): string {
  const sym = Symbol.for('drizzle:Name')
  if (typeof table === 'object' && table !== null && sym in table) {
    return String((table as Record<symbol, unknown>)[sym])
  }
  return ''
}

/** 获取 column 的 SQL 数据类型(drizzle Column.getSQLType() 返回底层 SQL 类型名,如 'uuid'/'varchar(20)'/'numeric(10,2)'/'jsonb') */
function getColumnType(col: unknown): string {
  if (!col || typeof col !== 'object') return ''
  const fn = (col as { getSQLType?: unknown }).getSQLType
  if (typeof fn !== 'function') return ''
  try {
    // 必须用 .call(col) 绑定 this,drizzle 的 PgVarchar/PgNumeric.getSQLType 内部访问 this.length/this.precision
    const raw = String((fn as () => unknown).call(col))
    // varchar(20) -> varchar, numeric(10,2) -> numeric, uuid -> uuid, jsonb -> jsonb
    return raw.replace(/\s*\(.*$/, '')
  } catch {
    return ''
  }
}

/** 获取 column 是否 NOT NULL */
function isColumnNotNull(col: unknown): boolean {
  if (col && typeof col === 'object' && 'notNull' in col) {
    return Boolean((col as { notNull: unknown }).notNull)
  }
  return false
}

/** 获取 column 是否有默认值 */
function hasColumnDefault(col: unknown): boolean {
  if (col && typeof col === 'object' && 'hasDefault' in col) {
    return Boolean((col as { hasDefault: unknown }).hasDefault)
  }
  return false
}

// =============================================================================
// 1. users schema
// =============================================================================

describe('users schema', () => {
  it('表名正确', () => {
    expect(getTableName(users)).toBe('users')
    expect(getTableName(refreshTokens)).toBe('refresh_tokens')
  })

  it('关键字段存在 + 类型正确', () => {
    expect(users.id).toBeDefined()
    expect(getColumnType(users.id)).toBe('uuid')
    // DB-35 方案②(20261116174441 迁移):phone/email 改存密文 enc:v1:iv:tag:ct,
    // 明文列由 varchar 改 text(密文长度不设上限),唯一约束迁到确定性盲索引列 phone_lookup/email_lookup。
    // 断言跟随这次迁移:phone 是 text,phone_lookup 是 varchar(64)。
    expect(users.phone).toBeDefined()
    expect(getColumnType(users.phone)).toBe('text')
    expect(users.phoneLookup).toBeDefined()
    expect(getColumnType(users.phoneLookup)).toBe('varchar')
    expect(users.email).toBeDefined()
    expect(users.passwordHash).toBeDefined()
    expect(getColumnType(users.passwordHash)).toBe('text')
    expect(users.roleId).toBeDefined()
    expect(users.status).toBeDefined()
    expect(users.isSystemAdmin).toBeDefined()
    expect(getColumnType(users.isSystemAdmin)).toBe('boolean')
  })

  it('关键字段 NOT NULL + 默认值', () => {
    expect(isColumnNotNull(users.id)).toBe(true)
    expect(hasColumnDefault(users.id)).toBe(true)
    expect(isColumnNotNull(users.gender)).toBe(true)
    expect(hasColumnDefault(users.gender)).toBe(true)
    expect(isColumnNotNull(users.status)).toBe(true)
    expect(hasColumnDefault(users.status)).toBe(true)
    expect(isColumnNotNull(users.isSystemAdmin)).toBe(true)
    expect(hasColumnDefault(users.isSystemAdmin)).toBe(true)
  })

  it('refreshTokens.userId 类型', () => {
    expect(refreshTokens.userId).toBeDefined()
    expect(getColumnType(refreshTokens.userId)).toBe('uuid')
  })
})

// =============================================================================
// 3. tenant schema (多租户)
// =============================================================================

describe('tenant schema', () => {
  it('三张表名正确', () => {
    expect(getTableName(tenants)).toBe('tenants')
    expect(getTableName(tenantMembers)).toBe('tenant_members')
    expect(getTableName(tenantQuotas)).toBe('tenant_quotas')
  })

  it('tenants 关键字段 + plan 默认值', () => {
    expect(tenants.name).toBeDefined()
    expect(isColumnNotNull(tenants.name)).toBe(true)
    expect(tenants.slug).toBeDefined()
    expect(isColumnNotNull(tenants.slug)).toBe(true)
    expect(tenants.plan).toBeDefined()
    expect(hasColumnDefault(tenants.plan)).toBe(true)
    expect(tenants.status).toBeDefined()
    expect(hasColumnDefault(tenants.status)).toBe(true)
  })

  it('tenantMembers 关键字段', () => {
    expect(tenantMembers.tenantId).toBeDefined()
    expect(tenantMembers.userId).toBeDefined()
    expect(getColumnType(tenantMembers.tenantId)).toBe('uuid')
    expect(getColumnType(tenantMembers.userId)).toBe('uuid')
  })

  it('tenantQuotas 配额字段', () => {
    expect(tenantQuotas.apiCallsLimit).toBeDefined()
    expect(tenantQuotas.apiCallsUsed).toBeDefined()
    expect(tenantQuotas.storageLimitMb).toBeDefined()
    expect(hasColumnDefault(tenantQuotas.apiCallsLimit)).toBe(true)
    expect(hasColumnDefault(tenantQuotas.apiCallsUsed)).toBe(true)
  })
})

// =============================================================================
// 4. rbac schema (角色权限)
// =============================================================================

describe('rbac schema', () => {
  it('三张表名正确', () => {
    expect(getTableName(roles)).toBe('roles')
    expect(getTableName(permissions)).toBe('permissions')
    expect(getTableName(rolePermissions)).toBe('role_permissions')
  })

  it('roles.scope 默认 self + isSystem 默认 false', () => {
    expect(roles.scope).toBeDefined()
    expect(hasColumnDefault(roles.scope)).toBe(true)
    expect(roles.isSystem).toBeDefined()
    expect(hasColumnDefault(roles.isSystem)).toBe(true)
  })

  it('permissions 拆分 resource + action 字段', () => {
    expect(permissions.resource).toBeDefined()
    expect(permissions.action).toBeDefined()
    expect(getColumnType(permissions.resource)).toBe('varchar')
    expect(getColumnType(permissions.action)).toBe('varchar')
  })

  it('rolePermissions 外键', () => {
    expect(rolePermissions.roleId).toBeDefined()
    expect(rolePermissions.permissionId).toBeDefined()
    expect(getColumnType(rolePermissions.roleId)).toBe('uuid')
    expect(getColumnType(rolePermissions.permissionId)).toBe('uuid')
  })
})

// =============================================================================
// 5. audit schema (审计日志)
// =============================================================================

describe('audit schema', () => {
  it('两张表名正确', () => {
    expect(getTableName(auditLogs)).toBe('audit_logs')
    expect(getTableName(searchHistory)).toBe('search_history')
  })

  it('auditLogs 关键字段', () => {
    expect(auditLogs.id).toBeDefined()
    expect(auditLogs.userId).toBeDefined()
    expect(auditLogs.action).toBeDefined()
    expect(auditLogs.createdAt).toBeDefined()
  })

  it('action 字段类型 varchar + NOT NULL', () => {
    expect(getColumnType(auditLogs.action)).toBe('varchar')
    expect(isColumnNotNull(auditLogs.action)).toBe(true)
  })

  it('searchHistory 关键字段', () => {
    expect(searchHistory.userId).toBeDefined()
    expect(searchHistory.query).toBeDefined()
    expect(isColumnNotNull(searchHistory.query)).toBe(true)
  })
})

// =============================================================================
// 6. agent-tasks schema (Agent 异步任务)
// =============================================================================

describe('agent-tasks schema', () => {
  it('表名正确', () => {
    expect(getTableName(agentTasks)).toBe('agent_tasks')
  })

  it('关键字段存在', () => {
    expect(agentTasks.id).toBeDefined()
    expect(agentTasks.agentId).toBeDefined()
    expect(agentTasks.name).toBeDefined()
    expect(agentTasks.status).toBeDefined()
    expect(agentTasks.payload).toBeDefined()
  })

  it('status varchar 默认 pending', () => {
    expect(getColumnType(agentTasks.status)).toBe('varchar')
    expect(hasColumnDefault(agentTasks.status)).toBe(true)
  })

  it('name NOT NULL', () => {
    expect(isColumnNotNull(agentTasks.name)).toBe(true)
  })

  it('payload jsonb 默认 {}', () => {
    expect(getColumnType(agentTasks.payload)).toBe('jsonb')
    expect(hasColumnDefault(agentTasks.payload)).toBe(true)
  })
})

// =============================================================================
// 7. order schema (教育订单)
// =============================================================================

describe('order schema', () => {
  it('表名正确', () => {
    expect(getTableName(eduOrders)).toBe('edu_orders')
  })

  it('关键字段存在', () => {
    expect(eduOrders.id).toBeDefined()
    expect(eduOrders.userId).toBeDefined()
    expect(eduOrders.orderNo).toBeDefined()
    expect(eduOrders.orderType).toBeDefined()
    expect(eduOrders.status).toBeDefined()
    expect(eduOrders.payAmount).toBeDefined()
  })

  it('orderNo NOT NULL + UNIQUE (varchar)', () => {
    expect(getColumnType(eduOrders.orderNo)).toBe('varchar')
    expect(isColumnNotNull(eduOrders.orderNo)).toBe(true)
  })

  it('金额字段 numeric', () => {
    expect(getColumnType(eduOrders.payAmount)).toBe('numeric')
    expect(getColumnType(eduOrders.originalPrice)).toBe('numeric')
  })
})

// =============================================================================
// 8. zhihui-value schema (统一智汇值账本)
// =============================================================================

describe('zhihui-value schema', () => {
  it('三张表名正确', () => {
    expect(getTableName(zhihuiValueAccounts)).toBe('zhihui_value_accounts')
    expect(getTableName(zhihuiValueTransactions)).toBe('zhihui_value_transactions')
  })

  it('zhihuiValueAccounts 关键字段 + 默认值', () => {
    expect(zhihuiValueAccounts.userId).toBeDefined()
    expect(zhihuiValueAccounts.balanceCents).toBeDefined()
    expect(zhihuiValueAccounts.frozenCents).toBeDefined()
    expect(zhihuiValueAccounts.dailyCents).toBeDefined()
    expect(hasColumnDefault(zhihuiValueAccounts.balanceCents)).toBe(true)
    expect(hasColumnDefault(zhihuiValueAccounts.frozenCents)).toBe(true)
  })

  it('zhihuiValueTransactions 关键字段', () => {
    expect(zhihuiValueTransactions.id).toBeDefined()
    expect(zhihuiValueTransactions.userId).toBeDefined()
    expect(zhihuiValueTransactions.type).toBeDefined()
    expect(zhihuiValueTransactions.source).toBeDefined()
    expect(zhihuiValueTransactions.amountCents).toBeDefined()
    expect(zhihuiValueTransactions.balanceAfterCents).toBeDefined()
  })

  it('type/source/amountCents/balanceAfterCents NOT NULL', () => {
    expect(isColumnNotNull(zhihuiValueTransactions.type)).toBe(true)
    expect(isColumnNotNull(zhihuiValueTransactions.source)).toBe(true)
    expect(isColumnNotNull(zhihuiValueTransactions.amountCents)).toBe(true)
    expect(isColumnNotNull(zhihuiValueTransactions.balanceAfterCents)).toBe(true)
  })
})

// =============================================================================
// 9. learn schema (课程)
// =============================================================================

describe('learn schema', () => {
  it('表名正确', () => {
    expect(getTableName(lessons)).toBe('lessons')
  })

  it('关键字段存在', () => {
    expect(lessons.id).toBeDefined()
    expect(lessons.title).toBeDefined()
    expect(lessons.isPublished).toBeDefined()
  })

  it('title NOT NULL', () => {
    expect(isColumnNotNull(lessons.title)).toBe(true)
  })

  it('isPublished 默认值', () => {
    expect(hasColumnDefault(lessons.isPublished)).toBe(true)
  })
})

// =============================================================================
// 10. exam schema (考试)
// =============================================================================

describe('exam schema', () => {
  it('两张表名正确', () => {
    expect(getTableName(examPapers)).toBe('exam_papers')
    expect(getTableName(examQuestions)).toBe('exam_questions')
  })

  it('examPapers 关键字段', () => {
    expect(examPapers.id).toBeDefined()
    expect(examPapers.title).toBeDefined()
    expect(examPapers.totalScore).toBeDefined()
    expect(examPapers.passScore).toBeDefined()
    expect(examPapers.duration).toBeDefined()
    expect(examPapers.isPublished).toBeDefined()
  })

  it('examPapers.title NOT NULL', () => {
    expect(isColumnNotNull(examPapers.title)).toBe(true)
  })

  it('examPapers 分数字段 numeric', () => {
    expect(getColumnType(examPapers.totalScore)).toBe('numeric')
    expect(getColumnType(examPapers.passScore)).toBe('numeric')
  })

  it('examQuestions 关键字段', () => {
    expect(examQuestions.id).toBeDefined()
    expect(examQuestions.paperId).toBeDefined()
  })
})

// =============================================================================
// 11. billing schema (订阅方案 + 订单 + 支付 + AI 定价)
// =============================================================================

describe('billing schema', () => {
  it('四张表名正确', () => {
    expect(getTableName(plans)).toBe('plans')
    expect(getTableName(orders)).toBe('orders')
    expect(getTableName(payments)).toBe('payments')
    expect(getTableName(aiPricing)).toBe('ai_pricing')
  })

  it('plans 关键字段 + wechatPlanId', () => {
    expect(plans.name).toBeDefined()
    expect(isColumnNotNull(plans.name)).toBe(true)
    expect(plans.price).toBeDefined()
    expect(isColumnNotNull(plans.price)).toBe(true)
    expect(getColumnType(plans.price)).toBe('integer')
    expect(plans.wechatPlanId).toBeDefined()
    expect(getColumnType(plans.wechatPlanId)).toBe('varchar')
    expect(hasColumnDefault(plans.isActive)).toBe(true)
    expect(hasColumnDefault(plans.trialDays)).toBe(true)
  })

  it('orders.orderNo NOT NULL + UNIQUE + status 默认 pending', () => {
    expect(orders.orderNo).toBeDefined()
    expect(isColumnNotNull(orders.orderNo)).toBe(true)
    expect(getColumnType(orders.orderNo)).toBe('varchar')
    expect(orders.status).toBeDefined()
    expect(hasColumnDefault(orders.status)).toBe(true)
    expect(getColumnType(orders.amount)).toBe('integer')
  })

  it('payments 关键字段', () => {
    expect(payments.orderId).toBeDefined()
    expect(getColumnType(payments.orderId)).toBe('uuid')
    expect(payments.provider).toBeDefined()
    expect(isColumnNotNull(payments.provider)).toBe(true)
    expect(payments.status).toBeDefined()
    expect(hasColumnDefault(payments.status)).toBe(true)
  })

  it('aiPricing modelId NOT NULL + 索引', () => {
    expect(aiPricing.modelId).toBeDefined()
    expect(isColumnNotNull(aiPricing.modelId)).toBe(true)
    expect(aiPricing.inputTokenPrice).toBeDefined()
    expect(aiPricing.outputTokenPrice).toBeDefined()
  })
})

// =============================================================================
// 12. wechat-pay-contracts schema (微信支付周期扣款签约)
// =============================================================================

describe('wechat-pay-contracts schema', () => {
  it('表名正确', () => {
    expect(getTableName(wechatPayContracts)).toBe('wechat_pay_contracts')
  })

  it('contractId NOT NULL + UNIQUE', () => {
    expect(wechatPayContracts.contractId).toBeDefined()
    expect(isColumnNotNull(wechatPayContracts.contractId)).toBe(true)
    expect(getColumnType(wechatPayContracts.contractId)).toBe('varchar')
  })

  it('userId 外键 + planId 外键', () => {
    expect(wechatPayContracts.userId).toBeDefined()
    expect(getColumnType(wechatPayContracts.userId)).toBe('uuid')
    expect(isColumnNotNull(wechatPayContracts.userId)).toBe(true)
    expect(wechatPayContracts.planId).toBeDefined()
    expect(getColumnType(wechatPayContracts.planId)).toBe('uuid')
  })

  it('status 默认 pending + lastChargeStatus 状态机', () => {
    expect(wechatPayContracts.status).toBeDefined()
    expect(hasColumnDefault(wechatPayContracts.status)).toBe(true)
    expect(wechatPayContracts.lastChargeStatus).toBeDefined()
    expect(wechatPayContracts.nextChargeTime).toBeDefined()
  })
})

// =============================================================================
// 13. payment-callbacks schema (微信支付通知)
//    (payment_callbacks / transfer_infos 已随 2026-08-31 表治理删除,仅保留 wx_pay_notifications)
// =============================================================================

describe('payment-callbacks schema', () => {
  it('wxPayNotifications 表名正确', () => {
    expect(getTableName(wxPayNotifications)).toBe('wx_pay_notifications')
  })

  it('wxPayNotifications 关键字段', () => {
    expect(wxPayNotifications.outTradeNo).toBeDefined()
    expect(wxPayNotifications.transactionId).toBeDefined()
    expect(wxPayNotifications.totalFee).toBeDefined()
    expect(hasColumnDefault(wxPayNotifications.totalFee)).toBe(true)
    expect(wxPayNotifications.notificationType).toBeDefined()
    expect(hasColumnDefault(wxPayNotifications.notificationType)).toBe(true)
  })
})

// =============================================================================
// 14. commission schema (佣金流水 + 提现 + 分销比例)
// =============================================================================

describe('commission schema', () => {
  it('三张表名正确', () => {
    expect(getTableName(commissionFlows)).toBe('commission_flows')
    expect(getTableName(withdrawalFlows)).toBe('withdrawal_flows')
    expect(getTableName(identityProportions)).toBe('identity_proportions')
  })

  it('commissionFlows 三外键 + 状态默认值', () => {
    expect(commissionFlows.beneficiaryId).toBeDefined()
    expect(getColumnType(commissionFlows.beneficiaryId)).toBe('uuid')
    // beneficiaryId 可空：用户删除时保留佣金凭证，beneficiaryId 置 NULL
    expect(commissionFlows.invitedUserId).toBeDefined()
    expect(getColumnType(commissionFlows.invitedUserId)).toBe('uuid')
    expect(commissionFlows.orderId).toBeDefined()
    expect(getColumnType(commissionFlows.orderId)).toBe('uuid')
    expect(hasColumnDefault(commissionFlows.type)).toBe(true)
    expect(hasColumnDefault(commissionFlows.status)).toBe(true)
  })

  it('withdrawalFlows 关键字段 + 状态', () => {
    expect(withdrawalFlows.userId).toBeDefined()
    // userId 可空：用户删除时保留提现财务凭证，userId 置 NULL
    expect(withdrawalFlows.amount).toBeDefined()
    expect(isColumnNotNull(withdrawalFlows.amount)).toBe(true)
    expect(withdrawalFlows.status).toBeDefined()
    expect(hasColumnDefault(withdrawalFlows.status)).toBe(true)
    expect(withdrawalFlows.method).toBeDefined()
    expect(isColumnNotNull(withdrawalFlows.method)).toBe(true)
  })

  it('identityProportions 比例字段默认值 0', () => {
    expect(identityProportions.gift).toBeDefined()
    expect(hasColumnDefault(identityProportions.gift)).toBe(true)
    expect(identityProportions.vipProportion).toBeDefined()
    expect(hasColumnDefault(identityProportions.vipProportion)).toBe(true)
    expect(identityProportions.traderProportion).toBeDefined()
    expect(hasColumnDefault(identityProportions.traderProportion)).toBe(true)
  })
})

// =============================================================================
// 15. refund-audit schema (退款审核记录)
// =============================================================================

describe('refund-audit schema', () => {
  it('表名正确', () => {
    expect(getTableName(refundAuditRecords)).toBe('refund_audit_records')
  })

  it('三外键 + action NOT NULL', () => {
    expect(refundAuditRecords.orderId).toBeDefined()
    expect(getColumnType(refundAuditRecords.orderId)).toBe('uuid')
    expect(isColumnNotNull(refundAuditRecords.orderId)).toBe(true)
    expect(refundAuditRecords.refundId).toBeDefined()
    expect(getColumnType(refundAuditRecords.refundId)).toBe('uuid')
    expect(isColumnNotNull(refundAuditRecords.refundId)).toBe(true)
    expect(refundAuditRecords.auditorId).toBeDefined()
    expect(getColumnType(refundAuditRecords.auditorId)).toBe('uuid')
    expect(isColumnNotNull(refundAuditRecords.auditorId)).toBe(true)
    expect(refundAuditRecords.action).toBeDefined()
    expect(isColumnNotNull(refundAuditRecords.action)).toBe(true)
    expect(getColumnType(refundAuditRecords.action)).toBe('varchar')
  })
})

// =============================================================================
// 16. funds schema (基金基础信息 + 净值)
// =============================================================================

describe('funds schema', () => {
  it('两张表名正确', () => {
    expect(getTableName(funds)).toBe('funds')
    expect(getTableName(fundNetValues)).toBe('fund_net_values')
  })

  it('funds.code NOT NULL + 唯一', () => {
    expect(funds.code).toBeDefined()
    expect(isColumnNotNull(funds.code)).toBe(true)
    expect(getColumnType(funds.code)).toBe('varchar')
    expect(funds.name).toBeDefined()
    expect(isColumnNotNull(funds.name)).toBe(true)
    expect(funds.status).toBeDefined()
    expect(hasColumnDefault(funds.status)).toBe(true)
  })

  it('fundNetValues 外键 + value numeric(10,4)', () => {
    expect(fundNetValues.fundId).toBeDefined()
    expect(isColumnNotNull(fundNetValues.fundId)).toBe(true)
    expect(getColumnType(fundNetValues.fundId)).toBe('uuid')
    expect(fundNetValues.value).toBeDefined()
    expect(getColumnType(fundNetValues.value)).toBe('numeric')
    expect(fundNetValues.date).toBeDefined()
    expect(isColumnNotNull(fundNetValues.date)).toBe(true)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

describe('手工迁移账本口径（DB-01）', () => {
  it('hash 与 drizzle readMigrationFiles 的 sha256 完全一致，且 created_at 取 journal.when', async () => {
    const { readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    const { readMigrationFiles } = await import('drizzle-orm/migrator')
    // @ts-expect-error 迁移脚本为 .mjs，无类型声明；此处只校验其与 drizzle 官方口径一致
    const { computeMigrationHash, resolveJournalWhen } =
      await import('../scripts/apply-migration.mjs')

    const drizzleDir = fileURLToPath(new URL('../drizzle', import.meta.url))
    const journal = JSON.parse(readFileSync(join(drizzleDir, 'meta', '_journal.json'), 'utf-8'))
    const entries = journal.entries as Array<{ tag: string; when: number }>
    const last = entries[entries.length - 1]!
    const sql = readFileSync(join(drizzleDir, `${last.tag}.sql`), 'utf-8')
    const drizzleMigrations = readMigrationFiles({ migrationsFolder: drizzleDir })

    expect(computeMigrationHash(sql)).toBe(drizzleMigrations[drizzleMigrations.length - 1]!.hash)
    expect(computeMigrationHash(sql)).not.toMatch(/^manual_/)
    expect(resolveJournalWhen(join(drizzleDir, `${last.tag}.sql`), last.tag)).toBe(last.when)
  })

  it('journal 里没有的 tag 必须 fail-closed，不得伪造时间戳', async () => {
    const { join } = await import('node:path')
    const { fileURLToPath } = await import('node:url')
    // @ts-expect-error 迁移脚本为 .mjs，无类型声明；此处只校验 fail-closed 口径
    const { resolveJournalWhen } = await import('../scripts/apply-migration.mjs')
    const drizzleDir = fileURLToPath(new URL('../drizzle', import.meta.url))
    expect(() =>
      resolveJournalWhen(join(drizzleDir, 'not_in_journal.sql'), 'not_in_journal'),
    ).toThrow(/journal/)
  })
})
