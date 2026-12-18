// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 连接池默认值的护栏（2026-12-13 立；2026-12-18 扩容同步 10 → 20）。
 *
 * 事故背景（实测）：2026-12-13 本机 PostgreSQL `max_connections=200`，而默认单池上限是 40。
 * 同一台机器上并存多个 api 实例（生产 8805 + 各会话的 dev / 临时实例）时，
 * `40 × 实例数` 很快吃光 200 张票 → `remaining connection slots are reserved for
 * roles with the SUPERUSER attribute` → PG 崩溃进 recovery → 整条 API 链路 502。
 * 当时把默认压到 10。2026-12-18 扩容（李总「现在就扩容 别等以后 彻底根治」）：
 * `max_connections` 已升到 500，默认回到 20，生产实例再用 `DB_POOL_MAX` 显式上调到 30。
 *
 * 这里钉住四件事：
 * 1. 默认池上限是 20 —— 低于扩容前 40 的旧值，多实例并存仍有护栏；
 * 2. `DB_POOL_MAX` 仍可上调，显式参数优先级最高（生产单机大流量不被锁死）；
 * 3. 非法/非正的 env 不生效（`DB_POOL_MAX=0` 不能造出无限池）；
 * 4. `idle_timeout` 必须是 30 **秒**（历史代码写成 30_000 被按秒解释 ≈ 8.3 小时，
 *    等于没开，空连接永不回收）。
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { buildPoolOptions, resolvePoolMax, resolvePositiveIntEnv } from '../src/pool-options.js'

const savedPoolMax = process.env.DB_POOL_MAX

beforeEach(() => {
  delete process.env.DB_POOL_MAX
})

afterEach(() => {
  if (savedPoolMax === undefined) delete process.env.DB_POOL_MAX
  else process.env.DB_POOL_MAX = savedPoolMax
})

describe('resolvePoolMax / buildPoolOptions', () => {
  it('默认单池上限是 20（2026-12-18 扩容：max_connections 200→500）', () => {
    expect(resolvePoolMax()).toBe(20)
    expect(buildPoolOptions().max).toBe(20)
  })

  it('DB_POOL_MAX 可上调（生产单机需要更大池时不必改代码）', () => {
    process.env.DB_POOL_MAX = '24'
    expect(resolvePoolMax()).toBe(24)
    expect(buildPoolOptions().max).toBe(24)
  })

  it('显式参数优先于环境变量', () => {
    process.env.DB_POOL_MAX = '24'
    expect(buildPoolOptions({ max: 3 }).max).toBe(3)
  })

  it('非法/非正的环境变量回落默认值（不会造出 0 或无限池）', () => {
    for (const bad of ['0', '-5', 'abc', '', '3.7.1']) {
      process.env.DB_POOL_MAX = bad
      expect(resolvePoolMax()).toBe(20)
    }
  })

  it('resolvePositiveIntEnv：各池专用上限共用的唯一 env 解析出口', () => {
    expect(resolvePositiveIntEnv('IHUI_TEST_POOL_MAX_UNSET', 32)).toBe(32)
    process.env.IHUI_TEST_POOL_MAX = '48'
    expect(resolvePositiveIntEnv('IHUI_TEST_POOL_MAX', 32)).toBe(48)
    for (const bad of ['0', '-1', 'abc', '']) {
      process.env.IHUI_TEST_POOL_MAX = bad
      expect(resolvePositiveIntEnv('IHUI_TEST_POOL_MAX', 32)).toBe(32)
    }
    delete process.env.IHUI_TEST_POOL_MAX
  })

  it('idle_timeout 是 30 秒（毫秒误写会让空连接永不回收）', () => {
    expect(buildPoolOptions().idle_timeout).toBe(30)
    expect(buildPoolOptions({ idleTimeoutMillis: 15_000 }).idle_timeout).toBe(15)
  })

  it('prepare=false 保持（连接池复用要关预处理语句缓存）', () => {
    expect(buildPoolOptions().prepare).toBe(false)
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
