// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const repo = path.resolve(__dirname, '../../../..')
const read = (rel: string) => fs.readFileSync(path.join(repo, rel), 'utf8')

describe('桌面端内置优化被控端接线锁', () => {
  it('自动待命优先走内置 Python 被控端并保留 Rust 兜底', () => {
    const standby = read('apps/web/src/components/remote/auto-host-standby.tsx')
    expect(standby).toContain('getRemoteHostEngineStatus')
    expect(standby).toContain('ensureRemoteHostEngine')
    expect(standby).toContain('forceRefresh: true')
    expect(standby).toContain('dropLegacyRustTransport')
    expect(standby).toContain('rustStandbyRound')
    expect(standby.indexOf('await engineRound()')).toBeLessThan(
      standby.indexOf('await rustStandbyRound()'),
    )
  })

  it('手动被控开关与状态轮询统一走内置引擎，失败再回退 Rust', () => {
    const hook = read('apps/web/app/(main)/remote/use-remote-host-devices.ts')
    expect(hook).toContain('ensureRemoteHostEngine')
    expect(hook).toContain('stopRemoteHostEngine')
    expect(hook).toContain('getRemoteHostEngineStatus')
    expect(hook.indexOf('ensureRemoteHostEngine')).toBeLessThan(
      hook.indexOf("fetchApi<{ wsToken: string; expiresIn: number }>('/ws/ticket'"),
    )
  })

  it('内置引擎主机票只走标准输入、不落盘，运行参数固定为 60 帧/8Mbps/三路', () => {
    const rust = read('apps/desktop/src-tauri/src/remote/engine.rs')
    expect(rust).toContain('--host-token-stdin')
    expect(rust).toContain('.stdin(Stdio::piped())')
    expect(rust).toContain('CREATE_NO_WINDOW')
    expect(rust).toContain('IHUI_REMOTE_HEARTBEAT_MAP')
    expect(rust).toContain('IHUI_REMOTE_PAIR_FILE')
    expect(rust).toContain('"60".to_string()')
    expect(rust).toContain('"8".to_string()')
    expect(rust).toContain('"3".to_string()')
    const lib = read('apps/desktop/src-tauri/src/lib.rs')
    expect(lib).toContain('remote::remote_host_engine_status')
    expect(lib).toContain('remote::remote_host_engine_ensure')
    expect(lib).toContain('remote::remote_host_engine_stop')
  })

  it('安装包构建链包含内置运行时且映射到 resource_dir/remote-host', () => {
    const conf = JSON.parse(read('apps/desktop/src-tauri/tauri.conf.json'))
    expect(conf.build.beforeBuildCommand).toContain('desktop-remote-host-bundle.mjs')
    expect(conf.bundle.resources['bundle-remote-host']).toBe('remote-host')
    const ignore = read('apps/desktop/src-tauri/.gitignore')
    expect(ignore).toContain('bundle-remote-host/')
  })

  it('远端页调用内置引擎与 Rust 兜底命令必须在 ACL 两处登记', () => {
    const build = read('apps/desktop/src-tauri/build.rs')
    const caps = JSON.parse(read('apps/desktop/src-tauri/capabilities/default.json'))
    const allowed = new Set(
      caps.permissions
        .filter((p: unknown): p is string => typeof p === 'string' && p.startsWith('allow-'))
        .map((p: string) => p.slice('allow-'.length).replaceAll('-', '_')),
    )
    for (const cmd of [
      'remote_host_engine_status',
      'remote_host_engine_ensure',
      'remote_host_engine_stop',
      'remote_transport_connect',
      'remote_transport_disconnect',
      'remote_transport_status',
    ]) {
      expect(build).toContain(`"${cmd}"`)
      expect(allowed.has(cmd)).toBe(true)
    }
  })

  it('应用内自动更新 v2 包必须携带内置被控端运行时并校验文件存在', () => {
    const wf = read('.github/workflows/release-desktop.yml')
    expect(wf).toContain('cp -R "$SRC/bundle-remote-host" "$RUNTIME/remote-host"')
    expect(wf).toContain('remote-host/python.exe')
    expect(wf).toContain('remote-host/host.py')
  })

  it('自动更新载荷打包与客户端解包上限能容纳内置被控端', () => {
    const payload = read('scripts/desktop-payload-v2.mjs')
    expect(payload).toContain('ZipFile]::CreateFromDirectory')
    expect(payload).toContain('timeout: 600000')
    const upd = read('apps/desktop/src-tauri/src/update_v2.rs')
    expect(upd).toContain('MAX_TOTAL_UNCOMPRESSED: u64 = 1536 * 1024 * 1024')
    expect(upd).toContain('MAX_ZIP_BYTES: u64 = 512 * 1024 * 1024')
    expect(upd).toContain('MAX_ENTRIES: usize = 50_000')
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
