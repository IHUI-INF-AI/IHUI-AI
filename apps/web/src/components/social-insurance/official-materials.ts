// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * 官方代办参保材料：选文件校验 + 上传接口（个人/单位两个面板共用一份实现）。
 *
 * 官方网上申报要求上传的参保材料走同一上传接口 `POST {apiBase}/jobs/:id/material`；
 * 上限、格式与大小校验只在这里写一次，面板只负责选文件与提示文案。
 */
import { fetchApi } from '@/lib/api'
import { fileExtOf } from '@ihui/shared/utils'

export const OFFICIAL_MATERIAL_EXTS = ['pdf', 'png', 'jpg', 'jpeg']
export const OFFICIAL_MATERIAL_MAX_BYTES = 10 * 1024 * 1024

export type OfficialMaterialCheck =
  { ok: true } | { ok: false; code: 'count' } | { ok: false; code: 'format' | 'size'; name: string }

/** 校验所选参保材料：份数不超上限、只收 PDF/PNG/JPG、单份不超 10MB。 */
export function checkOfficialMaterialFiles(files: File[], max: number): OfficialMaterialCheck {
  if (files.length > max) return { ok: false, code: 'count' }
  for (const file of files) {
    const ext = fileExtOf(file.name)
    if (!OFFICIAL_MATERIAL_EXTS.includes(ext)) return { ok: false, code: 'format', name: file.name }
    if (file.size > OFFICIAL_MATERIAL_MAX_BYTES) return { ok: false, code: 'size', name: file.name }
  }
  return { ok: true }
}

/**
 * 挑出任务还没挂载过的所选参保材料（按文件名比对）。
 * 任务建好时系统会自动生成一份申请材料，不能因为“已有材料”就把用户自选的材料挡掉；
 * 登录续办重放时，已经上传过的同名文件会被滤掉，不重复上传。
 */
export function pendingOfficialMaterials(
  existing: readonly { name?: string | null }[] | null | undefined,
  files: readonly File[],
): File[] {
  const names = new Set((existing ?? []).map((item) => (item.name ?? '').trim()))
  return files.filter((file) => !names.has(file.name.trim()))
}

/** 逐份上传参保材料；失败时抛出带可读原因的 Error。 */
export async function uploadOfficialJobMaterials(
  apiBase: string,
  jobId: string,
  files: File[],
  uploadFailText: (name: string) => string,
): Promise<void> {
  for (const file of files) {
    const formData = new FormData()
    formData.append('file', file, file.name)
    const res = await fetchApi<{ material: { name: string } }>(
      `${apiBase}/jobs/${jobId}/material`,
      {
        method: 'POST',
        body: formData,
        timeoutMs: 60_000,
      },
    )
    if (!res.success) throw new Error(res.error ?? uploadFailText(file.name))
  }
}
