// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

// 模块根落地页回归锁（2026-12-24 页面体检 9.43）
// 钉住 /edu、/hr、/member 三个空根目录已有总览落地页，且清单复用既有单一来源、不绕开权限过滤。
// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const here = dirname(fileURLToPath(import.meta.url))
const REPO = join(here, '../../../../../..')
const APP = join(REPO, 'apps/web/app/(main)')

const read = (rel: string) => readFileSync(join(APP, rel), 'utf8')

describe('模块根落地页', () => {
  it('/edu、/hr、/member 均有根页面且复用统一卡片网格', () => {
    for (const rel of ['edu/page.tsx', 'hr/page.tsx', 'member/page.tsx']) {
      expect(existsSync(join(APP, rel)), rel).toBe(true)
      expect(read(rel), rel).toContain('ModuleEntryGrid')
    }
    expect(read('publish/page.tsx')).toContain('ModuleEntryGrid')
  })

  it('/edu 与 /hr 复用域清单与权限过滤，普通用户不会看到无权管理入口', () => {
    const edu = read('edu/page.tsx')
    expect(edu).toContain('EDU_HUB_ITEMS')
    expect(edu).toContain('useNavVisibilityFilter')
    const hr = read('hr/page.tsx')
    expect(hr).toContain('HR_HUB_ITEMS')
    expect(hr).toContain('useNavVisibilityFilter')
  })

  it('/member 总览列出全部五个真实子页', () => {
    const page = read('member/page.tsx')
    for (const href of [
      '/member/coupons',
      '/member/exam/sign-up',
      '/member/exam/record',
      '/member/addresses',
      '/member/history',
    ]) {
      expect(page, href).toContain(href)
    }
  })
})
