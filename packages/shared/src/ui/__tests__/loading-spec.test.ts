// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import {
  LOADING_INLINE_PADDING_X_PX,
  LOADING_INLINE_PADDING_Y_PX,
  LOADING_LABEL_FONT_PX,
  LOADING_LABEL_GAP_PX,
  loadingSpinnerBoxStyle,
} from '../loading-spec'

const repo = (p: string) => resolve(__dirname, '../../../../../' + p)

describe('loading-spec 加载态跨端唯一规格', () => {
  it('几何档收敛且占位盒 32', () => {
    expect(LOADING_INLINE_PADDING_Y_PX).toBe(24)
    expect(LOADING_INLINE_PADDING_X_PX).toBe(16)
    expect(LOADING_LABEL_GAP_PX).toBe(8)
    expect(LOADING_LABEL_FONT_PX).toBe(14)
    expect(loadingSpinnerBoxStyle((px: number) => px)).toMatchObject({
      width: 32,
      height: 32,
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
    })
  })

  it('RN 区块级 Loading 与小程序 PageLoading 都消费同一份规格', () => {
    const rn = readFileSync(repo('apps/mobile-rn/src/components/common/Loading.tsx'), 'utf8')
    const taro = readFileSync(repo('apps/miniapp-taro/src/components/PageLoading.tsx'), 'utf8')
    for (const key of [
      'LOADING_INLINE_PADDING_X_PX',
      'LOADING_INLINE_PADDING_Y_PX',
      'LOADING_LABEL_FONT_PX',
      'LOADING_LABEL_GAP_PX',
      'loadingSpinnerBoxStyle',
    ]) {
      expect(rn).toContain(key)
      expect(taro).toContain(key)
    }
    expect(taro).not.toContain('py-6xl')
    expect(taro).not.toContain('mb-md')
  })
})
