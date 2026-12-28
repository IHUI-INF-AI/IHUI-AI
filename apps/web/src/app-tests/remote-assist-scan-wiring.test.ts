import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('Web/RN 协助码扫码连接接线锁', () => {
  it('Web 远程页识别 pairCode 查询参数并自动连接一次', () => {
    const page = read('apps/web/app/(main)/remote/page.tsx')
    expect(page).toContain("new URLSearchParams(window.location.search).get('pairCode')")
    expect(page).toContain('normalizeRemotePairCode(')
    expect(page).toContain('isValidRemotePairCode(normalized)')
    expect(page).toContain('void connectWithCode(normalized)')
  })

  it('RN 扫码屏识别协助码并带着 pairCode 进入远控屏', () => {
    const screen = read('apps/mobile-rn/src/screens/RemoteAssistScanScreen.tsx')
    expect(screen).toContain("from '@/platform/camera'")
    expect(screen).toContain('extractPairCode')
    expect(screen).toContain('normalizeRemotePairCode(')
    expect(screen).toContain('/remote?pairCode=')
    expect(screen).toContain("navigation.replace('RemoteControl'")

    const nav = read('apps/mobile-rn/src/navigation/RootNavigator.tsx')
    expect(nav).toContain('RemoteAssistScan: undefined')
    expect(nav).toContain('component={RemoteAssistScanScreen}')

    const remote = read('apps/mobile-rn/src/screens/RemoteScreen.tsx')
    expect(remote).toContain("navigation.navigate('RemoteAssistScan')")
    expect(remote).toContain('扫一扫协助码')
  })
})