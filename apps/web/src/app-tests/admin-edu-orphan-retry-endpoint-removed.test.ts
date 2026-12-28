import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
const here = path.dirname(fileURLToPath(import.meta.url))
const repo = path.resolve(here, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')
describe('学习报名旧重试接口彻底下线守护', () => {
  it('后端路由、OpenAPI、CLI 接口清单不再保留无页面消费的旧重试接口', () => {
    expect(read('apps/api/src/routes/admin-extended/edu-routes.ts')).not.toContain('signup-batchlesson')
    expect(read('apps/api/openapi.json')).not.toContain('signup-batchlesson')
    expect(read('apps/cli/src/tools/api-endpoints.generated.ts')).not.toContain('signup-batchlesson')
    expect(read('apps/api/tests/g624-uuid-param-guards.test.ts')).not.toContain('signup-batchlesson')
  })
  it('对应旧页面治理守护仍禁止旧页面回潮', () => {
    expect(read('apps/web/tests/page-governance-legacy-removed.test.ts')).toContain('/admin/edu/learn/signup-batchlesson')
  })
})
