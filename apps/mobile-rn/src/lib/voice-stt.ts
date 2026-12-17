// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 语音 STT 的 RN 宿主封装(2026-12-16 立)。
 *
 * 统一把录音/选中的音频文件包成 expo-file-system 的 File(实现 Blob 接口:bytes()/name/type)
 * 再交给 `@ihui/api-client` 的 `voiceSttFromReactNative`。
 *
 * 立因:Expo SDK 57 的全局 fetch 是 expo/fetch，其 FormData 编码
 * (expo/src/winter/fetch/convertFormData.ts)只认 string / Blob / 带 bytes() 的对象，
 * 不认 RN 旧式 `{ uri, type, name }` 文件对象 —— 真机实测 STT 上传恒失败：
 * `[rn-voice] useVoiceRecorder STT failed reason=other detail=Unsupported FormDataPart
 * implementation`。所有走 STT 的入口都经本文件转换，避免各调用方各写一份。
 */
import { VoiceSttHttpError, voiceSttFromReactNative } from '@ihui/api-client'
import { File } from '../platform/fs'
import { API_BASE_URL, DIRECT_WEB_BASE_URL } from './config'
import { isDirectReachable } from './direct-transport'

export interface VoiceSttMobileOptions {
  language?: string
  aiServiceUrl?: string
  token?: string
}

/**
 * STT 基址的单源(2026-12-16 立)。
 *
 * 立因:`@ihui/api-client` 的缺省值是 `http://localhost:8803`(web 直连 ai-service 的形态),
 * 而 RN 设备上的 `localhost` 是手机自己 ⇒ release 包实测:
 * `java.net.UnknownServiceException: CLEARTEXT communication to localhost not permitted`。
 * web 与 RN 都不该各自记一个端口号:同源反代(`/api/voice/*` → 8803)在 `apps/web/next.config.ts`
 * 里已经存在,`API_BASE_URL` 就是那条前门的基址(开发 `http://localhost:8802`、
 * 生产 `https://www.aizhs.top`),所以 STT 跟着它走,不再有第二份地址。
 */
export const VOICE_STT_BASE_URL = API_BASE_URL

export async function voiceSttFromFileUri(
  fileUri: string,
  options?: VoiceSttMobileOptions,
): Promise<string> {
  let file: Blob | undefined
  try {
    // platform/fs 的 File 即 expo-file-system File：实现 Blob 接口，expo/fetch 可正确编码。
    file = new File(fileUri) as unknown as Blob
  } catch {
    // 无原生模块的预览环境构造失败时退回旧式对象，由 api-client 按旧路径发送。
    file = undefined
  }
  const requestedBase = options?.aiServiceUrl ?? VOICE_STT_BASE_URL
  const run = (aiServiceUrl: string): Promise<string> => {
    const resolved: VoiceSttMobileOptions = {
      ...options,
      aiServiceUrl,
    }
    return voiceSttFromReactNative(fileUri, file ? { ...resolved, file } : resolved)
  }

  // 语音转写上传音频体积大、跨境隧道易超时：直连已确认可用时优先走国内入口；
  // 只有网络层失败才回退主站一次，服务端已回 HTTP 错误（如 401/400）不重复上传。
  if (
    requestedBase === VOICE_STT_BASE_URL &&
    DIRECT_WEB_BASE_URL &&
    isDirectReachable()
  ) {
    try {
      return await run(DIRECT_WEB_BASE_URL)
    } catch (err) {
      if (err instanceof VoiceSttHttpError) throw err
      if (err instanceof Error && (err.name === 'AbortError' || err.name === 'TimeoutError')) {
        throw err
      }
      return run(VOICE_STT_BASE_URL)
    }
  }
  return run(requestedBase)
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
