import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const remoteDir = path.resolve(__dirname, '../../app/(main)/remote')
const read = (rel: string) => fs.readFileSync(path.join(remoteDir, rel), 'utf8')

describe('Web 远程界面偏好记忆接线锁', () => {
  it('远程页只通过白名单解析器读写画质与触控模式偏好', () => {
    const src = read('page.tsx')
    expect(src).toContain('REMOTE_UI_PREFS_STORAGE_KEY')
    expect(src).toContain('parseRemoteUiPreferences')
    expect(src).toContain('serializeRemoteUiPreferences')
    expect(src).toContain('persistUiPrefs({ quality: key as RemoteQualityTier })')
    expect(src).toContain('persistUiPrefs({ touchMode: mode })')
    expect(src).not.toContain('localStorage.setItem(REMOTE_UI_PREFS_STORAGE_KEY, JSON.stringify({ token')
  })
})