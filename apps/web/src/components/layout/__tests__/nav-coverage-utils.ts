import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

/** 定位 apps/web 根目录(测试既可能从仓库根也可能从 apps/web 运行)。 */
export function resolveWebRoot(): string {
  for (const candidate of [process.cwd(), path.resolve(process.cwd(), 'apps/web')]) {
    if (existsSync(path.join(candidate, 'app/(main)'))) return candidate
  }
  throw new Error(`未能从 cwd=${process.cwd()} 定位 apps/web 根`)
}

/** 递归收集某个 app/(main)/<dir> 下所有静态 page.tsx 路由。 */
export function collectRoutesUnder(webRoot: string, subDir: string): string[] {
  const root = path.join(webRoot, 'app/(main)', subDir)
  const out: string[] = []
  const walk = (dir: string) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name)
      if (entry.isDirectory()) {
        if (entry.name === '__tests__' || entry.name === 'node_modules') continue
        walk(full)
      } else if (entry.name === 'page.tsx' || entry.name === 'page.ts') {
        const rel = path
          .relative(path.join(webRoot, 'app/(main)'), full)
          .replace(/\\/g, '/')
          .replace(/\/page\.tsx?$/, '')
        out.push(`/${rel}`)
      }
    }
  }
  walk(root)
  return out
}

/** 从布局源码提取所有 'href: ...' 导航目标(只认字面量字符串)。 */
export function extractNavHrefs(layoutPath: string): string[] {
  const source = readFileSync(layoutPath, 'utf8')
  return Array.from(source.matchAll(/href:\s*'([^']+)'/g), (m) => m[1] ?? '')
}