// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

/**
 * BYOK 一键配置向导 — 小白用户 4 步配置 API Key 开始挣钱
 *
 * 步骤:① 选厂商 → ② 填 Key → ③ 自动验证 → ④ 激活抽成
 * 挂载方式:浮动按钮(FAB),点击打开 Dialog 向导
 * 激活:调用 createProviderV2 创建真实 provider 配置,平台自动开启 5-20% 抽成
 */
import { semanticIconComponent } from '@/lib/generated/semantic-icons'
import * as React from 'react'
import { useRouter } from 'next/navigation'
import { useTranslations } from 'next-intl'
import { useMutation } from '@tanstack/react-query'
import { toast } from 'sonner'
import {
  ClipboardPaste,
  Loader2,
  Check,
  X,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  ShieldCheck,
  HelpCircle,
} from 'lucide-react'

import {
  Button,
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  Label,
  TapTarget,
} from '@ihui/ui-react'
import { PasswordInput } from '@/components/ui/password-input'
import { Tooltip } from '@/components/feedback'
import { verifyLlmKey } from '@ihui/api-client'
import { createProviderV2 } from './helpers-v2'
import type { ProviderFormState } from './types-v2'
// 厂商清单来自全仓唯一真相源(共享包),本文件不再抄一份
import {
  BYOK_PROVIDERS as PROVIDERS,
  type ByokProviderEntry as WizardProvider,
} from '@ihui/rn-app/features/llm-settings/byok-providers'
import { cn } from '@/lib/utils'
import { readTextFromClipboard } from '@/lib/clipboard'
const MagicIcon = semanticIconComponent('aiMagic')

// =============================================================================
// 厂商列表(8+ 厂商,免费/付费徽章)
// =============================================================================

type VerifyState = 'idle' | 'verifying' | 'success' | 'failed' | 'unavailable'

interface VerifyResponse {
  valid: boolean
  message?: string
}

function isVerifyResponse(v: unknown): v is VerifyResponse {
  return (
    typeof v === 'object' &&
    v !== null &&
    'valid' in v &&
    typeof (v as VerifyResponse).valid === 'boolean'
  )
}

// =============================================================================
// 向导主组件
// =============================================================================

const STEPS = [0, 1, 2, 3] as const

