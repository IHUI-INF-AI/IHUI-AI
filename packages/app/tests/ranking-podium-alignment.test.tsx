// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 排行榜前三甲颁奖台水平对齐回归锁(2026-12-16,李总真机「第一第二第三这三个卡片整体左右
 * 跟上下的容器没对齐」后钉住)。
 *
 * 钉:前三甲行的容器样式不自带水平内边距 —— PageFrame 已给「主滚动体之前的前置固定区」
 * 每个子节点包一层 paddingHorizontal = rnSpacingFor.pagePadX;这里再写一份
 * rnSpacing['sm-loose'](10)会叠成 26dp,卡片左右就比下面的列表窄一档。
 * 守门 scripts/check-rn-page-spacing-roles.mjs 的 R10(JSX 区扫描)同判。
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

const SRC = readFileSync(join(__dirname, '../src/features/ranking/RankingScreen.tsx'), 'utf8')

function styleBlock(name: string): string {
  const m = new RegExp(`^\\s*${name}:\\s*\\{`, 'm').exec(SRC)
  expect(m).toBeTruthy()
  let i = m!.index + m![0].length
  let depth = 1
  while (i < SRC.length && depth > 0) {
    if (SRC[i] === '{') depth++
    else if (SRC[i] === '}') depth--
    i++
  }
  return SRC.slice(m!.index, i)
}

describe('排行榜前三甲颁奖台与列表同一条水平竖线', () => {
  it('podiumRow 不自带水平内边距(水平留白只由 PageFrame 的 pagePadX 单源给)', () => {
    const block = styleBlock('podiumRow')
    expect(block).not.toMatch(/paddingHorizontal|paddingLeft|paddingRight/)
  })

  it('三甲→第4名、列表卡片之间的纵向间距统一走卡片间距角色 cardGap', () => {
    const stripComments = (s: string) => s.replace(/\/\/.*$/gm, '')
    const podium = stripComments(styleBlock('podiumRow'))
    expect(podium).toMatch(/marginTop:\s*rnSpacingFor\.cardGap/)
    expect(podium).not.toMatch(/paddingVertical/)
    const listBody = stripComments(styleBlock('listBody'))
    expect(listBody).toMatch(/paddingTop:\s*rnSpacingFor\.cardGap/)
    expect(listBody).not.toMatch(/pagePadTop/)
    const separator = stripComments(styleBlock('separator'))
    expect(separator).toMatch(/height:\s*rnSpacingFor\.cardGap/)
    expect(separator).not.toMatch(/height:\s*\d+\s*[,}]/)
  })
})

describe('排行榜周期分类菜单位于页头右侧动作槽', () => {
  it('全屏只有一个 CategoryMenu,且落在 PageShell 标准 actions 属性内而不是页头下方单独占一行', () => {
    const openStart = SRC.indexOf('<PageShell')
    const openEnd = SRC.indexOf('>', openStart)
    expect(openStart).toBeGreaterThan(-1)
    expect(openEnd).toBeGreaterThan(openStart)
    const openTag = SRC.slice(openStart, openEnd)
    expect(openTag).toContain('actions={')
    expect(openTag).toContain('<CategoryMenu')
    expect(openTag).toContain('items={rangeItems}')
    expect(openTag).toContain('selectedId={range}')
    expect(openTag).toContain('onSelect={onSelectRange}')
    expect((SRC.match(/<CategoryMenu/g) ?? []).length).toBe(1)
    const afterHeader = SRC.slice(openEnd + 1)
    expect(afterHeader).not.toContain('<CategoryMenu')
  })
})
