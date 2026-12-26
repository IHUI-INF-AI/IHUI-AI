// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

/**
 * 上传目录的**单一真相源**(2026-12-03 立)。
 *
 * 为什么必须收口:此前全仓对 `UPLOAD_DIR` 有**两种互不兼容的解释**——
 *   `server.ts` / `chunked-upload.ts` / `cleanup-service.ts` / `ai-image-edit.ts`
 *   把它当 **uploads 根**(再拼 `public`);
 *   而 `routes/files.ts` 把它当 **public 目录本身**。
 * 部署时只要设了 `UPLOAD_DIR=/data/uploads`,文件就写到 `/data/uploads/<id>`,
 * 静态白名单却只暴露 `/data/uploads/public` ⇒ 上传成功、访问 404。
 * 本机不设该变量时靠 `process.cwd()` 兜底,而进程工作目录随启动方式变化
 * (仓库根 vs apps/api),于是产物分裂到两份 uploads,历史文件随机"失联"。
 *
 * 本文件的语义约定(唯一一种,别再各写一份):
 *   `UPLOAD_DIR` = **uploads 根**,其下有 `public`(对外静态)、`private`(需鉴权)、`chunks`。
 *   未设置时回落到 `<cwd>/uploads`,与历史行为一致,不算回归。
 *
 * 注意:这里不猜仓库根。`import.meta.url` 推导在 tsx/打包两种形态下不一致,
 * 猜错会把文件写到代码目录里;宁可要求部署侧显式给绝对路径(见 .env 与 .env.example)。
 */
import { existsSync } from 'node:fs'
import { basename, join, resolve, sep } from 'node:path'

/** uploads 根目录(UPLOAD_DIR 的语义就是这个,不是 public 目录) */
export function uploadsRoot(): string {
  const configured = process.env['UPLOAD_DIR']
  if (configured && configured.trim() !== '') return resolve(configured.trim())
  return join(process.cwd(), 'uploads')
}

/** 对外静态白名单目录:`server.ts` 只挂这一个,URL 前缀固定 `/uploads/*` */
export function publicUploadsDir(): string {
  return join(uploadsRoot(), 'public')
}

/** 私有目录(工作区文件/文档内嵌资产/版本),绝不对外静态暴露 */
export function privateUploadsDir(): string {
  return join(uploadsRoot(), 'private')
}

/**
 * 把公开上传 URL(相对 `/uploads/<name>` 或任意域名下的同路径)还原成本地
 * `uploads/public` 内的磁盘路径;非该前缀、目录穿越或非法编码一律返回 null。
 * 供服务端内部消费上传图片时直读本地文件,避免绕公网 CDN 取图(开发机与
 * CDN 异机时必然 404)。
 */
export function publicUploadPathForUrl(url: string): string | null {
  if (!url) return null
  let pathname: string
  try {
    if (url.startsWith('/')) {
      pathname = new URL(url, 'http://local').pathname
    } else if (/^https?:\/\//i.test(url)) {
      pathname = new URL(url).pathname
    } else {
      return null
    }
  } catch {
    return null
  }
  if (!pathname.startsWith('/uploads/')) return null
  let rel: string
  try {
    rel = decodeURIComponent(pathname.slice('/uploads/'.length))
  } catch {
    return null
  }
  if (!rel || rel.includes('\0')) return null
  const root = resolve(publicUploadsDir())
  const full = resolve(root, rel)
  if (full === root || !full.startsWith(root + sep)) return null
  return full
}

/**
 * 按上传 URL(`/uploads/<name>` 或任意域名同路径)定位真实落盘文件:
 * 先查公开目录,再按 basename 查私有目录(上传表单/旧记录可能落私有目录)。
 * 仅允许 `/uploads/` 前缀,绝不接受任意本机路径;未命中返回 null。
 * 供文件路由与画布 read_file 动作共用,禁止各自再拼一份目录。
 */
export function resolveUploadedDiskPath(urlOrPath: string): string | null {
  const publicPath = publicUploadPathForUrl(urlOrPath)
  if (!publicPath) return null
  const candidates = [publicPath, join(privateUploadsDir(), basename(publicPath))]
  for (const candidate of candidates) {
    if (existsSync(candidate)) return candidate
  }
  return null
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
