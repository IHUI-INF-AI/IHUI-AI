// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { useTt } from '@/i18n'
import { View, Text } from '@tarojs/components'
import LineIcon from '@/components/LineIcon'
import { Button } from '@ihui/ui-native'

interface AgentTipDialogProps {
  visible: boolean
  onClose: () => void
}

/** 智能体提示说明弹窗(对齐原 ai_index.vue 智能体使用说明弹窗,首次进入或点击 "?" 触发) */
export default function AgentTipDialog({ visible, onClose }: AgentTipDialogProps) {
  const tt = useTt()

  if (!visible) return null

  const tips: Array<{
    icon: 'brain' | 'message-square' | 'image' | 'pencil' | 'clock'
    title: string
    desc: string
  }> = [
    {
      icon: 'brain',
      title: tt('ai.chat.agentTipSkill', '选择技能'),
      desc: tt('ai.chat.agentTipSkillDesc', '点击左上角技能按钮,选择对应智能体'),
    },
    {
      icon: 'message-square',
      title: tt('ai.chat.agentTipTalk', '选择对话'),
      desc: tt('ai.chat.agentTipTalkDesc', '切换到对话模式,与 AI 直接交流'),
    },
    {
      icon: 'image',
      title: tt('ai.chat.agentTipImage', '选择绘图'),
      desc: tt('ai.chat.agentTipImageDesc', '切换到绘图模式,生成图片'),
    },
    {
      icon: 'pencil',
      title: tt('ai.chat.agentTipInput', '输入问题'),
      desc: tt('ai.chat.agentTipInputDesc', '在底部输入框输入你的问题,按发送'),
    },
    {
      icon: 'clock',
      title: tt('ai.chat.agentTipHistory', '历史记录'),
      desc: tt('ai.chat.agentTipHistoryDesc', '可查看历史对话'),
    },
  ]

  return (
    <View
      className="fixed top-none left-none right-none bottom-none bg-[var(--color-black-40)] flex items-center justify-center z-[100]"
      onClick={onClose}
      hoverClass="opacity-60"
    >
      <View
        className="w-[600rpx] bg-card ui-card rounded-lg py-[40rpx] px-[32rpx] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
        hoverClass="opacity-60"
      >
        <Text className="block text-strong font-semibold text-foreground text-center mb-[32rpx]">
          {tt('ai.chat.agentTipTitle', '智能体使用说明')}
        </Text>
        <View className="flex flex-col gap-[24rpx] mb-[40rpx]">
          {tips.map((tip, i) => (
            <View key={i} className="flex items-start">
              <LineIcon
                name={tip.icon}
                size={32}
                color="var(--color-muted-foreground)"
                className="mr-[16rpx] mt-[4rpx]"
              />
              <View className="flex-1">
                <Text className="block text-body font-medium text-foreground leading-[1.5]">
                  {tip.title}
                </Text>
                <Text className="block text-label text-muted-foreground leading-[1.5] mt-[4rpx]">
                  {tip.desc}
                </Text>
              </View>
            </View>
          ))}
        </View>
        <Button
          size="lg"
          variant="ghost"
          className="bg-cta text-cta-foreground rounded-md flex items-center justify-center"
          style={{ padding: 0 }}
          onClick={onClose}
          hoverClass="opacity-60"
        >
          <Text className="text-body text-[var(--color-primary-foreground)]">
            {tt('ai.chat.agentTipConfirm', '我知道了')}
          </Text>
        </Button>
      </View>
    </View>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
