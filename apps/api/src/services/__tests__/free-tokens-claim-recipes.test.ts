// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 代领配方单测（2026-12-01 立）。
 *
 * 配方是「AI 替用户点按钮」这件事的全部授权边界：只有这里登记过的厂商才会
 * 出现「让 AI 帮我领」，只有写死的域名与选择器才会被执行。这里钉住的每一条，
 * 对应线上一条不该被绕过的红线。
 */
import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import { describe, it, expect } from 'vitest'

import { CLAIM_RECIPES, matchRecipe, recipeByKey, validateRecipe } from '../free-tokens/claim-recipes'
import { OFFICIAL_VENDOR_HOSTS, isOfficialHost } from '../free-tokens/rules'

describe('配方匹配', () => {
  it('三家在架厂商都能匹配到自己的配方', () => {
    expect(matchRecipe('硅基流动', '限时免费｜硅基流动上线 Xing4.1-Preview')?.key).toBe('siliconflow-console')
    expect(matchRecipe('MiniMax', '视频生成免费额度（前5张图片输入免费）')?.key).toBe('minimax-console')
    expect(matchRecipe('腾讯混元', '首次开通腾讯混元大模型服务后发放的免费调用额度')?.key).toBe('tencent-tokenhub')
  })

  it('厂商名大小写不敏感', () => {
    expect(matchRecipe('SiliconFlow')?.key).toBe('siliconflow-console')
    expect(matchRecipe('MINIMAX AGENT')?.key).toBe('minimax-console')
  })

  it('没登记过的厂商一律返回 null：不猜、不硬凑', () => {
    expect(matchRecipe('某不知名厂商', '注册送 100 万 token')).toBeNull()
    expect(matchRecipe('', '')).toBeNull()
  })

  it('recipeByKey 查不到就返回 null', () => {
    expect(recipeByKey('siliconflow-console')?.key).toBe('siliconflow-console')
    expect(recipeByKey('not-exist')).toBeNull()
  })
})

describe('配方的三条硬约束', () => {
  it('每条的入口地址都落在官方域名白名单里', () => {
    for (const r of CLAIM_RECIPES) {
      expect(isOfficialHost(r.entryUrl), `${r.key} 的入口 ${r.entryUrl} 不在白名单`).toBe(true)
    }
  })

  it('每条配方自检零问题（步骤、成功判据、登录墙都得写全）', () => {
    for (const r of CLAIM_RECIPES) {
      expect(validateRecipe(r), `${r.key} 配方自检不通过`).toEqual([])
    }
  })

  it('navigate 步骤也只能去官方域名，click 必须给候选，fill 必须给值', () => {
    for (const r of CLAIM_RECIPES) {
      for (const s of r.steps) {
        expect(s.label.length, `${r.key} 有步骤没写 label`).toBeGreaterThan(0)
        if (s.action === 'navigate') {
          expect(isOfficialHost(s.url ?? ''), `${r.key} 的 navigate 去了非官方地址 ${s.url}`).toBe(true)
        }
        if (s.action === 'click') expect((s.candidates ?? []).length).toBeGreaterThan(0)
        if (s.action === 'fill') expect((s.value ?? '').length).toBeGreaterThan(0)
      }
    }
  })

  it('没有任何配方带「绕过验证」的步骤，且都声明了人工墙', () => {
    const banned = ['绕过', '跳过验证', '自动填写验证码', '破解']
    for (const r of CLAIM_RECIPES) {
      const text = JSON.stringify(r)
      for (const b of banned) expect(text.includes(b), `${r.key} 出现禁用词 ${b}`).toBe(false)
      expect(r.humanWalls.length, `${r.key} 没声明人工墙，等于默许 AI 一路点过去`).toBeGreaterThan(0)
    }
  })
})

describe('执行器与规则库的官方域名表必须同源', () => {
  // 2026-12-01 起白名单搬到了 jobs/free-token-claim-page.mjs（页面动作层拆出去好自测），
  // 执行器本身不再自带副本。这里同时守住两件事：page 模块与 rules.ts 逐项一致，
  // 且执行器里不能再悄悄长出第二份（两份各存一份才最容易漂移）。
  it('jobs/free-token-claim-page.mjs 的 OFFICIAL_HOSTS 与 rules.ts 逐项一致', () => {
    const p = fileURLToPath(new URL('../../jobs/free-token-claim-page.mjs', import.meta.url))
    const src = readFileSync(p, 'utf8')
    const block = src.match(/const OFFICIAL_HOSTS = \[(.*?)\]/s)
    expect(block, '页面动作层里找不到 OFFICIAL_HOSTS 数组').toBeTruthy()
    const body = block?.[1] ?? ''
    const hosts = [...body.matchAll(/'([^']+)'/g)].map((m) => m[1])
    expect(hosts.length, '解析出来的域名数量为 0，正则可能被改坏了').toBeGreaterThan(0)
    // 执行器是独立进程、不加载 TS，镜像一份是无奈之举，靠这条测试保证它不会和主规则漂移。
    expect([...hosts].sort()).toEqual([...OFFICIAL_VENDOR_HOSTS].sort())
  })

  it('执行器里不允许再出现第二份 OFFICIAL_HOSTS 副本', () => {
    const p = fileURLToPath(new URL('../../jobs/free-token-claim-executor.mjs', import.meta.url))
    const src = readFileSync(p, 'utf8')
    expect(src).not.toMatch(/const OFFICIAL_HOSTS = \[/)
    // 页面动作必须从拆出去的那层进，不允许在执行器里各写一套
    expect(src).toMatch(/from '\.\/free-token-claim-page\.mjs'/)
    expect(src).toMatch(/urlProbeHit/)
  })
})

describe('巡查里的配方体检必须指向真实脚本', () => {
  // 2026-12-01 的坑：watch.ts 与 probe.mjs 同在 apps/api/src/jobs，
  // 却照抄了 claim-runner 的 '../../jobs/' 前缀，spawn 直接 MODULE_NOT_FOUND，
  // 而且当时 stdio 被 ignore 掉，失败只剩一句 exitCode=1。这条同时守住
  // 「路径能解析到真实文件」与「失败时要留 stderr」两件事。
  const watchPath = fileURLToPath(new URL('../../jobs/free-tokens-watch.ts', import.meta.url))

  it('PROBE_PATH 的相对路径解析出的文件真实存在', () => {
    const src = readFileSync(watchPath, 'utf8')
    const m = src.match(/new URL\('([^']*free-token-claim-probe\.mjs)', import\.meta\.url\)/)
    expect(m, 'watch.ts 里找不到探测脚本的路径声明').toBeTruthy()
    const resolved = resolve(dirname(watchPath), m?.[1] ?? '')
    expect(existsSync(resolved), `探测脚本路径解析到了不存在的文件：${resolved}`).toBe(true)
  })

  it('探测失败时必须采集 stderr，不能静默返回 null', () => {
    const src = readFileSync(watchPath, 'utf8')
    expect(src).toMatch(/stderrTail/)
    expect(src).not.toMatch(/stdio: 'ignore',/)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
