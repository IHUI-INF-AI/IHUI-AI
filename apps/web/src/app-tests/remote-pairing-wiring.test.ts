import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 协助连接码共享规则接线锁', () => {
  it('连接 hook 使用共享归一化与合法性判断，不再手写正则', () => {
    const src = read('use-remote-connection.ts')
    expect(src).toContain('normalizeRemotePairCode')
    expect(src).toContain('isValidRemotePairCode')
    expect(src).not.toContain('!/^[A-Z0-9]{6,10}$/.test(code)/')
  })
})
