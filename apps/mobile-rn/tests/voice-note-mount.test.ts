// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

/**
 * D43(G-51)票③ RN 腿装车锁:语音笔记必须在 mobile-rn 生产宿主树里被真实渲染。
 *
 * 判据与 apps/web/src/components/chat/__tests__/voice-note-mount.test.tsx 同尺:
 * 注释式提及不算;「摘掉挂载必红」有阳性对照。2026-12-24 起与 Web 信息架构对齐:
 * 语音笔记收进输入框「+」面板,由唯一 VoiceNote 组件(Pops 自含)承载,不再常驻工具条;
 * 宿主 = HomeScreen / AgentChatScreen(直挂) + ChatInputBar(ChatScreen 经其挂载)。
 * 另锁 i18n:组件用到的 chat.voiceNote.* 键必须在 mobile-rn 五语包逐包存在,
 * 且 12 相标签全量齐(缺键时 translate 原样吐键名 = 界面漏裸键)。
 */

const HERE = dirname(fileURLToPath(import.meta.url))

function readSource(rel: string): string {
  try {
    return readFileSync(join(HERE, rel), 'utf8')
  } catch {
    throw new Error(`宿主正文读取失败:${rel} —— 取不到输入即未判定,绝不回落成"没问题"`)
  }
}

/** 去掉行注释后再判,免得"注释里提了一句"被读成已接线 */
function stripComments(src: string): string {
  return src
    .split(/\r?\n/)
    .filter((l) => !/^\s*(\/\/|\*|\/\*)/.test(l))
    .join('\n')
}

const HOSTS = [
  { rel: '../src/screens/HomeScreen.tsx', label: 'HomeScreen(大输入框)' },
  { rel: '../src/components/chat/ChatInputBar.tsx', label: 'ChatInputBar(ChatScreen 输入条)' },
  { rel: '../src/screens/AgentChatScreen.tsx', label: 'AgentChatScreen(智能体会话)' },
] as const

describe('D43 语音笔记的 RN 宿主挂载', () => {
  for (const { rel, label } of HOSTS) {
    const code = stripComments(readSource(rel))

    it(`${label}:从生产出口引 VoiceNote 组件`, () => {
      expect(
        /import\s*\{\s*VoiceNote\s*\}\s*from\s*'[^']*VoiceNote'/.test(code),
        `${label} 没有引 VoiceNote 生产出口`,
      ).toBe(true)
    })

    it(`${label}:JSX 里真渲染 <VoiceNote …/> 且经受控 visible 面板承接 + 面板入口`, () => {
      const jsx = /<VoiceNote\b[\s\S]*?\/>/.exec(code)?.[0]
      expect(jsx, `${label} 未取到 JSX 挂载点 ⇒ 未装车`).toBeTruthy()
      expect(jsx, `${label} 挂载点没带 conversationId ⇒ 归档记录无从标注所属会话`).toContain(
        'conversationId',
      )
      expect(jsx, `${label} 挂载点没带 onInsert ⇒ 「插入对话」出口未接`).toContain('onInsert')
      expect(jsx, `${label} 挂载点没带 visible ⇒ 无法由 + 面板拉起`).toContain('visible')
      expect(jsx, `${label} 挂载点没带 onClose ⇒ 面板关闭态无法回写`).toContain('onClose')
      expect(jsx, `${label} 挂载点没带 hideTrigger ⇒ 会在工具条多长出一枚语音笔记图标`).toContain(
        'hideTrigger',
      )
    })

    it(`${label}:阳性对照 —— 摘掉挂载后同一把尺子必须判红`, () => {
      const withoutMount = code.replace(/<VoiceNote\b[\s\S]*?\/>\n?/, '')
      expect(withoutMount.length, '摘除动作本身没生效').toBeLessThan(code.length)
      expect(/<VoiceNote\b[\s\S]*?\/>/.test(withoutMount)).toBe(false)
    })

    it(`${label}:+ 面板存在 voice-note 入口项`, () => {
      expect(code, `${label} 的 + 面板缺 voice-note 入口`).toMatch(/key:\s*'voice-note'/)
    })
  }

  it('ChatScreen 经 ChatInputBar 传入语音笔记会话与插入通道,不再自建 voiceNoteNode 槽', () => {
    const chat = stripComments(readSource('../src/screens/ChatScreen.tsx'))
    expect(chat).toContain('voiceNoteConversationId={conversationId}')
    expect(chat).toContain('onVoiceNoteInsert=')
    expect(chat, 'ChatScreen 不得再通过 voiceNoteNode 把触发钮塞回工具条').not.toContain(
      'voiceNoteNode',
    )
  })

  it('InputArea 工具条不再接受 voiceNoteNode 插槽(语音笔记只从 + 面板进入)', () => {
    for (const rel of [
      '../src/components/InputArea.tsx',
      '../src/components/chat/ChatInputBar.tsx',
      '../src/screens/HomeScreen.tsx',
      '../src/screens/AgentChatScreen.tsx',
    ]) {
      const code = stripComments(readSource(rel))
      expect(code, `${rel} 仍残留旧 voiceNoteNode 槽`).not.toContain('voiceNoteNode')
    }
  })
})

