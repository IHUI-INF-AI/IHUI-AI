// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'

const lightSrc = readFileSync(resolve(__dirname, '../code-highlighter-light.ts'), 'utf8')

describe('轻量语法高亮器', () => {
  it('只注册常用语言且覆盖高频代码围栏', () => {
    for (const lang of ['typescript', 'tsx', 'javascript', 'json', 'bash', 'python', 'sql', 'yaml', 'markup']) {
      expect(lightSrc).toContain(`languages/prism/${lang}`)
    }
    expect(lightSrc).not.toMatch(/from ['"][^'"]*refractor\/all['"]/)
    expect(lightSrc).not.toMatch(/from ['"]react-syntax-highlighter\/dist\/esm\/prism['"]/)
  })
  it('注册 html/ts/sh 等常见别名,避免降级为纯文本', () => {
    expect(lightSrc).toMatch(/\['markup', \['html'/)
    expect(lightSrc).toMatch(/\['typescript', \['ts'\]/)
    expect(lightSrc).toMatch(/\['bash', \['sh'/)
  })
})
