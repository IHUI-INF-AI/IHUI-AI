// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

/**
 * XLSX 字体包补丁单源：SheetJS / ExcelJS 新建工作簿时，即使已有单元格改成了项目字体，
 * 工作簿默认样式表 fonts 与主题 major/minor 仍可能保留 Calibri/Cambria/宋体，空单元格或
 * 新建内容会落回系统字体。这里只改字体槽，保留单元格数据、公式与数字格式。
 */
import { HARMONY_EXCEL_FONT_NAME } from "./excel-font.js";
import { unzipOfficeBuffer, zipOfficeEntries } from "./office-zip.js";

export function applyHarmonyXlsxFontPackage(input: Buffer): Buffer | null {
  const entries = unzipOfficeBuffer(input);
  if (!entries) return null;
  const styles = entries.get("xl/styles.xml");
  if (styles) {
    const xml = styles.toString("utf8");
    const patched = xml.replace(/(<fonts\b[^>]*>[\s\S]*?<\/fonts>)/, (block) =>
      block.replace(
        /<name\b[^>]*\bval="[^"]*"[^>]*\/>/g,
        `<name val="${HARMONY_EXCEL_FONT_NAME}"/>`,
      ),
    );
    if (patched !== xml)
      entries.set("xl/styles.xml", Buffer.from(patched, "utf8"));
  }
  for (const [name, data] of entries) {
    if (!/^xl\/theme\/theme\d+\.xml$/.test(name)) continue;
    const xml = data.toString("utf8");
    const patched = xml
      .replace(
        /<a:(latin|ea|cs)\b[^>]*\/>/g,
        `<a:$1 typeface="${HARMONY_EXCEL_FONT_NAME}"/>`,
      )
      .replace(
        /<a:font\b([^>]*\bscript="(?:Hans|Hant)"[^>]*)\/>/g,
        (_match, attrs: string) => {
          const script = /\bscript="(Hans|Hant)"/.exec(attrs)?.[1] ?? "Hans";
          return `<a:font script="${script}" typeface="${HARMONY_EXCEL_FONT_NAME}"/>`;
        },
      );
    if (patched !== xml) entries.set(name, Buffer.from(patched, "utf8"));
  }
  return zipOfficeEntries(
    [...entries.entries()].map(([name, data]) => ({ name, data })),
  );
}