describe('D43 语音笔记的 RN i18n 锁(五语包逐包)', () => {
  const LOCALES = ['zh-CN', 'en', 'ja', 'ko', 'zh-TW']
  const PHASES = [
    'ready',
    'requestingPermission',
    'preparingMedia',
    'connecting',
    'recording',
    'stopping',
    'waitingTranscript',
    'completed',
    'cancelled',
    'failed',
    'error',
    'interrupted',
  ]
  const ERRORS = [
    'permission',
    'startFailed',
    'saveFailed',
    'recognitionFailed',
    'sttPending',
    'loadFailed',
  ]
  // cancel 是 2026-10-27 D03 RN 腿新增的动作键(录音中显式取消 ⇒ cancelled 相),
  // 与 action 键一一对应由组件静态取词那组兜底,这里把白名单同步齐。
  const ACTIONS = ['start', 'stop', 'retry', 'saveAudioOnly', 'insertToInput', 'cancel', 'dismiss']

  for (const loc of LOCALES) {
    it(`${loc}:chat.voiceNote 子树齐(12 相 + 组件用到的 errors/action/顶层键)`, () => {
      const pack = JSON.parse(
        readSource(`../../../packages/i18n/messages/mobile-rn/${loc}.json`),
      ) as Record<string, { voiceNote?: Record<string, unknown> }>
      const vn = pack.chat?.voiceNote as
        | {
            title?: string
            searchPlaceholder?: string
            groupAll?: string
            phase?: Record<string, string>
            errors?: Record<string, string>
            action?: Record<string, string>
          }
        | undefined
      expect(vn, `${loc}: chat.voiceNote 整块缺失`).toBeTruthy()
      expect(typeof vn?.title === 'string' && vn.title.length > 0, `${loc}: title 缺`).toBe(true)
      expect(
        typeof vn?.searchPlaceholder === 'string' && vn.searchPlaceholder.length > 0,
        `${loc}: searchPlaceholder 缺`,
      ).toBe(true)
      expect(
        typeof vn?.groupAll === 'string' && vn.groupAll.length > 0,
        `${loc}: groupAll 缺`,
      ).toBe(true)
      for (const phase of PHASES) {
        expect(
          typeof vn?.phase?.[phase] === 'string' && (vn?.phase?.[phase] ?? '').length > 0,
          `${loc}: phase.${phase} 缺(徽章将漏裸键)`,
        ).toBe(true)
      }
      for (const err of ERRORS) {
        expect(
          typeof vn?.errors?.[err] === 'string' && (vn?.errors?.[err] ?? '').length > 0,
          `${loc}: errors.${err} 缺`,
        ).toBe(true)
      }
      for (const action of ACTIONS) {
        expect(
          typeof vn?.action?.[action] === 'string' && (vn?.action?.[action] ?? '').length > 0,
          `${loc}: action.${action} 缺`,
        ).toBe(true)
      }
    })
  }

  it('组件静态取词逐枚在五语包存在(动态相/错误码由上组 12+6 全量锁兜底)', () => {
    const src = readSource('../src/components/chat/VoiceNote.tsx')
    const keys = [...src.matchAll(/t\('(chat\.voiceNote\.[A-Za-z.]+)'\)/g)]
      .map((m) => m[1])
      .filter((k): k is string => Boolean(k))
    expect(keys.length, '组件里没取到任何静态键(尺子空转)').toBeGreaterThanOrEqual(4)
    for (const loc of LOCALES) {
      const pack = JSON.parse(
        readSource(`../../../packages/i18n/messages/mobile-rn/${loc}.json`),
      ) as Record<string, unknown>
      for (const key of keys) {
        const value = key
          .split('.')
          .reduce<unknown>(
            (acc, seg) =>
              acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[seg] : undefined,
            pack,
          )
        expect(typeof value === 'string' && value.length > 0, `${loc}: ${key} 缺`).toBe(true)
      }
    }
  })
})
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
