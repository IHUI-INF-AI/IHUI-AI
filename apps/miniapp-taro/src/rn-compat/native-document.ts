// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * rn-compat/native-document.ts —— `expo-document-picker` 在小程序端的**等价实现**。
 *
 * 为什么必须补(2026-10-26 造页器现读):`expo-document-picker` 入口发未编译 TS,HomeScreen / ChatScreen /
 * AgentChat 一族壳的附件与导入链都引它 ⇒ 闭包射程里缺这枚别名,weapp 构建当场 ModuleParseError。
 *
 * 消费面(现读穷举):`getDocumentAsync({ type: string|string[], copyToCacheDirectory, multiple })`
 *   → `{ canceled, type, assets: [{ name, size, uri, mimeType, extension }] }`
 *   (PdfToolsScreen / PublishNewScreen / VoiceSttScreen / ConversationImportScreen / HomeScreen / ChatScreen / AI 助手聊天页)
 *
 * 平台事实与降级(逐处点名,不静默):
 *   · 微信走 `chooseMessageFile`(从聊天记录选文件);支付宝走 `my.chooseFileFromDisk`(从设备存储选文件)。
 *     两条腿拿到本地路径后都走同一条上传/读取链。
 *   · `copyToCacheDirectory`:平台返回的本来就是临时缓存路径 ⇒ 无需二次拷贝,按 true 处理。
 *   · `type` 是 MIME,微信 `chooseMessageFile` 只吃扩展名 ⇒ 按 shared `extOfMime` 反查;
 *     支付宝 `chooseFileFromDisk` 不接受类型过滤 ⇒ 选完按扩展名提示一次不匹配(仍返回用户选中的文件,不静默丢弃)。
 *   · 平台不支持两个 API(低版本/其他端)⇒ 返回 `{ canceled:true }`,调用方全部有 canceled 分支。
 *   · `multiple`:微信按 count = multiple ? 9 : 1;支付宝该 API 只支持单选 ⇒ 返回 1 个并告警一次。
 */
import { createWarnOnce } from './warn-once.js'
import Taro from '@tarojs/taro'
import { extOfMime, fileExtOf, mimeOfExt, mimeOfFile } from '@ihui/shared/utils'

const warnOnce = createWarnOnce()

type AlipayChooseResult = { apFilePath?: string }
type AlipayFileInfoResult = { size?: number }
type AlipayDocumentApi = {
  chooseFileFromDisk?: (options: {
    success?: (res: AlipayChooseResult) => void
    fail?: (err: unknown) => void
  }) => void
  getFileInfo?: (options: {
    apFilePath: string
    success?: (res: AlipayFileInfoResult) => void
    fail?: (err: unknown) => void
  }) => void
}

function alipayDocumentApi(): AlipayDocumentApi | null {
  try {
    const api = (globalThis as unknown as { my?: AlipayDocumentApi }).my
    return api && typeof api === 'object' ? api : null
  } catch {
    return null
  }
}

