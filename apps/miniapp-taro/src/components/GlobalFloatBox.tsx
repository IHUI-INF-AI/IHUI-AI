// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import './GlobalFloatBox.css'

import { t as tStatic } from '@/i18n'

import { View } from '@tarojs/components'

import LineIcon from '@/components/LineIcon'

import Taro from '@tarojs/taro'

import { useState } from 'react'

import {
  FLOAT_BOX_ACTION_ICON_SIZE_PX,
  FLOAT_BOX_ARROW_LEFT_COLLAPSED_PX,
  FLOAT_BOX_ARROW_LEFT_OPEN_PX,
  FLOAT_BOX_BOTTOM_OFFSET_PX,
  FLOAT_BOX_COLLAPSED_OFFSET_PX,
  FLOAT_BOX_CONTENT_PADDING_Y_PX,
  FLOAT_BOX_ICON_SIZE_PX,
  FLOAT_BOX_ITEM_MARGIN_Y_PX,
  FLOAT_BOX_MIN_HEIGHT_PX,
  FLOAT_BOX_RIGHT_OFFSET_PX,
  FLOAT_BOX_WIDTH_PX,
} from '@ihui/shared/ui/float-box-spec'

import { toUnit } from '@/utils/rpx'

import { onToast } from '@/host/on-toast'

import { useTt } from '@/i18n'
import { Tappable, Button } from '@ihui/ui-native'

/**
 * GlobalFloatBox 全局浮窗 — 对齐 RN GlobalFloatBox(原项目 FloatBox.vue)
 * - 固定定位右下角，白色圆角矩形
 * - 默认展开（isOpen=true），内容可见，box 在 right: 20rpx
 * - 收起时（isOpen=false），box 推到 right: -240rpx，箭头留在左侧可见
 * - 含 3 个**纯图标**按钮：赚米（分享/推广）、客服、反馈
 *   （2026-11-23 用户定档：按钮下方不再带功能说明文字，语义只由 ariaLabel 承担）
 */
export interface GlobalFloatBoxProps {
  /** 首次渲染是否展开（默认 false 初始收起，与 RN 端同默认） */
  defaultOpen?: boolean
  /** 赚米按钮回调（默认提示；与 RN GlobalFloatBox 同名） */
  onPromote?: () => void
  /** 客服按钮回调（默认提示；与 RN GlobalFloatBox 同名） */
  onConsult?: () => void
  /** 反馈按钮点击回调（默认跳转 /pkg-user/user/feedback） */
  onFeedback?: () => void
}

/// 与 RN 端同语义档(收起箭头墨迹)的唯一源在 @ihui/shared/ui/float-box-spec;本文件只做 rpx 换算 + 挂 Taro 原语。
/// 本端按钮组载体几何(盒宽 118rpx、minHeight 340rpx、收起位移、箭头命中块、按钮内衬等)在 RN 端
/// 没有对应元素,原样留在下方内联样式 —— 登记见该 spec 文末第 2)条。

/// 收起箭头仍取共享档 18px(36rpx),与 toast 状态图标同档
const ARROW_GLYPH_SIZE = toUnit(FLOAT_BOX_ICON_SIZE_PX)
/// 功能按钮已去掉文字标签(2026-11-23),图标单独承重:36px,与 RN 同取共享档。
const ICON_SIZE = toUnit(FLOAT_BOX_ACTION_ICON_SIZE_PX)
/// 底部偏移 + 安全区(独立成常量,避免样式解析器把模板里的 calc 误读成数字档)
const BOTTOM_STYLE = `calc(${toUnit(FLOAT_BOX_BOTTOM_OFFSET_PX)} + env(safe-area-inset-bottom))`

