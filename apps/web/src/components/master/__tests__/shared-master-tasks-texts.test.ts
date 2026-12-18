// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { TEXTS, createMasterTasksT, t } from '../shared-master-tasks-texts'

/**
 * 这张 Web 文案表的防漂移锁（2026-12-14）。
 *
 * 病灶：`t` 由 Web 传给 `@ihui/rn-app` 的 MasterTasksScreen，表里少一条，
 * 页面上就直印键名。2026-12-14 就漏过 `taskCount`（任务分解卡右上角露出
 * `masterTasks.taskCount`）和运行中任务的 `pause/resume/stop` 三个钮。
 *
 * 判据不取"词包里有什么"，取"代码里调了什么"：扫全部调用点，逐个要求表里有值。
 * 这样 shared 词包增键不会红（这里只补真正用到的），而新调用点忘了补词就一定红。
 */

const HERE = path.dirname(fileURLToPath(import.meta.url))
const WEB_MASTER_DIR = path.resolve(HERE, '..')
const RN_MASTER_DIR = path.resolve(HERE, '../../../../../../packages/app/src/features/master')
const ZH_CN = path.resolve(HERE, '../../../../../../packages/i18n/messages/shared/zh-CN.json')

function listTsx(dir: string): string[] {
  if (!fs.existsSync(dir)) return []
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx$/.test(entry.name))
    .map((entry) => path.join(dir, entry.name))
}

function collectCalledKeys(): Map<string, string[]> {
  const found = new Map<string, string[]>()
  for (const file of [...listTsx(WEB_MASTER_DIR), ...listTsx(RN_MASTER_DIR)]) {
    const source = fs.readFileSync(file, 'utf8')
    const pattern = /\bt\(\s*['"`]masterTasks\.([A-Za-z0-9_]+)['"`]/g
    for (const match of source.matchAll(pattern)) {
      const key = match[1]
      if (!key) continue
      const at = path.relative(process.cwd(), file)
      found.set(key, [...(found.get(key) ?? []), at])
    }
  }
  return found
}

describe('Web 任务文案表', () => {
  it('代码里调到的每个 masterTasks 键都译得出中文', () => {
    const called = collectCalledKeys()
    // 扫不到文件说明路径变了，判红而不是假绿
    expect(called.size).toBeGreaterThan(20)

    const missing = [...called.entries()]
      .filter(([key]) => {
        const text = TEXTS[`masterTasks.${key}`]
        return !text || text === `masterTasks.${key}`
      })
      .map(([key, files]) => `${key} ← ${[...new Set(files)].join(', ')}`)

    expect(missing).toEqual([])
  })

  it('子任务数与三个运行控制钮都有中文', () => {
    expect(t('masterTasks.taskCount', { count: 3 })).toBe('3 个任务')
    expect(t('masterTasks.pause')).toBe('暂停')
    expect(t('masterTasks.resume')).toBe('继续')
    expect(t('masterTasks.stop')).toBe('停止')
  })

  it('取不到键时返回键本身（让上面那条测试能抓住，而不是静默空串）', () => {
    expect(t('masterTasks.notARealKey')).toBe('masterTasks.notARealKey')
  })

  it('五个语种都能取到对应译文（不再五语界面一律中文）', () => {
    expect(createMasterTasksT('en')('masterTasks.pause')).toBe('Pause')
    expect(createMasterTasksT('ja')('masterTasks.title')).toBe('マイタスク')
    expect(createMasterTasksT('ko')('masterTasks.taskCount', { count: 2 })).toBe('2개 작업')
    expect(createMasterTasksT('zh-TW')('masterTasks.pause')).toBe(t('masterTasks.pause'))
  })

  it('每一种语言的紧凑表都与 shared 词包逐字一致', () => {
    const root = path.resolve(HERE, '../../../../../../packages/i18n/messages/shared')
    for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko'] as const) {
      const pack = JSON.parse(fs.readFileSync(path.join(root, `${locale}.json`), 'utf8'))
        .masterTasks as Record<string, string>
      const translate = createMasterTasksT(locale)
      for (const [key, value] of Object.entries(pack)) {
        expect(translate(`masterTasks.${key}`), `${locale}.${key}`).toBe(value)
      }
    }
  })

  /**
   * 2026-12-15 补：这张表是"手抄的中文"，抄完就会和词包分叉。
   * 实测尾部漂了 8 条（空态说明、执行步骤、兜底署名、产物个数、详情按钮…），
   * 同一张卡手机上说「未署名」、桌面说「智能体」，读起来像两个人写的。
   * 判据：表里每条都得和 zh-CN 词包同键逐字相同（`locale` 是给共享屏的伪键，豁免）。
   */
  it('表里每条都和 zh-CN 词包逐字相同', () => {
    const zh = JSON.parse(fs.readFileSync(ZH_CN, 'utf8')).masterTasks as Record<string, string>
    const drifted: string[] = []
    for (const [fullKey, value] of Object.entries(TEXTS)) {
      if (fullKey === 'masterTasks.locale') continue
      const key = fullKey.replace(/^masterTasks\./, '')
      if (zh[key] !== value) drifted.push(`${key}: 表=「${value}」 词包=「${zh[key] ?? '(缺键)'}」`)
    }
    expect(drifted).toEqual([])
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
