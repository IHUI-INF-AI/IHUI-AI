// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 我的智能体 · 基本信息表单（2026-12-10 O76 第十三刀）：
 * 显示名到提示词的表单区，从 MasterAgentEditor 原样搬出，直接读写取数层的字段。
 */
'use client'

import { AGENT_ROLE_VALUES } from '@ihui/shared'

import { Field, TokenListField, inputClass } from './master-form-fields'
import { masterRoleLabel } from './master-utils'
import type { AgentEditorModel } from './master-agent-editor-model'

export function AgentEditorEditForm({
  src,
  readOnly = false,
}: {
  src: AgentEditorModel
  readOnly?: boolean
}) {
  const {
    concurrency,
    description,
    displayName,
    isDispatchable,
    maxTurns,
    memoryEnabled,
    model,
    modelListId,
    permissionMode,
    role,
    setConcurrency,
    setDescription,
    setDisplayName,
    setIsDispatchable,
    setMaxTurns,
    setMemoryEnabled,
    setModel,
    setPermissionMode,
    setRole,
    setSkills,
    setSystemPrompt,
    setTemperature,
    setTools,
    skillOptions,
    skills,
    systemPrompt,
    temperature,
    toolOptions,
    tools,
  } = src
  return (
            <div className="space-y-4">
              <Field label="显示名">
                <input
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  maxLength={24}
                  className={inputClass}
                />
              </Field>

              <Field label="一句话描述">
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={200}
                  className={inputClass}
                />
              </Field>

              <div className="grid grid-cols-2 gap-3">
                <Field label="角色">
                  <select
                    value={role}
                    onChange={(event) => setRole(event.target.value)}
                    className={inputClass}
                  >
                    {AGENT_ROLE_VALUES.map((value) => (
                      <option key={value} value={value}>
                        {masterRoleLabel(value)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="并发上限">
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={concurrency}
                    onChange={(event) => setConcurrency(event.target.value)}
                    className={inputClass}
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <Field label="模型">
                  <input
                    value={model}
                    onChange={(event) => setModel(event.target.value)}
                    placeholder="留空跟随默认"
                    list={modelListId}
                    className={inputClass}
                  />
                  {/* 建议值只放已经真跑通的：本机 Ollama 两个、公共中继免费档；其余按服务端实际支持的写。
                      用 datalist 而不是下拉，是为了保留"手填任意模型名"的余地。 */}
                  <datalist id={modelListId}>
                    <option value="ollama/qwen3.5:4b" />
                    <option value="ollama/qwen2.5:7b-local" />
                    <option value="pollinations/openai-fast" />
                  </datalist>
                </Field>
                <Field label="温度">
                  <input
                    type="number"
                    min={0}
                    max={2}
                    step={0.1}
                    value={temperature}
                    onChange={(event) => setTemperature(event.target.value)}
                    placeholder="留空跟随默认"
                    className={inputClass}
                  />
                </Field>
              </div>

              <Field label="轮次上限">
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxTurns}
                  onChange={(event) => setMaxTurns(event.target.value)}
                  placeholder="留空按默认轮次"
                  className={inputClass}
                />
                <span className="mt-1 block text-size-caption text-master-ink-muted">
                  单个任务最多跑多少轮；设了就用这个上限，留空跟随智能体默认。
                </span>
              </Field>

              <Field label="权限档">
                <select
                  value={permissionMode}
                  onChange={(event) => setPermissionMode(event.target.value)}
                  className={inputClass}
                >
                  <option value="">跟随派发／环境默认</option>
                  <option value="default">默认（写操作需审批）</option>
                  <option value="acceptEdits">自动批准编辑</option>
                  <option value="plan">只读（禁止写操作）</option>
                </select>
                <span className="mt-1 block text-size-caption text-master-ink-muted">
                  派发没单独指定时按这个档跑；只读档最严，自动批准编辑档省事但放行改动。
                </span>
              </Field>

              <label className="flex items-center gap-2 text-size-label text-master-ink-muted">
                <input
                  type="checkbox"
                  checked={memoryEnabled}
                  onChange={(event) => setMemoryEnabled(event.target.checked)}
                />
                启用记忆闭环（关掉＝无状态，不记会话历史）
              </label>

              <label className="flex items-center gap-2 text-size-label text-master-ink-muted">
                <input
                  type="checkbox"
                  checked={isDispatchable}
                  onChange={(event) => setIsDispatchable(event.target.checked)}
                />
                允许总管把它派出去干活
              </label>

              <TokenListField
                label="工具"
                hint="候选来自你已有的智能体；也可以直接输名字回车"
                value={tools}
                options={toolOptions}
                disabled={readOnly}
                onChange={setTools}
              />

              <TokenListField
                label="技能"
                hint="同上，留空表示不额外挂技能"
                value={skills}
                options={skillOptions}
                disabled={readOnly}
                onChange={setSkills}
              />

              <Field label="提示词">
                <textarea
                  value={systemPrompt}
                  onChange={(event) => setSystemPrompt(event.target.value)}
                  rows={9}
                  placeholder="告诉它：你是谁、怎么做事、什么情况下先停下来问"
                  className={`${inputClass} resize-y leading-6`}
                />
              </Field>
            </div>
  )
}
