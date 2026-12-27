// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 错误文案单一出口(第 23 笔收编)。
 *
 * 守的是什么:RN 三根面曾有四处各写一份 `errorMessage`,其中三处逐字相同、一处是
 * "无 fallback" 形态。四处都在做同一件事 —— 把任意异常变成能给用户看的一行字。
 * 这件事在共享层**早就有了唯一实现** `toFriendlyOr`(packages/shared/src/utils/
 * error-messages.ts,注释里明写"存在的理由:`e instanceof Error ? e.message : t('x')`
 * 这种写法在移动端有 105 处"),四处副本属于漏网。
 *
 * 抄一份的代价不只是行数:
 *   - Groups / RepoWiki 的副本对裸对象直接 `String(err)` ⇒ 后端返回
 *     `{ errorCode, status }` 时界面出现 `[object Object]`;
 *   - TeamKnowledge 的副本只认 `instanceof Error` ⇒ 抛字符串错误时整份信息被丢掉;
 *   - PersonalHub 的副本没有 fallback ⇒ `String(undefined)` 把 `undefined` 印在界面上。
 *
 * 反向断言:四处不许再出现 `function errorMessage`,必须 import 深路径出口。
 * 特意断言"深路径"而不是 barrel —— mobile-rn 的 vitest 把 `@ihui/shared/utils`
 * 父别名指向 tests/__mocks__ 替身,走 barrel 会在运行期拿到 undefined。
 */
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { toFriendlyOr } from '@ihui/shared/utils/error-messages'

const FILES = [
  'packages/app/src/features/groups/GroupsScreen.tsx',
  'packages/app/src/features/repo-wiki/RepoWikiScreen.tsx',
  'packages/app/src/features/team-knowledge/TeamKnowledgeScreen.tsx',
  'apps/mobile-rn/src/screens/PersonalHubScreen.tsx',
]

describe('错误文案单一出口', () => {
  it('四处都不再自造 errorMessage,统一从共享深路径取', () => {
    for (const rel of FILES) {
      const src = readFileSync(resolve(__dirname, '../../..', rel), 'utf8')
      expect(src, `${rel} 应 import 共享出口`).toContain("from '@ihui/shared/utils/error-messages'")
      expect(src, `${rel} 不应再有 function errorMessage`).not.toMatch(/^function errorMessage\(/m)
      expect(src, `${rel} 不应再调用本地 errorMessage`).not.toMatch(/\berrorMessage\(/)
    }
  })

  it('带信息的错误原样透出(中文文案不被改写)', () => {
    expect(toFriendlyOr(new Error('网络超时'), '兜底')).toBe('网络超时')
    expect(toFriendlyOr('空间已满', '兜底')).toBe('空间已满')
  })

  it('没信息的错误回落到调用方自己的文案,而不是 undefined/[object Object]', () => {
    for (const empty of [undefined, null, '', new Error('   ')]) {
      expect(toFriendlyOr(empty, '加载失败')).toBe('加载失败')
    }
  })

  it('后端裸失败载荷({errorCode}/{status})不再被渲染成 [object Object]', () => {
    const byCode = toFriendlyOr({ errorCode: 'AUTH_REQUIRED' }, '兜底')
    expect(byCode).not.toBe('兜底')
    expect(byCode).not.toBe('[object Object]')

    const byStatus = toFriendlyOr({ status: 401 }, '兜底')
    expect(byStatus).not.toBe('兜底')
    expect(byStatus).not.toContain('[object')
  })

  it('英文裸错误不再直接贴到界面上', () => {
    const text = toFriendlyOr(new Error('fetch failed: The operation was aborted.'), '兜底')
    expect(text).not.toContain('fetch failed')
    expect(text).not.toBe('兜底')
  })

  it('PersonalHub 用到的两个兜底文案键在语言包里真实存在', () => {
    const zh = JSON.parse(
      readFileSync(resolve(__dirname, '../../../packages/i18n/messages/shared/zh-CN.json'), 'utf8'),
    ) as { common: Record<string, string> }
    expect(zh.common.error).toBeTruthy()
    expect(zh.common.loadFailed).toBeTruthy()

    const hubZh = JSON.parse(
      readFileSync(
        resolve(__dirname, '../../../packages/i18n/messages/mobile-rn/zh-CN.json'),
        'utf8',
      ),
    ) as { hub: Record<string, string> }
    expect(hubZh.hub.actionFailed).toContain('{message}')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
