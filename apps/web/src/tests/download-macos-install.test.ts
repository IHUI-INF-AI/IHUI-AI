// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// @vitest-environment node
//
// macOS 官网一行命令安装脚本回归锁（2026-12-29）。
// 钉住：脚本可从官网桌面 feed 读取双芯片地址、校验 SHA256、安装到「应用程序」、
// 清除浏览器隔离标记并启动；五种语言都带齐引导文案键。
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const here = dirname(fileURLToPath(import.meta.url))
const script = readFileSync(resolve(here, '../../public/install-macos.sh'), 'utf8')

describe('macOS 一键安装脚本', () => {
  it('从官网 desktop-feed.json 读取 Intel 与 Apple 芯片地址并带重试', () => {
    expect(script.startsWith('#!/bin/bash\n')).toBe(true)
    expect(script.includes('https://www.aizhs.top/desktop-feed.json')).toBe(true)
    expect(script.includes('darwin-aarch64')).toBe(true)
    expect(script.includes('darwin-x86_64')).toBe(true)
    expect(script.includes('--retry 3')).toBe(true)
  })

  it('下载后校验大小与 SHA256，不一致立即失败', () => {
    expect(script.includes('shasum -a 256')).toBe(true)
    expect(script.includes('ACTUAL_SHA" != "$EXPECTED_SHA')).toBe(true)
    expect(script.includes('ACTUAL_SIZE" = "$EXPECTED_SIZE')).toBe(true)
  })

  it('安装到「应用程序」、清除隔离标记并打开应用', () => {
    expect(script.includes('/Applications')).toBe(true)
    expect(script.includes('ditto')).toBe(true)
    expect(script.includes('xattr -dr com.apple.quarantine')).toBe(true)
    expect(script.includes('/usr/bin/open')).toBe(true)
  })

  it('没有 CRLF，macOS 默认 bash 3.2 不会遇到 Windows 换行', () => {
    expect(script.includes('\r')).toBe(false)
  })

  it('五种语言的下载页都带齐 macOS 命令安装文案键', () => {
    const keys = [
      'downloadMacGuideTitle',
      'downloadMacCommandTitle',
      'downloadMacCommandLead',
      'downloadMacCommandHint',
      'downloadMacCommandBenefit',
      'downloadMacManualTitle',
      'downloadMacManualIntro',
      'downloadMacNotice',
    ]
    for (const lang of ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']) {
      const json = JSON.parse(
        readFileSync(
          resolve(here, `../../../../packages/i18n/messages/shared/${lang}.json`),
          'utf8',
        ),
      ) as { nav: Record<string, string> }
      for (const key of keys) {
        expect(typeof json.nav[key] === 'string' && json.nav[key].length > 0, `${lang}.${key}`).toBe(
          true,
        )
      }
    }
  })
})