export default function GlobalFloatBox({
  defaultOpen = false,
  onPromote,
  onConsult,
  onFeedback,
}: GlobalFloatBoxProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen)
  const tt = useTt()

  const handlePromote = () => {
    if (onPromote) {
      onPromote()
    } else {
      onToast(tt('toastFallback.shareFeature', '分享功能'), { kind: 'info' })
    }
  }

  const handleConsult = () => {
    if (onConsult) {
      onConsult()
    } else {
      onToast(tt('toastFallback.serviceUnavailable', '客服功能暂未开放'), { kind: 'error' })
    }
  }

  const handleFeedback = () => {
    if (onFeedback) {
      onFeedback()
    } else {
      // 反馈页在 pkg-user 分包(user/feedback);/pages/feedback/index 从未存在过,点了必死
      Taro.navigateTo({ url: '/pkg-user/user/feedback' }).catch(() => {
        onToast(tt('toastFallback.feedbackUnavailable', '反馈功能暂未开放'), { kind: 'error' })
      })
    }
  }

  return (
    <>
      {/* 展开时显示透明遮罩，点击空白处收起 */}
      {!isOpen ? (
        <Tappable feedback={false}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1004,
            background: 'transparent',
          }}
          onClick={() => setIsOpen(true)}
        />
      ) : null}

      {/* GlobalFloatBox 主体 — 对齐原项目 float-box */}
      <View
        className="float-box"
        style={{
          position: 'fixed',
          right: toUnit(isOpen ? FLOAT_BOX_RIGHT_OFFSET_PX : FLOAT_BOX_COLLAPSED_OFFSET_PX),
          bottom: BOTTOM_STYLE,
          width: toUnit(FLOAT_BOX_WIDTH_PX),
          minHeight: toUnit(FLOAT_BOX_MIN_HEIGHT_PX),
          backgroundColor: 'var(--color-card)',
          boxShadow: '0 1px 3px var(--color-black-6)',
          transition: 'right 0.35s cubic-bezier(0.4, 1.3, 0.6, 1)',
          zIndex: 1005,
          display: 'flex',
          flexDirection: 'row',
          alignItems: 'center',
        }}
      >
        {/* 展开/收起箭头 — 对齐原项目 float-arrow */}
        <Button
          size="icon-xl"
          variant="ghost"
          ariaRole="button"
          ariaLabel={isOpen ? tt('a11y.collapse', '折叠') : tt('a11y.expand', '展开')}
          style={{
            position: 'absolute',
            left: toUnit(isOpen ? FLOAT_BOX_ARROW_LEFT_OPEN_PX : FLOAT_BOX_ARROW_LEFT_COLLAPSED_PX),
            top: '50%',
            transform: 'translateY(-50%)',
            zIndex: 10000,
            transition: 'left 0.3s',
          }}
          onClick={(e) => {
            e.stopPropagation()
            setIsOpen(!isOpen)
          }}
          hoverClass="opacity-60"
        >
          {isOpen ? (
            <LineIcon name="chevron-left" size={ARROW_GLYPH_SIZE} color="var(--color-foreground)" />
          ) : (
            <LineIcon
              name="chevron-right"
              size={ARROW_GLYPH_SIZE}
              color="var(--color-foreground)"
            />
          )}
        </Button>

        {/* 悬浮内容 — 对齐原项目 float-content */}
        {isOpen ? (
          <View
            style={{
              width: '100%',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: `${toUnit(FLOAT_BOX_CONTENT_PADDING_Y_PX)} 0`,
              boxSizing: 'border-box',
              justifyContent: 'center',
            }}
          >
            {/* 赚米按钮(分享/推广)— 纯图标,无文字标签 */}
            <Button
              size="icon-xl"
              variant="ghost"
              ariaRole="button"
              ariaLabel={tStatic('uiText.earnMoney')}
              style={{ margin: `${toUnit(FLOAT_BOX_ITEM_MARGIN_Y_PX)} 0` }}
              onClick={handlePromote}
              hoverClass="opacity-60"
            >
              <LineIcon name="wallet" size={ICON_SIZE} color="var(--color-destructive)" />
            </Button>

            {/* 客服按钮 — 纯图标,无文字标签 */}
            <Button
              size="icon-xl"
              variant="ghost"
              ariaRole="button"
              ariaLabel={tStatic('uiText.customerService')}
              style={{ margin: `${toUnit(FLOAT_BOX_ITEM_MARGIN_Y_PX)} 0` }}
              onClick={handleConsult}
              hoverClass="opacity-60"
            >
              <LineIcon name="phone" size={ICON_SIZE} color="var(--color-foreground)" />
            </Button>

            {/* 反馈按钮 — 纯图标,无文字标签 */}
            <Button
              size="icon-xl"
              variant="ghost"
              ariaRole="button"
              ariaLabel={tStatic('uiText.feedback')}
              style={{ margin: `${toUnit(FLOAT_BOX_ITEM_MARGIN_Y_PX)} 0` }}
              onClick={handleFeedback}
              hoverClass="opacity-60"
            >
              <LineIcon name="mail" size={ICON_SIZE} color="var(--color-muted-foreground)" />
            </Button>
          </View>
        ) : null}
      </View>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
