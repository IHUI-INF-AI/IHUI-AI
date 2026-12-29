// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

'use client'

import { Button } from '@ihui/ui-react'
import { rnRadius } from '@ihui/design-tokens'
import { X } from 'lucide-react'

import { useTranslations } from 'next-intl'
import { DESIGN_TEMPLATES } from '@/lib/design/design-templates'
import { TEMPLATE_CATEGORY_KEY } from './css-config'

interface TemplateDialogProps {
  open: boolean
  onClose: () => void
  onApplyTemplate: (templateHtml: string) => void
}

export function TemplateDialog({ open, onClose, onApplyTemplate }: TemplateDialogProps) {
  const t = useTranslations()
  if (!open) return null
  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 模态遮罩点击外部关闭;键盘用户通过关闭按钮提供等价交互
    <div
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(0,0,0,0.4)',
      }}
    >
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- 阻止点击冒泡到遮罩层(避免误关闭);键盘用户通过关闭按钮关闭 */}
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          // 工作区卡片是封闭画框：卡内 fixed 弹窗的包含块是卡片，百分比按卡片解析；
          // 原 90vw 按整个视口算，侧栏/AI 面板占位后弹窗会比卡片还宽、被卡片 overflow-hidden 裁掉。
          width: 'min(720px, calc(100% - 32px))',
          maxHeight: 'min(80vh, 100%)',
          overflow: 'auto',
          background: 'var(--card)',
          border: '1px solid var(--border)',
          borderRadius: rnRadius.lg,
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3
            style={{
              margin: 0,
              fontSize: 'var(--text-title)',
              fontWeight: 'var(--font-weight-semibold)',
            }}
          >
            {t('design.templates.title')}
          </h3>
          <Button
            variant="icon-muted"
            size="icon-3xs"
            type="button"
            onClick={onClose}
            style={{
              border: 'none',
              background: 'transparent',
              cursor: 'pointer',
              fontSize: 'var(--text-subtitle)',
              color: 'var(--muted)',
              lineHeight: 1,
            }}
            aria-label={t('common.close')}
          >
            <X size={18} aria-hidden="true" />
          </Button>
        </div>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))',
            gap: 8,
          }}
        >
          {DESIGN_TEMPLATES.map((tpl) => (
            <Button
              variant="bare"
              size="auto"
              key={tpl.id}
              type="button"
              onClick={() => onApplyTemplate(tpl.html)}
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
                padding: 10,
                textAlign: 'left',
                border: '1px solid var(--border)',
                borderRadius: rnRadius.md,
                background: 'var(--card)',
                cursor: 'pointer',
                color: 'var(--text, inherit)',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--accent-soft, rgba(0,0,0,0.04))'
                e.currentTarget.style.borderColor = 'var(--accent, hsl(142 71% 45%))'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'var(--card)'
                e.currentTarget.style.borderColor = 'var(--border)'
              }}
            >
              <span
                style={{ fontSize: 'var(--text-label)', fontWeight: 'var(--font-weight-semibold)' }}
              >
                {t(tpl.nameKey)}
              </span>
              <span style={{ fontSize: 'var(--text-caption)', color: 'var(--muted)' }}>
                {t(tpl.descriptionKey)}
              </span>
              <span style={{ fontSize: 'var(--text-badge)', color: 'var(--muted)', marginTop: 2 }}>
                {t(TEMPLATE_CATEGORY_KEY[tpl.category] ?? 'design.templates.categories.unknown')}
              </span>
            </Button>
          ))}
        </div>
      </div>
    </div>
  )
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
