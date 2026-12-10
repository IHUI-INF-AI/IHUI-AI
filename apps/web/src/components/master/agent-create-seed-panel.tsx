// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/** 总管 · 新建智能体的一句话起草区（2026-12-10 O76 第十七刀），从表单原样抽出。 */
'use client'

import { AGENT_TEMPLATES, seedAgentDraft } from './master-agent-draft'
import { inputClass } from './master-form-fields'

export function AgentCreateSeedPanel({
  oneLiner,
  setOneLiner,
  applySeed,
  draftNote,
}: {
  oneLiner: string
  setOneLiner: (value: string) => void
  applySeed: (seed: ReturnType<typeof seedAgentDraft>) => void
  draftNote: string
}) {
  return (
      <div className="mt-3 rounded-md border border-master-line-2 bg-master-surface p-2.5">
        <label
          htmlFor="master-agent-one-liner"
          className="mb-1 block text-size-caption font-medium text-master-ink-muted"
        >
          一句话说你要它干什么
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="master-agent-one-liner"
            value={oneLiner}
            onChange={(event) => setOneLiner(event.target.value)}
            placeholder="例如：把一周的群消息整理成一份周报"
            maxLength={120}
            className={`${inputClass} min-w-0 flex-1`}
          />
          <button
            type="button"
            onClick={() => applySeed(seedAgentDraft(oneLiner))}
            className="rounded-md bg-master-ink px-3 py-1.5 text-size-caption text-master-canvas transition hover:opacity-90"
          >
            生成草案
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1">
          {AGENT_TEMPLATES.map((template) => (
            <button
              key={template.id}
              type="button"
              onClick={() => {
                setOneLiner(template.oneLiner)
                applySeed(seedAgentDraft(template.oneLiner))
              }}
              className="rounded-md border border-master-line bg-master-canvas px-2 py-0.5 text-size-badge text-master-ink-muted transition hover:bg-master-soft-2"
            >
              {template.label}
            </button>
          ))}
        </div>
        {draftNote && (
          <p className="mt-1.5 text-size-badge text-master-ink-faint">{draftNote}</p>
        )}
      </div>
  )
}
