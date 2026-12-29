// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { describe, it, expect, vi } from 'vitest'

vi.mock('../src/db/index.js', () => {
  const limitChain = vi.fn().mockResolvedValue([])
  const whereChain = { limit: limitChain }
  return {
    db: {
      select: vi.fn().mockReturnValue({
        from: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue(whereChain),
          groupBy: vi.fn().mockReturnValue({ orderBy: vi.fn().mockResolvedValue([]) }),
          orderBy: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([]) }),
          limit: limitChain,
        }),
      }),
      insert: vi.fn().mockReturnValue({
        values: vi.fn().mockReturnValue({
          returning: vi.fn().mockResolvedValue([]),
          onConflictDoNothing: vi.fn().mockResolvedValue(undefined),
        }),
      }),
      update: vi.fn().mockReturnValue({
        set: vi.fn().mockReturnValue({
          where: vi.fn().mockReturnValue({ returning: vi.fn().mockResolvedValue([]) }),
        }),
      }),
      delete: vi.fn().mockReturnValue({ where: vi.fn().mockResolvedValue(undefined) }),
    },
    dbRead: {},
    dbClient: {},
  }
})

vi.mock('@ihui/database', () => ({
  zhihuiValueAccounts: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) => (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  zhihuiValueTransactions: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) => (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  apiQuotaGrants: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) => (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  userPoints: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  pointTransactions: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  signInRecords: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  levels: new Proxy({} as Record<string, unknown>, {
    get: (cache, prop) =>
      (cache[prop as string] ??= { name: String(prop), toString: () => String(prop) }),
  }),
  developerApiKeys: {
    alias: 'alias',
    allowedIps: 'allowed_ips',
    allowedModels: 'allowed_models',
    blockedIps: 'blocked_ips',
    costBalanceCents: 'cost_balance_cents',
    costUsedTotalCents: 'cost_used_total_cents',
    createdAt: 'created_at',
    description: 'description',
    expiresAt: 'expires_at',
    id: 'id',
    key: 'key',
    lastUsedAt: 'last_used_at',
    maxTokensPerReq: 'max_tokens_per_req',
    name: 'name',
    permissions: 'permissions',
    perModelRpmLimit: 'per_model_rpm_limit',
    perModelTpmLimit: 'per_model_tpm_limit',
    rateLimit: 'rate_limit',
    rateLimit1d: 'rate_limit_1d',
    rateLimit5h: 'rate_limit_5h',
    rateLimit7d: 'rate_limit_7d',
    secret: 'secret',
    status: 'status',
    tags: 'tags',
    tenantId: 'tenant_id',
    tokenBalance: 'token_balance',
    tokenUsedTotal: 'token_used_total',
    tpmLimit: 'tpm_limit',
    updatedAt: 'updated_at',
    userId: 'user_id',
  },
  aiCapabilities: {
    id: 'id',
    name: 'name',
    displayName: 'display_name',
    category: 'category',
    provider: 'provider',
    version: 'version',
    description: 'description',
    status: 'status',
    capabilitySchema: 'capability_schema',
    inputExample: 'input_example',
    outputExample: 'output_example',
    avgLatencyMs: 'avg_latency_ms',
    avgCostUsd: 'avg_cost_usd',
    qualityScore: 'quality_score',
    enabled: 'enabled',
    authorId: 'author_id',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  aiCapabilityTemplates: {
    id: 'id',
    name: 'name',
    category: 'category',
    description: 'description',
    templateSchema: 'template_schema',
    defaultPayload: 'default_payload',
    tags: 'tags',
    isBuiltin: 'is_builtin',
    useCount: 'use_count',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  },
  // 被测 service 经 plugins/auth → db/usercenter-queries 间接读取 users 列;
  // mock 必须提供这些列名,否则具名 import 在收集期就失败。
  users: {
    id: 'id',
    phone: 'phone',
    email: 'email',
    username: 'username',
    nickname: 'nickname',
    avatar: 'avatar',
    bio: 'bio',
    gender: 'gender',
    birthday: 'birthday',
    familyId: 'family_id',
    roleId: 'role_id',
    deptId: 'dept_id',
    status: 'status',
    isVip: 'is_vip',
    identityType: 'identity_type',
    level: 'level',
    isSystemAdmin: 'is_system_admin',
    inviteCode: 'invite_code',
    parentId: 'parent_id',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
    twoFactorEnabled: 'two_factor_enabled',
    twoFactorEnabledAt: 'two_factor_enabled_at',
  },
  userPreferences: {
    id: 'id',
    userId: 'user_id',
    group: 'group',
    key: 'key',
    value: 'value',
    updatedAt: 'updated_at',
  },
}))

vi.mock('../src/utils/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}))

vi.mock('bullmq', () => ({
  Queue: vi.fn().mockImplementation(() => ({
    add: vi.fn().mockResolvedValue({ id: 'job-1' }),
    getJob: vi.fn().mockResolvedValue(null),
    getJobs: vi.fn().mockResolvedValue([]),
    getJobCounts: vi
      .fn()
      .mockResolvedValue({ waiting: 0, active: 0, completed: 0, failed: 0, delayed: 0 }),
    obliterate: vi.fn().mockResolvedValue(undefined),
    close: vi.fn().mockResolvedValue(undefined),
  })),
}))

vi.mock('../src/config/index.js', () => ({
  config: { REDIS_URL: 'redis://localhost:6379', NODE_ENV: 'test' },
}))

import {
  registerProviderEndpoint,
  pingProvider,
  pingAllProviders,
  listDiscovered,
  groupByProvider,
  groupByCategory,
  refreshHealth,
  findByName,
} from '../src/services/ai/ai-capability-discovery.js'
import {
  enqueue,
  getStatus,
  cancel,
  listByUser,
  closeQueue,
  getQueueStats,
} from '../src/services/ai/generation-queue-service.js'

describe('AI 服务 smoke 测试', () => {
  describe('ai-capability-discovery 能力发现', () => {
    it('模块可加载且导出存在', () => {
      expect(registerProviderEndpoint).toBeDefined()
      expect(pingProvider).toBeDefined()
      expect(pingAllProviders).toBeDefined()
      expect(listDiscovered).toBeDefined()
      expect(groupByProvider).toBeDefined()
      expect(groupByCategory).toBeDefined()
      expect(refreshHealth).toBeDefined()
      expect(findByName).toBeDefined()
    })

    it('registerProviderEndpoint 注册端点不抛错', () => {
      expect(() => registerProviderEndpoint('openai', 'https://api.openai.com')).not.toThrow()
    })
  })

  describe('generation-queue-service 生成队列', () => {
    it('模块可加载且导出存在', () => {
      expect(enqueue).toBeDefined()
      expect(getStatus).toBeDefined()
      expect(cancel).toBeDefined()
      expect(listByUser).toBeDefined()
      expect(closeQueue).toBeDefined()
      expect(getQueueStats).toBeDefined()
    })

    it('所有导出为函数', () => {
      expect(typeof enqueue).toBe('function')
      expect(typeof getStatus).toBe('function')
      expect(typeof cancel).toBe('function')
      expect(typeof listByUser).toBe('function')
      expect(typeof closeQueue).toBe('function')
      expect(typeof getQueueStats).toBe('function')
    })
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
