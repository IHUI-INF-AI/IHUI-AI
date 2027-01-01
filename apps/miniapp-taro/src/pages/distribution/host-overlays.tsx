// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
// 宿主能力节点(仅小程序消费,不上收共享屏):
// - 实名验证弹层:FocusInput(微信身份证键盘) + api.realNameAuth 提交;RN 走独立 RealNameAuth 页,web 无此路由;
// - 微信分享按钮:<Button openType="share"> 无 Taro 程序化替代,共享屏只接收 shareAction 节点。
import { Image, Text, View } from '@tarojs/components'
import { taroGeometry } from '@ihui/design-tokens'
import { FocusInput, OpenTypeButton } from '@/components/FocusField'
import LineIcon from '@/components/LineIcon'
import { Tappable, Button as SharedButton } from '@ihui/ui-native'
import { rpx } from '@/utils/rpx'

interface VerifySheetProps {
  title: string
  avatar: string
  initial: string
  idPlaceholder: string
  namePlaceholder: string
  idValue: string
  nameValue: string
  copyright: string
  confirmLabel: string
  /** 关闭按钮的无障碍标签(可选,缺省用「关闭」) */
  closeLabel?: string
  onInputId: (value: string) => void
  onInputName: (value: string) => void
  onConfirm: () => void
  /** 关闭弹层(点遮罩 / 点 X);缺省则不渲染关闭途径 */
  onClose?: () => void
}

/** 实名验证折叠弹层(原 pages/distribution/index.tsx 的仅小程序弹层,原样下沉宿主模块) */
export function renderVerifySheet(props: VerifySheetProps) {
  return (
    <Tappable feedback={false} className="dist-mask" catchMove onClick={props.onClose}>
      <Tappable feedback={false} className="dist-verify" onClick={(e) => e.stopPropagation()}>
        <View className="dist-verify-header">
          <Text className="dist-verify-title">{props.title}</Text>
          {props.onClose ? (
            <SharedButton
              size="icon-xs"
              variant="ghost"
              className="absolute top-0 right-0"
              aria-role="button"
              aria-label={props.closeLabel ?? '关闭'}
              onClick={props.onClose}
              hoverClass="opacity-60"
            >
              <LineIcon
                name="x"
                size={taroGeometry.glyphMd}
                color="var(--color-muted-foreground)"
              />
            </SharedButton>
          ) : null}
        </View>
        <View className="dist-verify-avatar">
          {props.avatar ? (
            <Image className="dist-verify-avatar-img" src={props.avatar} mode="aspectFill" />
          ) : (
            <View className="dist-verify-avatar-img dist-person-placeholder">
              <Text>{props.initial}</Text>
            </View>
          )}
        </View>
        <FocusInput
          className="dist-verify-input"
          placeholder={props.idPlaceholder}
          value={props.idValue}
          onInput={(e) => props.onInputId(e.detail.value)}
        />
        <FocusInput
          className="dist-verify-input"
          placeholder={props.namePlaceholder}
          value={props.nameValue}
          onInput={(e) => props.onInputName(e.detail.value)}
        />
        <Text className="dist-verify-copyright">{props.copyright}</Text>
        <SharedButton
          size="lg"
          variant="default"
          className="dist-verify-btn"
          onClick={props.onConfirm}
          hoverClass="opacity-60"
        >
          <Text>{props.confirmLabel}</Text>
        </SharedButton>
      </Tappable>
    </Tappable>
  )
}

/** 微信原生分享按钮(open-type=share),注入共享屏 qrSheet.shareAction */
export function renderWxShareButton(label: string) {
  return (
    <OpenTypeButton size="lg" variant="default" className="flex-1" openType="share">
      {label}
    </OpenTypeButton>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
