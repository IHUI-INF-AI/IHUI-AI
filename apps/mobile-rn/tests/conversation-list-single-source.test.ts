// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const ROOT = path.resolve(__dirname, '..')
const APP = path.resolve(ROOT, '../../packages/app/src/features')

const SHELLS = [
  ['message-direct/MessageDirectScreen.tsx', 'memberId', 'nickname', 'messageDirect.title'],
  ['message-group/MessageGroupScreen.tsx', 'groupId', 'groupName', 'messageGroup.title'],
] as const

const BODY = path.join(APP, 'messages/ConversationListBody.tsx')

describe('会话列表共用正文', () => {
  it('正文只有一份,且带两行摘要与未读徽章', () => {
    const src = fs.readFileSync(BODY, 'utf8')
    expect(src).toContain('ConversationListBodyProps')
    expect(src).toContain('numberOfLines={2}')
    expect(src).toContain('UnreadCountBadge')
    expect(src).not.toContain("'99+'")
    expect(src).toContain('Refreshable')
    expect(src).toContain('ScreenSkeleton')
  })

  it('正文不得把某个具体业务类型的字段名写进排布(泛型取值)', () => {
    const src = fs.readFileSync(BODY, 'utf8')
    for (const leaked of [
      'memberId',
      'groupName',
      'nickname',
      'groupId',
      'messageDirect',
      'messageGroup',
    ]) {
      expect(src, `正文里出现了业务字段 ${leaked}`).not.toContain(leaked)
    }
  })

  it.each(SHELLS)(
    '%s 只剩页头与取值口径,不再自带列表/样式',
    (rel, keyField, nameField, titleKey) => {
      const src = fs.readFileSync(path.join(APP, rel), 'utf8')
      // 不得回潮:排版与样式一律回共用正文
      expect(src).not.toContain('FlatList')
      expect(src).not.toContain('StyleSheet')
      expect(src).not.toContain('createStyles')
      expect(src).not.toContain('PressableCard')
      // 页面级入口必须还在自己手里(PageShell),词条与取值口径必须在
      expect(src).toContain('<PageShell')
      expect(src).toContain(keyField)
      expect(src).toContain(nameField)
      expect(src).toContain(titleKey)
      expect(src).toContain('ConversationListBody')
    },
  )

  it('群聊卡片不再出现嵌套的同名 card 层(双份内距的旧缺陷)', () => {
    const src = fs.readFileSync(BODY, 'utf8')
    const nested = /<PressableCard[\s\S]{0,200}?<View style=\{styles\.card\}>/.test(src)
    expect(nested).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