export function ByokWizard() {
  const t = useTranslations('byokWizard')
  const router = useRouter()
  const [open, setOpen] = React.useState(false)
  const [step, setStep] = React.useState(0)
  const [selected, setSelected] = React.useState<WizardProvider | null>(null)
  const [apiKey, setApiKey] = React.useState('')
  const [showKey, setShowKey] = React.useState(false)
  const [verifyState, setVerifyState] = React.useState<VerifyState>('idle')
  const [verifyMsg, setVerifyMsg] = React.useState('')

  function reset() {
    setStep(0)
    setSelected(null)
    setApiKey('')
    setShowKey(false)
    setVerifyState('idle')
    setVerifyMsg('')
  }

  function closeDialog() {
    setOpen(false)
    setTimeout(reset, 200)
  }

  // 步骤 3:验证 API Key
  async function handleVerify() {
    if (!selected) return
    setVerifyState('verifying')
    setVerifyMsg('')
    try {
      const r = await verifyLlmKey<unknown>({ providerCode: selected.code, apiKey })
      if (r.success && isVerifyResponse(r.data)) {
        if (r.data.valid) {
          setVerifyState('success')
        } else {
          setVerifyState('failed')
          setVerifyMsg(r.data.message ?? t('verifyFailed'))
        }
      } else {
        // 端点未就绪(404/网络错误)→ 允许跳过验证
        setVerifyState('unavailable')
      }
    } catch {
      setVerifyState('unavailable')
    }
  }

  // 步骤 4:激活(创建 provider,平台自动开启抽成)
  const activateMut = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('no provider')
      const form: ProviderFormState = {
        id: null,
        providerCode: selected.code,
        name: selected.name,
        apiKey: apiKey.trim(),
        baseUrlOverride: selected.baseUrl,
        apiFormat: selected.apiFormat,
        providerGroup: 'default',
        groupLabel: '默认',
        description: '',
        enabled: true,
      }
      return createProviderV2(form)
    },
    onSuccess: () => {
      toast.success(t('successToast'))
      setOpen(false)
      setTimeout(() => {
        reset()
        router.push('/earnings')
      }, 300)
    },
    onError: (e: Error) => toast.error(t('activateFailed'), { description: e.message }),
  })

  const canNext =
    step === 0
      ? selected !== null
      : step === 1
        ? selected?.free || apiKey.trim().length > 0
        : step === 2
          ? verifyState === 'success' || verifyState === 'unavailable'
          : false

  function next() {
    if (step === 2 && verifyState === 'idle') {
      handleVerify()
      return
    }
    if (step < 3) setStep(step + 1)
  }

  function prev() {
    if (step > 0) setStep(step - 1)
  }

  const stepTitles = [t('step1Title'), t('step2Title'), t('step3Title'), t('step4Title')]

  return (
    <>
      {/* 浮动触发按钮 */}
      <Button
        variant="bare"
        type="button"
        onClick={() => setOpen(true)}
        className="h-auto fixed bottom-6 right-6 z-sticky flex items-center gap-2 ui-control rounded-md bg-emerald-600 px-4 py-3 text-body font-medium text-white shadow-elevation-lg transition-colors hover:bg-emerald-700"
      >
        <MagicIcon className="h-4 w-4" />
        {t('trigger')}
      </Button>

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : closeDialog())}>
        <DialogContent className="max-w-lg gap-0 p-0 min-[640px]:rounded-lg">
          <DialogHeader className="space-y-2 p-3">
            <DialogTitle className="flex items-center gap-2 text-base">
              <Sparkles className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
              {t('title')}
            </DialogTitle>
            <DialogDescription className="text-label">{t('subtitle')}</DialogDescription>
          </DialogHeader>

          {/* Stepper */}
          <div className="grid grid-cols-4 items-center gap-1 px-4 py-3">
            {STEPS.map((s) => (
              <div key={s} className="flex min-w-0 flex-col items-center gap-1">
                <div
                  className={
                    s < step
                      ? 'flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white'
                      : s === step
                        ? 'flex h-7 w-7 items-center justify-center rounded-md text-emerald-600 dark:text-emerald-400'
                        : 'flex h-7 w-7 items-center justify-center rounded-md border border-line-container text-muted-foreground'
                  }
                >
                  {s < step ? <Check className="h-3.5 w-3.5" /> : s + 1}
                </div>
                <span className="truncate text-size-badge text-muted-foreground">
                  {stepTitles[s]}
                </span>
              </div>
            ))}
          </div>

          {/* 步骤内容 */}
          <div className="max-h-[55vh] overflow-y-auto p-3">
            {/* 步骤 1:选厂商 */}
            {step === 0 && (
              <div className="space-y-3">
                <p className="text-label text-muted-foreground">{t('step1Desc')}</p>
                <div className="grid grid-cols-2 gap-2">
                  {PROVIDERS.map((p) => (
                    <Button
                      variant="bare"
                      key={p.code}
                      type="button"
                      onClick={() => setSelected(p)}
                      className={cn(
                        'h-auto',
                        selected?.code === p.code
                          ? 'flex flex-col items-start gap-1 rounded-md bg-emerald-50/50 p-2.5 text-left dark:bg-emerald-950/20'
                          : 'flex flex-col items-start gap-1 rounded-md border border-line-container p-2.5 text-left transition-colors hover:bg-accent',
                      )}
                    >
                      <span className="text-body font-medium">{p.name}</span>
                      <span
                        className={
                          p.free
                            ? 'rounded-md bg-emerald-500/10 px-1.5 py-0.5 text-size-badge font-medium text-emerald-600 dark:text-emerald-400'
                            : 'rounded-md bg-amber-500/10 px-1.5 py-0.5 text-size-badge font-medium text-amber-600 dark:text-amber-400'
                        }
                      >
                        {p.free ? t('freeBadge') : t('paidBadge')}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {/* 步骤 2:填 API Key */}
            {step === 1 && selected && (
              <div className="space-y-3">
                <p className="text-label text-muted-foreground">{t('step2Desc')}</p>
                {selected.free ? (
                  <div className="rounded-md bg-emerald-50/60 p-3 text-label text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                    <ShieldCheck className="mr-1 inline h-3.5 w-3.5" />
                    {t('freeNoKey')}
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5">
                      <Label className="text-label">{t('apiKeyLabel')}</Label>
                      <Tooltip content={t('apiKeyHelp')}>
                        <HelpCircle className="h-3.5 w-3.5 cursor-help text-muted-foreground" />
                      </Tooltip>
                    </div>
                    <div>
                      <PasswordInput
                        visible={showKey}
                        onVisibleChange={setShowKey}
                        value={apiKey}
                        onChange={(e) => setApiKey(e.target.value)}
                        placeholder={t('apiKeyPlaceholder')}
                        className="pr-20"
                        endAdornment={
                          <TapTarget
                            type="button"
                            aria-label={t('pasteFromClipboard')}
                            onClick={async () => {
                              const text = await readTextFromClipboard()
                              if (text === null) {
                                toast.error(t('pasteFailed'))
                                return
                              }
                              setApiKey(text.trim())
                            }}
                            className="rounded-md p-1 text-muted-foreground hover:bg-accent"
                          >
                            <ClipboardPaste className="h-3.5 w-3.5" />
                          </TapTarget>
                        }
                      />
                    </div>
                    <a
                      href={selected.signupUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-label text-emerald-600 hover:underline dark:text-emerald-400"
                    >
                      {t('getApiKey')}
                      <ArrowRight className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>
            )}

            {/* 步骤 3:自动验证 */}
            {step === 2 && (
              <div className="space-y-3">
                <p className="text-label text-muted-foreground">{t('step3Desc')}</p>
                {verifyState === 'idle' && (
                  <div className="flex flex-col items-center gap-3 py-6">
                    <ShieldCheck className="h-8 w-8 text-muted-foreground" />
                    <Button onClick={handleVerify} size="sm" variant="outline">
                      {t('startVerify')}
                    </Button>
                  </div>
                )}
                {verifyState === 'verifying' && (
                  <div className="flex flex-col items-center gap-2 py-6">
                    <Loader2 className="h-8 w-8 animate-spin text-emerald-600 dark:text-emerald-400" />
                    <p className="text-label text-muted-foreground">{t('verifying')}</p>
                  </div>
                )}
                {verifyState === 'success' && (
                  <div className="flex flex-col items-center gap-2 py-6">
                    <div className="rounded-md bg-emerald-500/10 p-2">
                      <Check className="h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <p className="text-body font-medium text-emerald-600 dark:text-emerald-400">
                      {t('verified')}
                    </p>
                  </div>
                )}
                {verifyState === 'failed' && (
                  <div className="flex flex-col items-center gap-2 py-6">
                    <div className="rounded-md bg-red-500/10 p-2">
                      <X className="h-6 w-6 text-red-600 dark:text-red-400" />
                    </div>
                    <p className="text-body font-medium text-red-600 dark:text-red-400">
                      {t('verifyFailed')}
                    </p>
                    {verifyMsg && <p className="text-label text-muted-foreground">{verifyMsg}</p>}
                    <Button onClick={handleVerify} size="sm" variant="outline">
                      {t('verifyRetry')}
                    </Button>
                  </div>
                )}
                {verifyState === 'unavailable' && (
                  <div className="flex flex-col items-center gap-2 py-6">
                    <div className="rounded-md bg-amber-500/10 p-2">
                      <HelpCircle className="h-6 w-6 text-amber-600 dark:text-amber-400" />
                    </div>
                    <p className="text-body font-medium text-amber-600 dark:text-amber-400">
                      {t('verifyUnavailable')}
                    </p>
                    <p className="text-label text-muted-foreground">{t('verifyUnavailableDesc')}</p>
                  </div>
                )}
              </div>
            )}

            {/* 步骤 4:激活抽成 */}
            {step === 3 && (
              <div className="space-y-3">
                <p className="text-label text-muted-foreground">{t('step4Desc')}</p>
                <div className="rounded-md p-3 text-label">
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="min-w-0 flex-1 text-muted-foreground">
                      {t('providerLabel')}
                    </span>
                    <span className="shrink-0 font-medium">{selected?.name}</span>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-1">
                    <span className="min-w-0 flex-1 text-muted-foreground">{t('apiKeyLabel')}</span>
                    <span className="shrink-0 font-medium">
                      {selected?.free ? t('freeNoKey') : apiKey ? '••••••••' : '—'}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-2 rounded-md bg-emerald-50/60 p-3 text-label text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{t('commissionNote')}</p>
                </div>
                {activateMut.isPending && (
                  <div className="flex items-center justify-center gap-2 py-2 text-label text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('activating')}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 底部导航 */}
          <div className="flex items-center justify-between p-3">
            <Button onClick={prev} size="sm" variant="ghost" disabled={step === 0}>
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              {t('prev')}
            </Button>
            {step < 3 ? (
              <Button onClick={next} size="sm" disabled={!canNext}>
                {step === 2 && verifyState === 'idle' ? t('startVerify') : t('next')}
                <ArrowRight className="ml-1 h-3.5 w-3.5" />
              </Button>
            ) : (
              <Button
                onClick={() => activateMut.mutate()}
                size="sm"
                disabled={activateMut.isPending}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                <Sparkles className="mr-1 h-3.5 w-3.5" />
                {t('activate')}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
