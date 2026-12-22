// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌‌​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌​‌​‌‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌‌​​​‍‍​‌‌‌​‌​​‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌‌​‌‍‍​​‌‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 媒体代理计费补全回归锁（2026-12-22 第三轮）。
 *
 * 锁三件事：
 * ① 本轮迁移覆盖的低价按次行已抬到成本×3，且都写入成本；
 * ② 代理端点会用到的新模型都有活跃定价行，cost_unit_price 非空；
 * ③ 可灵视频/图像同名模型按 billing_mode 分别建行。
 */
import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const MIGRATION = resolve(
  __dirname,
  '../../../packages/database/drizzle/20261222220000_media_proxy_billing_pricing.sql',
)
const sql = readFileSync(MIGRATION, 'utf8')

describe('媒体代理计费迁移（2026-12-22）', () => {
  it('低价按次行已抬到成本×3 并补齐成本', () => {
    expect(sql).toMatch(/SET per_unit_price = 60, cost_unit_price = 20[\s\S]*?model_id = 'image-edit'/)
    expect(sql).toMatch(/SET per_unit_price = 66, cost_unit_price = 22[\s\S]*?'jimeng4', 'jimeng_t2i_v40'/)
    expect(sql).toMatch(/SET per_unit_price = 540, cost_unit_price = 180[\s\S]*?model_id = 'hunyuan3d'/)
    expect(sql).toMatch(/SET per_unit_price = 960, cost_unit_price = 320[\s\S]*?model_id = 'video-compose'/)
    expect(sql).toMatch(/SET per_unit_price = 60, cost_unit_price = 20[\s\S]*?model_id = 'cosyvoice-v2'/)
    expect(sql).toMatch(/SET per_unit_price = 60, cost_unit_price = 20[\s\S]*?model_id = 'whisper-1'/)
    expect(sql).toMatch(/SET per_unit_price = 150, cost_unit_price = 50[\s\S]*?model_id = 'gpt-4o-mini-tts'/)
  })

  it('代理图片/视频新增定价行带成本，视频按秒', () => {
    for (const id of [
      'wanx-v1',
      'wan2.6-t2i',
      'wan2.6-image',
      'qwen-image-edit',
      'wanx-x-paintlava',
      'doubao-pro',
      'doubao-lite',
      'doubao-seedream-3-0-t2i-250415',
      'imagen-3.0-generate-002',
      'imagen-4.0-generate-001',
      'wan2.5-t2v-plus',
      'wan2.5-t2v-preview',
      'wan2.5-i2v-preview',
      'wan2.6-t2v',
      'wanx2.1-t2v-turbo',
      'wanx2.1-t2v-plus',
      'veo-3.1-generate-preview',
      'veo-3.1-fast-generate-preview',
      'doubao-seedance-2-0',
    ]) {
      expect(sql).toContain(`'${id}'`)
    }
    expect(sql).toContain(`'wan2.5-t2v-plus',                 'per_video', 90.000000::numeric,  30.000000::numeric, 'second'::text`)
    expect(sql).toContain(`'veo-3.1-generate-preview',        'per_video', 864.000000::numeric, 288.000000::numeric, 'second'::text`)
  })

  it('可灵同名模型的视频/图像两行都在，且按 billing_mode 判重', () => {
    expect(sql).toMatch(/'kling-v3',\s*'per_video',\s*180\.000000::numeric,\s*60\.000000::numeric,\s*'second'::text/)
    expect(sql).toMatch(/'kling-v3',\s*'per_image',\s*60\.000000::numeric,\s*20\.000000::numeric,\s*NULL::text/)
    expect(sql).toContain('AND p.billing_mode = v.mode')
  })

  it('Agnes 视频成本按最高档保底，活动期不会倒挂', () => {
    expect(sql).toMatch(/SET cost_unit_price = 39\.6[\s\S]*?model_id = 'agnes-video-2\.5'/)
    expect(sql).toMatch(/SET cost_unit_price = 18[\s\S]*?model_id = 'agnes-video-2\.5-flash'/)
  })
})