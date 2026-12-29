// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

import { Picker } from '@tarojs/components'
import type { ComponentProps } from 'react'

type FormPickerProps = ComponentProps<typeof Picker>

/**
 * 小程序原生选择器统一出口(selector / date / time 等必须走微信原生 Picker)。
 * 这是宿主能力壳而非视觉第二实现:外观由调用方 className/style 与子节点决定,
 * 页面不得再直接 import Taro Picker。
 */
export function FormPicker(props: FormPickerProps) {
  return <Picker {...props} />
}

export default FormPicker
