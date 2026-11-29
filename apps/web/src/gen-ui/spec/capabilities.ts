// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 能力注册表（生成物与真实接口之间唯一的接缝）
 *
 * 为什么 spec 里不允许写 URL：
 *  - spec 一旦能携带任意 URL/SQL，AI 就能绕过鉴权直接读任意接口 —— 这是这套架构最大的翻车点。
 *  - 所以 spec 只写能力 ID，真实 method/path 由本文件（生产环境应由 apps/api 的路由表生成）决定。
 *
 * 生产接入方式（POC 之后）：
 *  - 从 apps/api 的 Fastify 路由注册表导出 { id, method, url, permission }；
 *  - 本文件改为该表的只读投影，禁止手写第二份（AGENTS.md §3 跨端单一真相源）。
 */

export type CapabilityMethod = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

export interface CapabilityDef {
  id: string
  description: string
  method: CapabilityMethod
  /** 路径模板，:name 为路径参数 */
  pathTemplate: string
  permission?: string
}

export const CAPABILITIES: Record<string, CapabilityDef> = {
  'admin.configs.list': {
    id: 'admin.configs.list',
    description: '配置列表',
    method: 'GET',
    pathTemplate: '/api/admin/configs',
    permission: 'admin:configs:view',
  },
  'admin.configs.create': {
    id: 'admin.configs.create',
    description: '新建配置',
    method: 'POST',
    pathTemplate: '/api/admin/configs',
    permission: 'admin:configs:manage',
  },
  'admin.configs.update': {
    id: 'admin.configs.update',
    description: '更新配置',
    method: 'PATCH',
    pathTemplate: '/api/admin/configs/:id',
    permission: 'admin:configs:manage',
  },
  'admin.configs.delete': {
    id: 'admin.configs.delete',
    description: '删除配置',
    method: 'DELETE',
    pathTemplate: '/api/admin/configs/:id',
    permission: 'admin:configs:manage',
  },
}

export function capabilityIds(): string[] {
  return Object.keys(CAPABILITIES)
}

/**
 * 生成式页面的通用能力：gen.<tableName>.<list|create|update|delete>
 *
 * 为什么允许这类"动态 ID"：每张表的接口不该手写一遍，否则生成式只是把代码搬到后端。
 * 安全性靠三点兜住：
 *   1. 路径模板固定为 /api/gen-data/<tableName>，spec 依然无法指定任意 URL；
 *   2. 服务端只对已导入 gen_table 的表放行，未导入一律 404；
 *   3. 表名限制为小写标识符，且真实鉴权在 API（requireAdmin）。
 */
const GENERATED_CAPABILITY = /^gen\.([a-z][a-z0-9_]{0,62})\.(list|create|update|delete)$/

const GENERATED_OPS: Record<
  string,
  { method: CapabilityMethod; suffix: string; label: string }
> = {
  list: { method: 'GET', suffix: '', label: '列表' },
  create: { method: 'POST', suffix: '', label: '新建' },
  update: { method: 'PATCH', suffix: '/:id', label: '更新' },
  delete: { method: 'DELETE', suffix: '/:id', label: '删除' },
}

export function generatedCapabilityDef(id: string): CapabilityDef | null {
  const match = GENERATED_CAPABILITY.exec(id)
  if (!match) return null
  const table = match[1]
  const op = match[2]
  const meta = op ? GENERATED_OPS[op] : undefined
  if (!table || !meta) return null
  return {
    id,
    description: `${table} ${meta.label}`,
    method: meta.method,
    pathTemplate: `/api/gen-data/${table}${meta.suffix}`,
    permission: 'admin:gen-data:manage',
  }
}

export function hasCapability(id: string): boolean {
  return (
    Object.prototype.hasOwnProperty.call(CAPABILITIES, id) || generatedCapabilityDef(id) !== null
  )
}

/** 取能力，未注册直接抛错（硬边界，不做驼峰式兜底） */
export function getCapability(id: string): CapabilityDef {
  const cap = CAPABILITIES[id] ?? generatedCapabilityDef(id)
  if (!cap) throw new Error(`能力 ${id} 不在白名单内`)
  return cap
}

const PATH_PARAM = /:([A-Za-z_][A-Za-z0-9_]*)/g

export interface CapabilityRequest {
  method: CapabilityMethod
  path: string
  payload?: Record<string, unknown>
}

/**
 * 把能力 ID + 参数编译成真实请求。路径参数缺失时抛错而不是拼一个坏 URL。
 */
export function resolveCapabilityRequest(
  id: string,
  params: Record<string, unknown>,
): CapabilityRequest {
  const cap = getCapability(id)
  const used = new Set<string>()

  const path = cap.pathTemplate.replace(PATH_PARAM, (_matched, name: string) => {
    used.add(name)
    const value = params[name]
    if (value === undefined || value === null || value === '') {
      throw new Error(`能力 ${id} 缺少路径参数 ${name}`)
    }
    return encodeURIComponent(String(value))
  })

  const rest = Object.entries(params).filter(
    ([key, value]) => !used.has(key) && value !== undefined && value !== null && value !== '',
  )

  if (cap.method === 'GET') {
    const query = new URLSearchParams(rest.map(([key, value]) => [key, String(value)])).toString()
    return { method: 'GET', path: query ? `${path}?${query}` : path }
  }

  return { method: cap.method, path, payload: Object.fromEntries(rest) }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
