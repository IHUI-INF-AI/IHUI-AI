import JSZip from 'jszip'
import type { XlsxPatchResult } from './xlsx-revision'

export interface XlsxCellComment {
  readonly sheet: string
  /** 单元格引用，如 A1。 */
  readonly ref: string
  readonly text: string
}

const COMMENTS_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/comments'
const VML_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/vmlDrawing'
const COMMENTS_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.comments+xml'
const VML_CONTENT_TYPE = 'application/vnd.openxmlformats-officedocument.vmlDrawing'

function normalizePath(path: string): string {
  const parts: string[] = []
  for (const part of path.split('/')) {
    if (!part || part === '.') continue
    if (part === '..') parts.pop()
    else parts.push(part)
  }
  return parts.join('/')
}

function resolveTarget(sourceDir: string, target: string): string {
  return target.startsWith('/')
    ? normalizePath(target.slice(1))
    : normalizePath(`${sourceDir}/${target}`)
}

function relsMap(xml: string): Map<string, string> {
  const map = new Map<string, string>()
  for (const match of xml.matchAll(/<Relationship\b[^>]*>/g)) {
    const tag = match[0]
    const id = /\bId="([^"]+)"/.exec(tag)?.[1]
    const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]
    if (id && target) map.set(id, target.replace(/&amp;/g, '&'))
  }
  return map
}

async function sheetPathsOf(zip: JSZip): Promise<Map<string, string> | null> {
  const workbookFile = zip.file('xl/workbook.xml')
  const relsFile = zip.file('xl/_rels/workbook.xml.rels')
  if (!workbookFile || !relsFile) return null
  const workbookXml = await workbookFile.async('string')
  const rels = relsMap(await relsFile.async('string'))
  const map = new Map<string, string>()
  let index = 0
  for (const match of workbookXml.matchAll(/<sheet\b[^>]*>/g)) {
    index += 1
    const tag = match[0]
    const name = /\bname="([^"]+)"/.exec(tag)?.[1]?.replace(/&amp;/g, '&')
    const rid = /\br:id="([^"]+)"/.exec(tag)?.[1]
    const target = (rid ? rels.get(rid) : undefined) ?? `worksheets/sheet${index}.xml`
    const path = resolveTarget('xl', target)
    if (name && zip.file(path)) map.set(name, path)
  }
  return map.size > 0 ? map : null
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

function nextCommentsPath(zip: JSZip): string {
  let max = 0
  for (const name of Object.keys(zip.files)) {
    const match = /^xl\/comments(\d+)\.xml$/.exec(name)
    if (match) max = Math.max(max, Number(match[1]))
  }
  return `xl/comments${max + 1}.xml`
}

function nextRid(relsXml: string): string {
  let max = 0
  for (const match of relsXml.matchAll(/\bId="rId(\d+)"/g)) {
    max = Math.max(max, Number(match[1]))
  }
  return `rId${max + 1}`
}

function sheetRelsPath(sheetPath: string): string {
  const slash = sheetPath.lastIndexOf('/')
  const dir = sheetPath.slice(0, slash)
  const base = sheetPath.slice(slash + 1)
  return `${dir}/_rels/${base}.rels`
}

function parseRef(ref: string): { row: number; col: number } | null {
  const match = /^([A-Z]{1,3})([1-9]\d*)$/.exec(ref.trim().toUpperCase())
  if (!match) return null
  let col = 0
  for (const char of match[1]!) col = col * 26 + (char.charCodeAt(0) - 64)
  const row = Number(match[2])
  if (!Number.isFinite(row) || row < 1) return null
  return { row: row - 1, col: col - 1 }
}

function buildVmlXml(comments: readonly XlsxCellComment[]): string {
  const shapes = comments
    .map((comment, index) => {
      const pos = parseRef(comment.ref)
      if (!pos) return ''
      const shapeId = `_x0000_s${1025 + index}`
      return `<v:shape id="${shapeId}" type="#_x0000_t202" style="position:absolute;margin-left:60pt;margin-top:${pos.row * 20}pt;width:120pt;height:60pt;z-index:${index + 1};visibility:hidden" fillcolor="#ffffe1"><v:fill color2="#ffffe1"/><v:shadow on="t" color="black" obscured="t"/><v:path o:connecttype="none"/><v:textbox style="mso-direction-alt:auto"><div style="text-align:left"></div></v:textbox><x:ClientData ObjectType="Note"><x:MoveWithCells/><x:SizeWithCells/><x:Anchor>${pos.col},${pos.row},${pos.col + 1},${pos.row + 1},${pos.col + 3},${pos.row + 5},4,1</x:Anchor><x:AutoFill>False</x:AutoFill><x:Row>${pos.row}</x:Row><x:Column>${pos.col}</x:Column></x:ClientData></v:shape>`
    })
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xml xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><v:shapetype id="_x0000_t202" coordsize="21600,21600" o:spt="202" path="m,l,21600r21600,l21600,xe"><v:stroke joinstyle="miter"/><v:path gradientshapeok="t" o:connecttype="rect"/></v:shapetype>${shapes}</xml>`
}

function buildCommentsXml(comments: readonly XlsxCellComment[]): string {
  const items = comments
    .map((comment) => {
      const text = escapeXml(comment.text)
      return `<comment ref="${escapeXml(comment.ref)}" authorId="0"><text><r><t xml:space="preserve">${text}</t></r></text></comment>`
    })
    .join('')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><authors><author>智汇AI</author></authors><commentList>${items}</commentList></comments>`
}

