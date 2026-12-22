import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

const indexSource = readFileSync(new URL('../src/index.ts', import.meta.url), 'utf8')

describe('官方网厅会话自动入池/保活调度已装车', () => {
  it('API 启动时挂载自动入池与保活调度，并在关闭时注销', () => {
    expect(indexSource).toContain('startOfficialSessionAutosaveScheduler()')
    expect(indexSource).toContain('startOfficialSessionKeepaliveScheduler()')
    expect(indexSource).toContain('stopOfficialSessionAutosaveScheduler')
    expect(indexSource).toContain('stopOfficialSessionKeepaliveScheduler')
  })
})
