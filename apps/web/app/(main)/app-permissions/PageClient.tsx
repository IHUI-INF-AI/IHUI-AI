// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { useTranslations } from 'next-intl'

import { Card, CardContent, StatusPill } from '@ihui/ui-react'
import { PageShell } from '@/components/common'

const PERMISSIONS = [
  {
    name: '相册(照片/视频)',
    desc: '用于从相册选择图片或视频进行上传、发布内容、更换头像、AI 创作素材等。您可随时在系统设置中关闭该权限。',
    required: true,
  },
  {
    name: '相机',
    desc: '用于拍摄照片、录制视频、扫描二维码、AI 图像识别与上传头像等场景。您可随时在系统设置中关闭该权限，关闭后相关功能将无法使用。',
    required: false,
  },
  {
    name: '麦克风',
    desc: '用于语音输入、AI 语音对话、录音、直播连麦等场景。您可随时在系统设置中关闭该权限，关闭后语音相关功能将无法使用。',
    required: true,
  },
  {
    name: '位置信息',
    desc: '用于提供基于地理位置的附近内容推荐、活动定位、打卡等功能。您可选择仅在使用期间允许或始终拒绝，关闭后不影响其他功能。',
    required: false,
  },
  {
    name: '通知(推送)',
    desc: '用于接收订单状态、系统消息、课程更新、互动提醒等推送通知。您可在系统设置中按类别开启或关闭，关闭后将无法及时收到相关提醒。',
    required: false,
  },
  {
    name: '存储(文件读取)',
    desc: '用于读取或保存文件、缓存图片与视频、离线课程资料等。您可随时在系统设置中关闭该权限，关闭后部分离线功能将受限。',
    required: true,
  },
  {
    name: '通讯录',
    desc: '用于查找通讯录中的好友、邀请好友、便捷登录等场景(仅在您主动操作时触发)。您可随时在系统设置中关闭该权限。',
    required: false,
  },
  {
    name: '生物识别(Face ID/指纹)',
    desc: '用于快捷登录、支付验证等安全场景。仅在您主动开启后使用，可在 APP 安全设置中随时关闭。',
    required: false,
  },
] as const

/** 应用权限说明页（Web 原生版，2026-12-20 收口）。 */
export default function AppPermissionPageClient() {
  const t = useTranslations('appPermission')

  return (
    <PageShell backFallbackHref="/settings" className="mx-auto w-full max-w-2xl space-y-5">
      <header className="space-y-1" data-testid="app-permission-hero">
        <p className="text-label font-medium uppercase tracking-wide text-muted-foreground">
          IHUI AI
        </p>
        <h1 className="text-display font-semibold tracking-tight">{t('title')}</h1>
        <p className="text-body text-muted-foreground">{t('subtitle')}</p>
      </header>

      <div className="space-y-3">
        {PERMISSIONS.map((item) => (
          <Card key={item.name}>
            <CardContent className="space-y-2 p-4 min-[640px]:p-4">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-title font-semibold">{item.name}</h2>
                <StatusPill
                  className={
                    item.required
                      ? 'rounded-md bg-destructive/10 px-2 py-0.5 text-label text-destructive'
                      : 'rounded-md bg-muted px-2 py-0.5 text-label text-muted-foreground'
                  }
                >
                  {item.required ? '必须' : '可选'}
                </StatusPill>
              </div>
              <p className="text-body leading-relaxed text-muted-foreground">{item.desc}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <p className="text-label leading-relaxed text-muted-foreground">
        您可随时在浏览器或系统设置中管理相关权限
      </p>
    </PageShell>
  )
}
