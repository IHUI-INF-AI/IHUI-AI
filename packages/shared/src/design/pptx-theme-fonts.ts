/** OOXML 演示文稿主题默认字体统一为 HarmonyOS Sans SC 的单一实现。 */
export const HARMONY_PPTX_THEME_FONT = 'HarmonyOS Sans SC'

const THEME_FONT_BLOCK_RE = /<a:(majorFont|minorFont)>[\s\S]*?<\/a:\1>/g

function patchFontBlock(block: string): string {
  let patched = block
  for (const slot of ['latin', 'ea', 'cs']) {
    const slotRe = new RegExp(`<a:${slot}\\b[^>]*/>`)
    patched = patched.replace(slotRe, `<a:${slot} typeface="${HARMONY_PPTX_THEME_FONT}"/>`)
  }
  for (const script of ['Hans', 'Hant']) {
    const scriptRe = new RegExp(`<a:font\\b[^>]*\\bscript="${script}"[^>]*/>`)
    patched = patched.replace(
      scriptRe,
      `<a:font script="${script}" typeface="${HARMONY_PPTX_THEME_FONT}"/>`,
    )
  }
  return patched
}

/** 只改主题的 major/minor 默认字体槽，保留其它语言脚本兜底与配色配置。 */
export function patchHarmonyPptxThemeXml(xml: string): string {
  return xml.replace(THEME_FONT_BLOCK_RE, (block) => patchFontBlock(block))
}

/**
 * 生成新 PPTX 后统一主题字体：让用户在 PowerPoint/WPS 里继续新增文字时也默认 HarmonyOS，
 * 而不是落回模板自带的 Calibri / 宋体 / 等线。编辑既有演示文稿不调用本函数（保留原文格式）。
 */
export async function applyHarmonyPptxThemeFont(input: Uint8Array): Promise<Uint8Array> {
  const { default: JSZipImpl } = await import('jszip')
  const zip = await JSZipImpl.loadAsync(input)
  const themeNames = Object.keys(zip.files).filter((name) =>
    /^ppt\/theme\/theme\d+\.xml$/.test(name),
  )
  for (const name of themeNames) {
    const file = zip.file(name)
    if (!file) continue
    zip.file(name, patchHarmonyPptxThemeXml(await file.async('string')))
  }
  return zip.generateAsync({ type: 'uint8array' })
}