function basenameOfPath(path: string): string {
  const clean = path.split(/[?#]/)[0] ?? ''
  const raw = clean.slice(clean.lastIndexOf('/') + 1)
  if (!raw) return '文件'
  try {
    return decodeURIComponent(raw)
  } catch {
    return raw
  }
}

function queryAlipayFileSize(api: AlipayDocumentApi, path: string): Promise<number> {
  if (typeof api.getFileInfo !== 'function') return Promise.resolve(0)
  return new Promise<number>((resolve) => {
    let settled = false
    const finish = (size: number): void => {
      if (settled) return
      settled = true
      resolve(size)
    }
    try {
      api.getFileInfo?.({
        apFilePath: path,
        success: (res) => finish(Number(res?.size ?? 0) || 0),
        fail: () => finish(0),
      })
    } catch {
      finish(0)
    }
  })
}

function chooseAlipayDocument(api: AlipayDocumentApi): Promise<string | null> {
  return new Promise<string | null>((resolve) => {
    let settled = false
    const finish = (path: string | null): void => {
      if (settled) return
      settled = true
      resolve(path)
    }
    try {
      api.chooseFileFromDisk?.({
        success: (res) => finish(typeof res?.apFilePath === 'string' ? res.apFilePath : null),
        fail: () => finish(null),
      })
    } catch {
      finish(null)
    }
  })
}

/** MIME ⇄ 扩展名(唯一源 shared file-mime;双向查表,不另起一套判据) */
function mimeFromName(name: string): string {
  return mimeOfFile(name, 'application/octet-stream')
}

type DocumentPickerAsset = {
  uri: string
  name: string
  mimeType: string
  size: number
  extension: string
}

type DocumentPickerResult = {
  canceled: boolean
  type: 'cancel' | 'success' | 'error'
  assets: DocumentPickerAsset[]
}

type GetDocumentOptions = {
  type?: string | string[]
  multiple?: boolean
  copyToCacheDirectory?: boolean
  /** expo 侧同名档(小程序无对应能力,只点名不实现) */
  leftMenuLabel?: string
}

function extensionsFor(type: string | string[] | undefined): string[] {
  const list = type === undefined ? [] : Array.isArray(type) ? type : [type]
  const out: string[] = []
  for (const item of list) {
    if (item === '*/*' || item.endsWith('/*')) continue
    const ext = extOfMime(item)
    if (ext) out.push(ext)
    else if (!item.includes('/'))
      out.push(item.replace(/^\./, '').toLowerCase()) // 调用方直接给扩展名的写法
    else
      warnOnce(
        `doc-mime-${item}`,
        `expo-document-picker:type '${item}' 不在端内 MIME⇄扩展名对照表里 ⇒ 本轮不按扩展名过滤(可能多选到无关文件)`,
      )
  }
  return [...new Set(out)]
}

export async function getDocumentAsync(
  options: GetDocumentOptions = {},
): Promise<DocumentPickerResult> {
  const choose = (Taro as unknown as { chooseMessageFile?: unknown }).chooseMessageFile
  if (typeof choose !== 'function') {
    const api = alipayDocumentApi()
    if (api && typeof api.chooseFileFromDisk === 'function') {
      if (options.multiple) {
        warnOnce(
          'doc-alipay-multiple',
          'expo-document-picker:支付宝 chooseFileFromDisk 只支持单选 ⇒ 多选请求按 1 个文件承载',
        )
      }
      const path = await chooseAlipayDocument(api)
      if (!path) return { canceled: true, type: 'cancel', assets: [] }
      const name = basenameOfPath(path)
      const extension = fileExtOf(name)
      const allowed = extensionsFor(options.type)
      if (allowed.length > 0 && extension && !allowed.includes(extension)) {
        warnOnce(
          `doc-alipay-type-${extension}`,
          `expo-document-picker:支付宝 chooseFileFromDisk 不支持类型过滤，用户选中的 .${extension} 不在期望类型内 ⇒ 仍按用户选择返回，请调用方按扩展名自行校验`,
        )
      }
      const size = await queryAlipayFileSize(api, path)
      return {
        canceled: false,
        type: 'success',
        assets: [
          {
            uri: path,
            name,
            mimeType: mimeFromName(name),
            size,
            extension,
          },
        ],
      }
    }
    warnOnce(
      'doc-unsupported',
      'expo-document-picker:本平台没有"从聊天记录选文件"或"从设备存储选文件"的能力 ⇒ 返回 canceled,调用方按未选处理',
    )
    return { canceled: true, type: 'cancel', assets: [] }
  }
  const extension = extensionsFor(options.type)
  try {
    const res = await Taro.chooseMessageFile({
      count: options.multiple ? 9 : 1,
      type: 'file',
      ...(extension.length > 0 ? { extension } : {}),
    })
    const assets: DocumentPickerAsset[] = (res.tempFiles ?? []).map((file) => {
      const name = String(file.name ?? '')
      const uri = String(file.path ?? '')
      return {
        uri,
        name,
        mimeType: mimeFromName(name || uri),
        size: Number(file.size ?? 0),
        extension: fileExtOf(name),
      }
    })
    if (assets.length === 0) return { canceled: true, type: 'cancel', assets: [] }
    return { canceled: false, type: 'success', assets }
  } catch {
    // 用户取消与接口报错在微信侧都落 fail ⇒ 统一按 canceled 返回(调用方不区分这两态,现读)
    return { canceled: true, type: 'cancel', assets: [] }
  }
}

/** 与 expo 同名的批量档(现读调用方只用单文件档,这里按同一实现承接 multiple) */
async function getDocumentsAsync(
  options: GetDocumentOptions = {},
): Promise<DocumentPickerResult> {
  return getDocumentAsync({ ...options, multiple: true })
}

export const types = {
  allFiles: '*/*',
  pdf: mimeOfExt('pdf'),
  plainText: mimeOfExt('txt'),
  images: 'image/*',
}

export default { getDocumentAsync, getDocumentsAsync, types }
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