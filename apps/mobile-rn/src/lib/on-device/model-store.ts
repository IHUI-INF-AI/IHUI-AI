// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 端侧模型文件管理(2026-11-28 立)。
 *
 * 三个来源:
 *   1. 远程下载(EXPO_PUBLIC_ON_DEVICE_MODEL_URL / OSS);
 *   2. 用户本地导入(文件选择器挑 .gguf,不需要 CDN 也能用);
 *   3. 预置到包内(不推荐:1GB 模型会把安装包撑爆,且 OTA 无法更新)。
 *
 * 所有 FS 调用都包 try/catch:测试替身只覆盖了项目既有用到的成员,
 * 缺失的 API 在这里必须降级成“未知/不可用”,不能让读取文件把聊天链路带崩。
 */

import { errorMessageOr } from '@ihui/shared/utils/error-messages'
import { File, LegacyFs, Paths } from '@/platform/fs'
import { DEFAULT_ON_DEVICE_MODEL } from './model-catalog'
import { MODEL_DIR_NAME } from './policy'
import type { OnDeviceModelSpec } from './types'
import { log } from '@ihui/ui-native'

export function modelDirectory(): string {
  return Paths.join(Paths.document, MODEL_DIR_NAME)
}

export function modelFilePath(spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL): string {
  return Paths.join(modelDirectory(), spec.fileName)
}

export function hasModelFile(spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL): boolean {
  try {
    return new File(modelFilePath(spec)).exists
  } catch {
    return false
  }
}

export function getModelBytes(spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL): number | null {
  try {
    const size = (new File(modelFilePath(spec)) as unknown as { size?: number | null }).size
    return typeof size === 'number' && size > 0 ? size : null
  } catch {
    return null
  }
}

export interface DownloadProgress {
  bytesWritten: number
  bytesTotal: number | null
}

export interface DownloadResult {
  ok: boolean
  path: string
  error?: string
}

/** 单流下载。模型体积 1GB 量级,分片下载留给后续迭代(见文档“未做事项”)。 */
export async function downloadModel(
  url: string,
  onProgress?: (progress: DownloadProgress) => void,
): Promise<DownloadResult> {
  const target = modelFilePath()
  if (!url) return { ok: false, path: target, error: 'missing_url' }
  try {
    await LegacyFs.makeDirectoryAsync(modelDirectory(), { intermediates: true })
  } catch {
    // 目录可能已存在,或替身不支持;继续尝试写文件。
  }
  try {
    const resumable = LegacyFs.createDownloadResumable(url, target, {}, (event) => {
      onProgress?.({
        bytesWritten: event.totalBytesWritten,
        bytesTotal: event.totalBytesExpectedToWrite > 0 ? event.totalBytesExpectedToWrite : null,
      })
    })
    const result = await resumable.downloadAsync()
    return { ok: Boolean(result?.uri), path: target }
  } catch (err) {
    return {
      ok: false,
      path: target,
      error: errorMessageOr(err, 'download_failed'),
    }
  }
}

/** 本地导入(从系统文件选择器返回的 uri 复制到模型目录)。 */
export async function importModelFromUri(
  uri: string,
  spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL,
): Promise<boolean> {
  if (!uri) return false
  const target = modelFilePath(spec)
  try {
    await LegacyFs.makeDirectoryAsync(modelDirectory(), { intermediates: true })
  } catch {
    // 同上:目录已存在时 makeDirectoryAsync 会抛,忽略即可。
  }
  const source = new File(uri)
  try {
    log.warn('[on-device] import source', uri, 'exists', source.exists, 'size', source.size)
  } catch (err) {
    log.warn('[on-device] import source probe failed', errorMessageOr(err, err))
  }
  const hasBytes = (): boolean => {
    const bytes = getModelBytes(spec)
    return typeof bytes === 'number' && bytes > 0
  }
  const clearTarget = (): void => {
    try {
      const stale = new File(target)
      if (stale.exists) stale.delete()
    } catch {
      // 删不掉就交给下一次 copy;最终由 hasBytes 兜底判定失败。
    }
  }
  // 目标文件不能先 create 成空文件:File.copy 遇到已存在目标会抛
  // DestinationAlreadyExists,legacy copyAsync 则可能只留下 0 字节。
  clearTarget()
  try {
    ;(source as unknown as { copy: (to: File) => void }).copy(new File(target))
    if (hasBytes()) return true
  } catch (err) {
    log.warn('[on-device] File.copy failed', errorMessageOr(err, err))
  }
  clearTarget()
  try {
    await LegacyFs.copyAsync({ from: uri, to: target })
    if (hasBytes()) return true
  } catch (err) {
    log.warn('[on-device] copyAsync failed', errorMessageOr(err, err))
  }
  clearTarget()
  return false
}

export async function deleteModelFile(
  spec: OnDeviceModelSpec = DEFAULT_ON_DEVICE_MODEL,
): Promise<void> {
  try {
    new File(modelFilePath(spec)).delete()
    return
  } catch {
    // 新 API 不可用,退到 legacy 删除。
  }
  try {
    await LegacyFs.deleteAsync(modelFilePath(spec), { idempotent: true })
  } catch {
    // 删除失败不影响后续重新下载。
  }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
