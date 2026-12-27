// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

// 签到页工具栏:标题/调度状态 + 刷新、全部签到、选中签到、添加账号、积分刷新、
// 四平台捕获入口与本机维护。动作仍由页面持有,这里只收拢展示与入口。

import { useTranslations } from 'next-intl'
import {
  CalendarCheck,
  CheckCheck,
  ChevronDown,
  Globe,
  Plus,
  RefreshCw,
  Wrench,
} from 'lucide-react'
import { Loading, Button } from '@ihui/ui-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { CheckinAccount } from '@ihui/api-client'

interface CheckinToolbarProps {
  scheduler: { enabled: boolean; started: boolean } | null
  allChecking: boolean
  allProgress: { done: number; total: number } | null
  checkingId: number | null
  selectedIds: Set<number>
  creditsRefreshing: Set<number>
  accounts: CheckinAccount[]
  desktop: boolean
  embedBrowser: boolean
  wbWebLoginState: 'idle' | 'waiting' | 'importing' | 'done' | 'closed'
  importing: boolean
  onRefresh: () => void
  onCheckinAll: (scope?: Set<number>) => void
  onAdd: () => void
  onRefreshCredits: () => void
  onCancelWbWebLogin: () => void
  onOpenWbWebLoginEntry: () => void
  onOpenTraeCapture: () => void
  onOpenQoderCapture: () => void
  onRunMinimaxCapture: () => void
  onOpenMaintenance: () => void
}

export function CheckinToolbar({
  scheduler,
  allChecking,
  allProgress,
  checkingId,
  selectedIds,
  creditsRefreshing,
  accounts,
  desktop,
  embedBrowser,
  wbWebLoginState,
  importing,
  onRefresh,
  onCheckinAll,
  onAdd,
  onRefreshCredits,
  onCancelWbWebLogin,
  onOpenWbWebLoginEntry,
  onOpenTraeCapture,
  onOpenQoderCapture,
  onRunMinimaxCapture,
  onOpenMaintenance,
}: CheckinToolbarProps) {
  const t = useTranslations('checkinAssistant')
  return (
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <CalendarCheck className="h-5 w-5 text-primary" />
            <h1 className="text-display font-bold">{t('title')}</h1>
          </div>
          {scheduler && (
            <div className="mt-1 flex items-center gap-1.5 text-size-caption font-normal text-muted-foreground">
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  scheduler.enabled && scheduler.started ? 'bg-green-500/70' : 'bg-amber-500/70'
                }`}
              />
              {scheduler.enabled && scheduler.started
                ? t('schedulerEnabled')
                : t('schedulerDisabled')}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onRefresh}
            aria-label={t('refresh')}
          >
            <RefreshCw className="h-4 w-4" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={allChecking || checkingId !== null}
            onClick={() => onCheckinAll()}
          >
            {allChecking ? (
              <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
            ) : (
              <CheckCheck className="mr-1 h-4 w-4" />
            )}
            {allChecking
              ? t('checkinAllProgress', {
                  done: allProgress?.done ?? 0,
                  total: allProgress?.total ?? 0,
                })
              : t('checkinAll')}
          </Button>
          {selectedIds.size > 0 && (
            <Button
              variant="outline"
              size="sm"
              disabled={allChecking || checkingId !== null}
              onClick={() => onCheckinAll(selectedIds)}
            >
              {allChecking ? (
                <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
              ) : (
                <CheckCheck className="mr-1 h-4 w-4" />
              )}
              {t('checkinSelected', { count: selectedIds.size })}
            </Button>
          )}
          <Button
            size="sm"
            onClick={onAdd}
          >
            <Plus className="h-4 w-4" />
            {t('addAccount')}
          </Button>
          {/* 官方积分一键刷新:对所有 enabled 账号实时查官方余额(2026-10-13) */}
          <Button
            variant="outline"
            size="sm"
            disabled={creditsRefreshing.size > 0 || accounts.length === 0}
            onClick={onRefreshCredits}
          >
            {creditsRefreshing.size > 0 && <Loading iconOnly size="md" className="mr-1 h-3 w-3" />}
            {t('creditRefreshAll')}
          </Button>
          {/* 四平台总入口(2026-10-18 李总口径:「网页登录」下拉要能选平台)。
              一个下拉收口全部添加通道,菜单项右侧标注该平台实际走的通道 ——
              WorkBuddy 走网页登录(系统默认浏览器打开登录页 → 粘 Cookie 导入),
              TRAE/Qoder/MiniMax Code 走各自的本机捕获。
              **为什么不给那三家也做网页登录**:它们的签到凭据是客户端本地的
              设备级 token(TRAE 的 Cloud-IDE-JWT 存在客户端库、Qoder 的 device
              token 在 auth.v1.dat、MiniMax 的 access_token 在客户端 auth 文件),
              网页端登录不产生同款凭据 ⇒ 网页登录那条路对它们根本不成立。
              与其给三个点进去才发现走不通的死按钮,不如在菜单里就把真实
              通道标出来(失效方向必须是「多要一次定向说明」,不能是「多放一次
              跳门」)。waiting 态不展开菜单:整条入口收束成一个「取消」按钮,
              与对话框内的取消同语义(嵌入模式无 IPC 取消通道 ⇒ 禁用)。 */}
          {(desktop || embedBrowser) &&
            (wbWebLoginState === 'waiting' ? (
              <Button
                variant="outline"
                size="sm"
                // 嵌入模式 waiting 不可再点:没有「取消」IPC 通道(见 startWbWebLoginEmbed)
                disabled={embedBrowser}
                onClick={onCancelWbWebLogin}
              >
                {embedBrowser ? t('captureWbWebWaiting') : t('captureWbWebCancel')}
              </Button>
            ) : (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="outline" size="sm" disabled={wbWebLoginState === 'importing'}>
                    {wbWebLoginState === 'importing' && (
                      <Loading iconOnly size="md" className="mr-1 h-3 w-3" />
                    )}
                    <Globe className="mr-1 h-4 w-4" />
                    {t('captureWebLogin')}
                    <ChevronDown className="ml-1 h-3.5 w-3.5 opacity-60" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="p-1">
                  {/* 平台名是品牌名,与平台徽章同规矩:不进 i18n(见账号表平台徽章) */}
                  <DropdownMenuItem onClick={onOpenWbWebLoginEntry}>
                    <span>WorkBuddy</span>
                    <span className="ml-auto pl-3 text-label text-muted-foreground">
                      {t('captureMethodWeb')}
                    </span>
                  </DropdownMenuItem>
                  {desktop && !embedBrowser && (
                    <>
                      <DropdownMenuItem onClick={onOpenTraeCapture}>
                        <span>TRAE</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem onClick={onOpenQoderCapture}>
                        <span>Qoder</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        disabled={importing}
                        onClick={onRunMinimaxCapture}
                      >
                        <span>MiniMax Code</span>
                        <span className="ml-auto pl-3 text-label text-muted-foreground">
                          {t('captureMethodLocal')}
                        </span>
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ))}
          {desktop && !embedBrowser && (
            <Button variant="outline" size="sm" onClick={onOpenMaintenance}>
              <Wrench className="mr-1 h-4 w-4" />
              {t('maintTitle')}
            </Button>
          )}
        </div>
      </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