/**
 * 将指定工作表的单元格批注整体写入 XLSX（每张表用独立 commentsN.xml 部件）。
 * 传入同一工作表的全部批注；未出现在入参中的工作表保持原有批注不变。
 */
export async function patchXlsxComments(
  bytes: ArrayBuffer | Uint8Array,
  comments: readonly XlsxCellComment[],
): Promise<XlsxPatchResult> {
  const zip = await JSZip.loadAsync(bytes)
  const sheetPaths = await sheetPathsOf(zip)
  if (!sheetPaths) return { bytes: null, reason: 'no-workbook' }
  const bySheet = new Map<string, XlsxCellComment[]>()
  for (const comment of comments) {
    const ref = comment.ref.trim().toUpperCase()
    const text = comment.text.trim()
    if (!/^[A-Z]{1,3}[1-9]\d*$/.test(ref) || !text) return { bytes: null, reason: 'invalid-cell' }
    const list = bySheet.get(comment.sheet) ?? []
    if (list.some((item) => item.ref === ref)) return { bytes: null, reason: 'duplicate-cell' }
    list.push({ ...comment, ref, text })
    bySheet.set(comment.sheet, list)
  }
  if (bySheet.size === 0) {
    for (const sheetPath of sheetPaths.values()) {
      const relsPath = sheetRelsPath(sheetPath)
      const relsFile = zip.file(relsPath)
      if (relsFile) {
        let relsXml = await relsFile.async('string')
        relsXml = relsXml.replace(
          /<Relationship\b[^>]*Type="(?:[^"]*\/comments|[^"]*\/vmlDrawing)"[^>]*\/>/g,
          '',
        )
        zip.file(relsPath, relsXml)
      }
      const sheetFile = zip.file(sheetPath)
      if (sheetFile) {
        let sheetXml = await sheetFile.async('string')
        sheetXml = sheetXml.replace(/<legacyDrawing\b[^>]*\/>/g, '')
        zip.file(sheetPath, sheetXml)
      }
    }
    for (const name of Object.keys(zip.files)) {
      if (
        /^xl\/comments\d+\.xml$/.test(name) ||
        /^xl\/drawings\/commentsDrawing\d+\.vml$/.test(name)
      ) {
        zip.remove(name)
      }
    }
    const typesFile = zip.file('[Content_Types].xml')
    if (typesFile) {
      let typesXml = await typesFile.async('string')
      typesXml = typesXml.replace(/<Override\b[^>]*PartName="\/xl\/comments\d+\.xml"[^>]*\/>/g, '')
      zip.file('[Content_Types].xml', typesXml)
    }
    return { bytes: await zip.generateAsync({ type: 'uint8array' }), reason: undefined }
  }
  for (const sheetName of bySheet.keys()) {
    if (!sheetPaths.has(sheetName)) return { bytes: null, reason: 'no-sheet' }
  }
  let typesFile = zip.file('[Content_Types].xml')
  if (!typesFile) return { bytes: null, reason: 'no-workbook' }
  let typesXml = await typesFile.async('string')
  for (const [sheetName, list] of bySheet) {
    const sheetPath = sheetPaths.get(sheetName)!
    const commentsPath = nextCommentsPath(zip)
    zip.file(commentsPath, buildCommentsXml(list))
    const partName = `/${commentsPath}`
    if (!typesXml.includes(partName)) {
      typesXml = typesXml.replace(
        '</Types>',
        `<Override PartName="${partName}" ContentType="${COMMENTS_CONTENT_TYPE}"/></Types>`,
      )
    }
    const relsPath = sheetRelsPath(sheetPath)
    const relsFile = zip.file(relsPath)
    let relsXml = relsFile
      ? await relsFile.async('string')
      : `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>`
    const target = `../${commentsPath.replace(/^xl\//, '')}`
    const existing = [...relsXml.matchAll(/<Relationship\b[^>]*>/g)].find((match) =>
      match[0].includes(`Type="${COMMENTS_REL_TYPE}"`),
    )
    let commentsRid = ''
    if (existing?.[0]) {
      commentsRid = /\bId="([^"]+)"/.exec(existing[0])?.[1] ?? ''
      const oldTarget = /\bTarget="([^"]+)"/.exec(existing[0])?.[1]?.replace(/&amp;/g, '&')
      if (oldTarget) {
        const oldPath = resolveTarget(sheetPath.slice(0, sheetPath.lastIndexOf('/')), oldTarget)
        zip.remove(oldPath)
      }
      relsXml = relsXml.replace(
        existing[0],
        `<Relationship Id="${commentsRid}" Type="${COMMENTS_REL_TYPE}" Target="${target}"/>`,
      )
    } else {
      commentsRid = nextRid(relsXml)
      relsXml = relsXml.replace(
        '</Relationships>',
        `<Relationship Id="${commentsRid}" Type="${COMMENTS_REL_TYPE}" Target="${target}"/></Relationships>`,
      )
    }
    const vmlPath = `xl/drawings/${commentsPath.replace(/^xl\/comments/, 'commentsDrawing').replace(/\.xml$/, '.vml')}`
    zip.file(vmlPath, buildVmlXml(list))
    if (!typesXml.includes('Extension="vml"')) {
      typesXml = typesXml.replace(
        '</Types>',
        `<Default Extension="vml" ContentType="${VML_CONTENT_TYPE}"/></Types>`,
      )
    }
    const existingVml = [...relsXml.matchAll(/<Relationship\b[^>]*>/g)].find((match) =>
      match[0].includes(`Type="${VML_REL_TYPE}"`),
    )
    const vmlTarget = `../${vmlPath.replace(/^xl\//, '')}`
    let vmlRid = ''
    if (existingVml?.[0]) {
      vmlRid = /\bId="([^"]+)"/.exec(existingVml[0])?.[1] ?? ''
      const oldTarget = /\bTarget="([^"]+)"/.exec(existingVml[0])?.[1]?.replace(/&amp;/g, '&')
      if (oldTarget) {
        const oldPath = resolveTarget(sheetPath.slice(0, sheetPath.lastIndexOf('/')), oldTarget)
        zip.remove(oldPath)
      }
      relsXml = relsXml.replace(
        existingVml[0],
        `<Relationship Id="${vmlRid}" Type="${VML_REL_TYPE}" Target="${vmlTarget}"/>`,
      )
    } else {
      vmlRid = nextRid(relsXml)
      relsXml = relsXml.replace(
        '</Relationships>',
        `<Relationship Id="${vmlRid}" Type="${VML_REL_TYPE}" Target="${vmlTarget}"/></Relationships>`,
      )
    }
    zip.file(relsPath, relsXml)
    const sheetFile = zip.file(sheetPath)
    if (sheetFile) {
      let sheetXml = await sheetFile.async('string')
      if (!sheetXml.includes('<legacyDrawing')) {
        sheetXml = sheetXml.replace('</worksheet>', `<legacyDrawing r:id="${vmlRid}"/></worksheet>`)
        zip.file(sheetPath, sheetXml)
      }
    }
  }
  zip.file('[Content_Types].xml', typesXml)
  return { bytes: await zip.generateAsync({ type: 'uint8array' }), reason: undefined }
}

