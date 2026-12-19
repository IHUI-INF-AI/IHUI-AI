// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * SelfMediaScreen 自媒体助手(mobile-rn 端 wrapper)
 *
 * 2026-09-15 迁移:UI 与展示逻辑下沉共享层 @ihui/rn-app SelfMediaScreen,
 * 本 wrapper 仅保留平台特定职责:
 * - 数据:listSelfMediaSkills / invokeSelfMediaSkill / listSelfMediaRecords
 * - 技能调用:prompt 校验 + Alert 提示;结果分享走 RN Share API
 * - tab/技能展开/prompt/调用结果全部受控注入共享层
 * - 导航 goBack;主题色 / i18n 注入
 */
import { useCallback, useEffect, useState } from 'react'
import { appAlert } from '../components/BottomPops'
import { useDeepLinkSubPath } from '../lib/deep-link-path'
import { useNavigation, useRoute } from '@react-navigation/native'
import type { RouteProp } from '@react-navigation/native'
import type { NativeStackNavigationProp } from '@react-navigation/native-stack'
import {
  fetchApi,
  invokeSelfMediaSkill,
  listSelfMediaRecords,
  listSelfMediaSkills,
  type SelfMediaInvokeResult,
  type SelfMediaRecord,
  type SelfMediaSkill,
} from '@ihui/api-client'
import {
  SelfMediaScreen as SelfMediaScreenView,
  type SelfMediaChannelItem,
} from '@ihui/rn-app'
import { useI18n } from '../i18n'
import { useTheme } from '../context/ThemeContext'
import { SelfMediaChannelPanel } from '../components/SelfMediaChannelPanel'
import type { RootStackParamList } from '../navigation/RootNavigator'

import { useShare } from '../share/share-service'
type NavigationProp = NativeStackNavigationProp<RootStackParamList>

/**
 * 自媒体助手(M3 补齐:web /self-media 技能调用与记录的移动端原生入口)。
 * 技能数据源:8802 透明代理 ai-service(GET /skills + POST invoke,LLM 生成);
 * 记录数据源:GET /records 直读数据库。koubo/wechat 频道在端内提供生成/校验/发布(预演)
 * 原生表单与历史回看。
 */
export function SelfMediaScreen() {
  const { t } = useI18n()
  const { resolvedTheme } = useTheme()
  const share = useShare()
  const navigation = useNavigation<NavigationProp>()
  // 2026-12-15：公司能力库的「公众号 / 口播」两卡要能一键落到对应页签。
  // 此前本屏固定从技能页起，深链进来只能再手点一次 —— 参数读不到就是错页。
  const route = useRoute<RouteProp<Record<'SelfMedia', { tab?: string }>, 'SelfMedia'>>()
  // 2026-12-16 真机实测补齐：`ihui://self-media/wechat` 在 linking 里命中的是**静态别名**，
  // getStateFromPath 不产生路由参数（logcat 里 params=null），只靠 route.params 会停在技能页 ——
  // 与开发控制台 relay/subscriptions 同一型错页。深链段优先，参数兜底。
  const deepLinkTab = useDeepLinkSubPath('self-media')
  const requestedTab = route.params?.tab ?? deepLinkTab
  const [tab, setTab] = useState<'skills' | 'records' | 'wechat' | 'koubo'>(
    requestedTab === 'records' || requestedTab === 'wechat' || requestedTab === 'koubo'
      ? requestedTab
      : 'skills',
  )
  useEffect(() => {
    // 屏已挂载后再发深链（App 在前台点通知/分享）走这里，否则只能读到首帧参数。
    const next = route.params?.tab ?? deepLinkTab
    if (next === 'records' || next === 'wechat' || next === 'koubo') setTab(next)
  }, [route.params?.tab, deepLinkTab])
  const [skills, setSkills] = useState<SelfMediaSkill[]>([])
  const [records, setRecords] = useState<SelfMediaRecord[]>([])
  const [loading, setLoading] = useState(false)
  const [wechatHistory, setWechatHistory] = useState<SelfMediaChannelItem[]>([])
  const [kouboHistory, setKouboHistory] = useState<SelfMediaChannelItem[]>([])
  const [channelLoading, setChannelLoading] = useState(false)
  const [activeSkillId, setActiveSkillId] = useState<string | null>(null)
  const [prompt, setPrompt] = useState('')
  const [invoking, setInvoking] = useState(false)
  const [result, setResult] = useState<SelfMediaInvokeResult | null>(null)

  const load = useCallback(
    async (which: 'skills' | 'records' | 'wechat' | 'koubo') => {
      // 2026-12-16：公众号 / 口播除历史回看外，生成、校验、发布(预演)表单均已原生接入，
// 端点与 Web 同源；历史单独一套加载态，不挤占技能列表骨架屏。
      if (which === 'wechat' || which === 'koubo') {
        setChannelLoading(true)
        try {
          const res = await fetchApi<{ items?: SelfMediaChannelItem[] }>(
            `/api/self-media/${which}/history?limit=20`,
          )
          if (!res.success) throw new Error(res.error)
          const items = res.data?.items ?? []
          if (which === 'wechat') setWechatHistory(items)
          else setKouboHistory(items)
        } catch {
          appAlert(t('selfMedia.loadFailed'))
        } finally {
          setChannelLoading(false)
        }
        return
      }
      setLoading(true)
      try {
        if (which === 'skills') {
          setSkills(await listSelfMediaSkills())
        } else {
          const res = await listSelfMediaRecords({ limit: 50 })
          if (!res.success || !res.data) throw new Error(res.error)
          setRecords(res.data.items)
        }
      } catch {
        appAlert(t('selfMedia.loadFailed'))
      } finally {
        setLoading(false)
      }
    },
    [t],
  )

  useEffect(() => {
    void load(tab)
  }, [tab, load])

  const onInvoke = async (skill: SelfMediaSkill) => {
    if (!prompt.trim()) {
      appAlert(t('selfMedia.promptRequired'))
      return
    }
    setInvoking(true)
    setResult(null)
    try {
      const res = await invokeSelfMediaSkill(skill.id, prompt.trim())
      setResult(res)
      if (!res.ok) appAlert(res.error || t('selfMedia.invokeFailed'))
    } catch {
      appAlert(t('selfMedia.invokeFailed'))
    } finally {
      setInvoking(false)
    }
  }

  const onShare = () => {
    if (result?.output) void share({ title: t('selfMedia.title'), text: result.output })
  }

  return (
    <SelfMediaScreenView
      t={t}
      tab={tab}
      skills={skills}
      records={records}
      loading={loading}
      activeSkillId={activeSkillId}
      prompt={prompt}
      invoking={invoking}
      result={result}
      onTabChange={setTab}
      onSelectSkill={(skillId) => {
        setActiveSkillId(skillId)
        setResult(null)
        setPrompt('')
      }}
      onPromptChange={setPrompt}
      onInvoke={(skill) => void onInvoke(skill)}
      onShare={onShare}
      onBack={() => navigation.goBack()}
      colorScheme={resolvedTheme}
      wechatHistory={wechatHistory}
      kouboHistory={kouboHistory}
      channelLoading={channelLoading}
      channelExtra={
        tab === 'wechat' || tab === 'koubo' ? (
          <SelfMediaChannelPanel tab={tab} onDone={() => void load(tab)} />
        ) : undefined
      }
    />
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
