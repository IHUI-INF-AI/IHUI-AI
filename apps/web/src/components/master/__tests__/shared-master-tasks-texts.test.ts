// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, expect, it } from 'vitest'

import { TEXTS, t } from '../shared-master-tasks-texts'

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
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
