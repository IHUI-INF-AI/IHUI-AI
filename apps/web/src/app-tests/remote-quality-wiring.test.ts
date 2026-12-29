import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程自适应画质接线锁', () => {
  it('远程页使用共享画质控制器并保留手动锁档', () => {
    const src = read('page.tsx')
    expect(src).toContain('createRemoteQualityState')
    expect(src).toContain('evaluateRemoteQuality')
    expect(src).toContain('lockRemoteQuality')
    expect(src).toContain("phase !== 'streaming' || document.hidden")
    expect(src).toContain('applyPreset(evaluated.key, false)')
    expect(src).toContain('applyPreset(key, true)')
  })

  it('四档画质仍复用既有预设单一真相源', () => {
    const src = read('page.tsx')
    expect(src).toContain('QUALITY_PRESETS[key]')
    expect(src).not.toContain('bitrateMbps: 3,')
  })
})
