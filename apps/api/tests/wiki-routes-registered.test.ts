/**
 * 知识库 Wiki(2026-12-29 第一刀)的"注册即装车"证明(2027-01-02 补)。
 *
 * 病灶与 team-memory 同型:routes/wiki.ts、services/wiki-service.ts、
 * packages/api-client/src/endpoints/wiki.ts、apps/web/app/(main)/wiki/page.tsx 与
 * apps/mobile-rn/src/screens/WikiScreen.tsx 全在库,唯独 registerRoutes 里没这一行注册
 * ⇒ /api/wiki/* 生产 404,而 typecheck / lint / 单测全都不会红(路由测试自己 app.register 挂载)。
 *
 * 判据做成路径合成比对:客户端路径基座必须逐字等于登记 prefix。
 */
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const HERE = dirname(fileURLToPath(import.meta.url))
const API_ROOT = resolve(HERE, '..')

const indexSrc = readFileSync(join(API_ROOT, 'src/routes/index.ts'), 'utf8')
const clientSrc = readFileSync(
  resolve(API_ROOT, '../../packages/api-client/src/endpoints/wiki.ts'),
  'utf8',
)

/** 从 registerRoutes 里取出该路由的注册 prefix(结构位:server.register(<plugin>, { prefix })) */
function registeredPrefix(pluginName: string): string | null {
  const re = new RegExp(
    `server\\.register\\(\\s*${pluginName}\\s*,\\s*\\{\\s*prefix:\\s*['"\`]([^'"\`]+)['"\`]`,
    'u',
  )
  return re.exec(indexSrc)?.[1] ?? null
}

describe('知识库 Wiki 路由注册面', () => {
  it('routes/index.ts 必须 import 且注册 wikiRoutes', () => {
    expect(indexSrc).toMatch(/import\s*\{\s*wikiRoutes\s*\}\s*from\s*'\.\/wiki\.js'/u)
    expect(registeredPrefix('wikiRoutes')).toBeTruthy()
  })

  it('注册 prefix 必须逐字等于 api-client 调用的路径基座(漂移即红)', () => {
    const prefix = registeredPrefix('wikiRoutes')
    expect(prefix).toBe('/api/wiki')
    // 客户端所有指向本面的字面量路径都必须落在这个 prefix 之下(插值段折成 :x 再比)
    const clientPaths = [...clientSrc.matchAll(/[`'"](\/api\/wiki[^`'"\n]*)[`'"]/gu)]
      .map((m) => m[1]!.replace(/\$\{[^}]*\}/gu, ':x'))
    expect(clientPaths.length).toBeGreaterThan(0)
    for (const p of clientPaths) {
      expect(p.startsWith(prefix as string), `客户端路径 ${p} 不在注册 prefix ${prefix} 下`).toBe(
        true,
      )
    }
  })
})
