// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
'use client'

import { CheckCircle2, Settings2, Terminal } from 'lucide-react'

import { InstallCommandBlock } from './InstallCommandBlock'

/**
 * macOS 首次安装引导（2026-12-29 更新）。
 *
 * 主路径：复制官网一行命令到「终端」执行，脚本自动下载官方安装包、校验 SHA256、
 * 安装到「应用程序」并启动；因为不经过浏览器下载隔离标记，不会触发 Gatekeeper 首次拦截。
 * 备选路径：仍保留 .dmg 双击安装与系统设置「仍要打开」单次放行步骤。
 */
const MACOS_INSTALL_COMMAND = 'curl -fsSL https://www.aizhs.top/install-macos.sh | bash'

export function MacFirstRunGuide({ t }: { t: (key: string) => string }) {
  const steps = [
    { title: t('downloadMacStep1Title'), desc: t('downloadMacStep1Desc') },
    { title: t('downloadMacStep2Title'), desc: t('downloadMacStep2Desc') },
    { title: t('downloadMacStep3Title'), desc: t('downloadMacStep3Desc') },
  ]

  return (
    <section
      id="macos-first-run"
      aria-labelledby="macos-first-run-title"
      className="mb-8 scroll-mt-24"
    >
      <div className="overflow-hidden rounded-lg border border-line-container bg-card text-card-foreground">
        <div className="p-4 sm:p-5">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-md bg-muted px-2.5 py-1 text-size-caption font-medium text-foreground">
              <Terminal className="h-3.5 w-3.5" aria-hidden="true" />
              {t('downloadMacGuideBadge')}
            </span>
            <h2 id="macos-first-run-title" className="mt-3 section-title text-foreground">
              {t('downloadMacGuideTitle')}
            </h2>
            <p className="page-subtitle max-w-2xl">{t('downloadMacGuideIntro')}</p>
          </div>

          <div className="mt-5 rounded-lg border border-line-container bg-background p-3.5 sm:p-4">
            <div className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-foreground">
                <Terminal className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-body font-medium text-foreground">
                  {t('downloadMacCommandTitle')}
                </p>
                <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                  {t('downloadMacCommandLead')}
                </p>
              </div>
            </div>

            <div className="mt-3">
              <InstallCommandBlock
                command={MACOS_INSTALL_COMMAND}
                copyLabel={t('downloadCopy')}
                copiedLabel={t('downloadCopied')}
                hint={t('downloadMacCommandHint')}
              />
            </div>

            <p className="mt-3 flex items-start gap-2 rounded-md bg-muted/40 px-3 py-2 text-label leading-relaxed text-muted-foreground">
              <CheckCircle2
                className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground"
                aria-hidden="true"
              />
              <span>{t('downloadMacCommandBenefit')}</span>
            </p>
          </div>

          <div className="mt-6 border-t border-line-divider pt-5">
            <h3 className="text-body font-medium text-foreground">{t('downloadMacManualTitle')}</h3>
            <p className="mt-1 text-label leading-relaxed text-muted-foreground">
              {t('downloadMacManualIntro')}
            </p>

            <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
              {/* 左:系统设置「仍要打开」界面示意图(用 CSS 画,非伪造截图) */}
              <div className="rounded-lg border border-line-container bg-background p-3">
                <div className="flex items-center justify-between gap-2 pb-2">
                  <span aria-hidden="true" className="inline-flex items-center gap-1.5">
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
                    <span className="h-2 w-2 rounded-full bg-muted-foreground/25" />
                  </span>
                  <span className="inline-flex items-center gap-1 text-size-badge font-medium text-muted-foreground">
                    <Settings2 className="h-3 w-3" aria-hidden="true" />
                    macOS
                  </span>
                </div>

                <div className="flex min-h-[190px] overflow-hidden rounded-md border border-line-container bg-card">
                  <div className="hidden w-20 shrink-0 flex-col gap-2 border-r border-line-divider bg-muted/30 p-2.5 sm:flex">
                    <div className="h-1.5 w-10 rounded-xs bg-muted-foreground/25" />
                    <div className="h-1.5 w-14 rounded-xs bg-muted-foreground/15" />
                    <div className="rounded-sm bg-muted px-1.5 py-1">
                      <div className="h-1.5 w-11 rounded-xs bg-foreground/35" />
                    </div>
                    <div className="h-1.5 w-12 rounded-xs bg-muted-foreground/15" />
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-3">
                    <div>
                      <div className="h-2 w-20 rounded-xs bg-foreground/25" />
                      <div className="mt-2.5 space-y-1.5">
                        <div className="h-1.5 w-full rounded-xs bg-muted" />
                        <div className="h-1.5 w-4/5 rounded-xs bg-muted" />
                      </div>
                    </div>
                    <div className="rounded-md border border-line-container bg-background p-2.5">
                      <div className="h-1.5 w-24 rounded-xs bg-muted-foreground/20" />
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <div className="h-1.5 w-16 rounded-xs bg-muted-foreground/15" />
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-cta px-2 py-1 text-size-badge font-medium text-cta-foreground">
                          <span
                            aria-hidden="true"
                            className="inline-flex h-4 w-4 items-center justify-center rounded-xs bg-cta-foreground/20 text-size-badge font-bold text-cta-foreground"
                          >
                            2
                          </span>
                          {t('downloadMacMockOpenAnyway')}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                <p className="mt-2 text-center text-size-caption text-muted-foreground">
                  {t('downloadMacMockCaption')}
                </p>
              </div>

              {/* 右:三步操作,与左侧示意图编号对应 */}
              <ol className="space-y-2">
                {steps.map((step, index) => (
                  <li
                    key={step.title}
                    className="flex gap-3 rounded-lg border border-line-container bg-background p-3"
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-cta text-size-caption font-semibold text-cta-foreground">
                      {index + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-body font-medium leading-snug text-foreground">
                        {step.title}
                      </p>
                      <p className="mt-0.5 text-label leading-relaxed text-muted-foreground">
                        {step.desc}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <p className="mt-4 flex items-start gap-2 rounded-lg border border-line-container bg-muted/30 px-3 py-2 text-label leading-relaxed text-muted-foreground">
            <CheckCircle2
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-foreground"
              aria-hidden="true"
            />
            <span>{t('downloadMacNote')}</span>
          </p>
        </div>
      </div>
    </section>
  )
}