/** 读取 XLSX 中已有批注，按工作表返回。 */
export async function readXlsxComments(
  bytes: ArrayBuffer | Uint8Array,
): Promise<XlsxCellComment[]> {
  const zip = await JSZip.loadAsync(bytes)
  const sheetPaths = await sheetPathsOf(zip)
  if (!sheetPaths) return []
  const result: XlsxCellComment[] = []
  for (const [sheetName, sheetPath] of sheetPaths) {
    const relsFile = zip.file(sheetRelsPath(sheetPath))
    if (!relsFile) continue
    const relsXml = await relsFile.async('string')
    for (const match of relsXml.matchAll(/<Relationship\b[^>]*>/g)) {
      const tag = match[0]
      if (!tag.includes(`Type="${COMMENTS_REL_TYPE}"`)) continue
      const target = /\bTarget="([^"]+)"/.exec(tag)?.[1]?.replace(/&amp;/g, '&')
      if (!target) continue
      const path = resolveTarget(sheetPath.slice(0, sheetPath.lastIndexOf('/')), target)
      const file = zip.file(path)
      if (!file) continue
      const xml = await file.async('string')
      for (const commentMatch of xml.matchAll(
        /<comment\b[^>]*ref="([^"]+)"[^>]*>([\s\S]*?)<\/comment>/g,
      )) {
        const ref = commentMatch[1]!
        const inner = commentMatch[2]!
        const text = [...inner.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)]
          .map((item) =>
            item[1]!
              .replace(/&lt;/g, '<')
              .replace(/&gt;/g, '>')
              .replace(/&quot;/g, '"')
              .replace(/&apos;/g, "'")
              .replace(/&amp;/g, '&'),
          )
          .join('')
        result.push({ sheet: sheetName, ref, text })
      }
    }
  }
  return result
}
