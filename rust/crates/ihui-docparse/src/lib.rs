// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 文档解析 worker 核心：xlsx / docx → 结构化 JSON。
//!
//! 契约固定，便于 Node 侧旁路适配：
//! - xlsx: `{"kind":"xlsx","sheets":[{"name","rows"}],"truncated","cells"}`
//! - docx: `{"kind":"docx","text","truncated"}`
//! - 错误一律返回 `Err(String)`，CLI 退出码 2，不输出半成品 JSON。

use std::fs::File;
use std::io::Read;
use std::path::Path;

use calamine::{open_workbook_auto, Data, Reader};
use quick_xml::events::Event;
use quick_xml::Reader as XmlReader;
use serde_json::{json, Value};
use zip::ZipArchive;

/// 默认单元格上限，防止超大表把 JSON 撑爆。
pub const DEFAULT_MAX_CELLS: usize = 200_000;
/// 默认文本上限（字符）。
pub const DEFAULT_MAX_TEXT_CHARS: usize = 8_000_000;

fn cell_value(cell: &Data) -> Value {
    match cell {
        Data::Empty => Value::Null,
        Data::String(s) => Value::String(s.clone()),
        Data::Float(f) => {
            if f.fract() == 0.0 && *f >= i64::MIN as f64 && *f <= i64::MAX as f64 {
                json!(*f as i64)
            } else {
                json!(*f)
            }
        }
        Data::Int(i) => json!(*i),
        Data::Bool(b) => json!(*b),
        Data::DateTime(dt) => json!(dt.as_f64()),
        Data::DateTimeIso(s) => json!(s),
        Data::DurationIso(s) => json!(s),
        Data::Error(e) => json!(format!("{e:?}")),
    }
}

/// 解析 xlsx/xlsm/xls；超限截断并置 `truncated=true`。
pub fn parse_xlsx(path: &Path, max_cells: usize) -> Result<Value, String> {
    let mut workbook =
        open_workbook_auto(path).map_err(|e| format!("打开表格失败（{}）: {e}", path.display()))?;
    let names = workbook.sheet_names().to_vec();
    let mut sheets = Vec::new();
    let mut cells = 0usize;
    let mut truncated = false;

    for name in names {
        let range = workbook
            .worksheet_range(&name)
            .map_err(|e| format!("读取工作表 {name} 失败: {e}"))?;
        let mut rows: Vec<Value> = Vec::new();
        'rows: for row in range.rows() {
            let mut values = Vec::with_capacity(row.len());
            for cell in row {
                if cells >= max_cells {
                    truncated = true;
                    break 'rows;
                }
                cells += 1;
                values.push(cell_value(cell));
            }
            rows.push(Value::Array(values));
        }
        sheets.push(json!({"name": name, "rows": rows}));
        if truncated {
            break;
        }
    }

    Ok(json!({
        "kind": "xlsx",
        "sheets": sheets,
        "truncated": truncated,
        "cells": cells,
    }))
}

/// 解析 docx：按 `w:p` 分段，抽取 `w:t` 文本。
pub fn parse_docx(path: &Path, max_chars: usize) -> Result<Value, String> {
    let file = File::open(path).map_err(|e| format!("打开文档失败（{}）: {e}", path.display()))?;
    let mut archive = ZipArchive::new(file).map_err(|e| format!("不是有效 docx：{e}"))?;
    let mut xml = String::new();
    archive
        .by_name("word/document.xml")
        .map_err(|_| "docx 缺少 word/document.xml".to_string())?
        .read_to_string(&mut xml)
        .map_err(|e| format!("读取 document.xml 失败: {e}"))?;

    let mut reader = XmlReader::from_str(&xml);
    reader.trim_text(true);
    let mut in_text = false;
    let mut paragraph = String::new();
    let mut out = String::new();
    let mut truncated = false;

    loop {
        match reader.read_event() {
            Ok(Event::Start(e)) => {
                if e.local_name().as_ref() == b"t" {
                    in_text = true;
                }
            }
            Ok(Event::Text(e)) if in_text => {
                let text = e.unescape().map_err(|err| format!("XML 文本解码失败: {err}"))?;
                if !truncated {
                    for ch in text.chars() {
                        if out.chars().count() + paragraph.chars().count() >= max_chars {
                            truncated = true;
                            break;
                        }
                        paragraph.push(ch);
                    }
                }
            }
            Ok(Event::End(e)) => match e.local_name().as_ref() {
                b"t" => in_text = false,
                b"p" => {
                    out.push_str(&paragraph);
                    out.push('\n');
                    paragraph.clear();
                }
                _ => {}
            },
            Ok(Event::Eof) => break,
            Err(err) => return Err(format!("解析 document.xml 失败: {err}")),
            _ => {}
        }
    }
    if !paragraph.is_empty() {
        out.push_str(&paragraph);
        out.push('\n');
    }

    Ok(json!({
        "kind": "docx",
        "text": out,
        "truncated": truncated,
    }))
}

/// 解析 PDF：按页抽文字层；无文字层的扫描件返回空文本，由调用方决定是否 OCR。
pub fn parse_pdf(path: &Path, max_chars: usize) -> Result<Value, String> {
    let pages =
        pdf_extract::extract_text_by_pages(path).map_err(|e| format!("解析 PDF 失败: {e}"))?;
    let mut out: Vec<String> = Vec::with_capacity(pages.len());
    let mut used = 0usize;
    let mut truncated = false;

    for page in pages {
        let mut text = String::new();
        if !truncated {
            for ch in page.chars() {
                if used >= max_chars {
                    truncated = true;
                    break;
                }
                text.push(ch);
                used += 1;
            }
        }
        out.push(text);
    }

    let text = out.join("\n\n");
    Ok(json!({
        "kind": "pdf",
        "pages": out,
        "text": text,
        "truncated": truncated,
    }))
}

/// 按扩展名分派。
pub fn parse_path(
    path: &Path,
    max_cells: usize,
    max_chars: usize,
) -> Result<Value, String> {
    if !path.is_file() {
        return Err(format!("文件不存在: {}", path.display()));
    }
    let ext = path
        .extension()
        .and_then(|s| s.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    match ext.as_str() {
        "xlsx" | "xlsm" | "xls" => parse_xlsx(path, max_cells),
        "docx" => parse_docx(path, max_chars),
        "pdf" => parse_pdf(path, max_chars),
        other => Err(format!("不支持的文档类型: {other:?}")),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use zip::write::SimpleFileOptions;
    use zip::ZipWriter;

    fn fixture_dir(tag: &str) -> std::path::PathBuf {
        let dir = std::env::temp_dir().join(format!(
            "ihui-docparse-{tag}-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_millis()
        ));
        std::fs::create_dir_all(&dir).unwrap();
        dir
    }

    fn write_zip(path: &Path, entries: &[(&str, &str)]) {
        let file = File::create(path).unwrap();
        let mut zip = ZipWriter::new(file);
        let options = SimpleFileOptions::default();
        for (name, body) in entries {
            zip.start_file(*name, options).unwrap();
            zip.write_all(body.as_bytes()).unwrap();
        }
        zip.finish().unwrap();
    }

    fn minimal_xlsx(path: &Path) {
        let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
</Types>"#;
        let rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>"#;
        let workbook = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheets><sheet name="表1" sheetId="1" r:id="rId1"/></sheets>
</workbook>"#;
        let workbook_rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
</Relationships>"#;
        let shared_strings = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="2" uniqueCount="2">
<si><t>标题</t></si><si><t>第二行</t></si>
</sst>"#;
        let sheet = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<dimension ref="A1:B2"/>
<sheetData>
<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1"><v>42</v></c></row>
<row r="2"><c r="A2" t="s"><v>1</v></c><c r="B2"><v>3.5</v></c></row>
</sheetData>
</worksheet>"#;
        write_zip(
            path,
            &[
                ("[Content_Types].xml", content_types),
                ("_rels/.rels", rels),
                ("xl/workbook.xml", workbook),
                ("xl/_rels/workbook.xml.rels", workbook_rels),
                ("xl/sharedStrings.xml", shared_strings),
                ("xl/worksheets/sheet1.xml", sheet),
            ],
        );
    }

    fn minimal_docx(path: &Path) {
        let content_types = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
</Types>"#;
        let rels = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>"#;
        let document = r#"<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:body>
<w:p><w:r><w:t>第一段</w:t></w:r><w:r><w:t>继续</w:t></w:r></w:p>
<w:p><w:r><w:t>第二段</w:t></w:r></w:p>
</w:body>
</w:document>"#;
        write_zip(
            path,
            &[
                ("[Content_Types].xml", content_types),
                ("_rels/.rels", rels),
                ("word/document.xml", document),
            ],
        );
    }

    fn minimal_pdf(path: &Path) {
        let content = "BT /F1 12 Tf 72 720 Td (Hello PDF) Tj ET";
        let objects = [
            "<< /Type /Catalog /Pages 2 0 R >>".to_string(),
            "<< /Type /Pages /Kids [3 0 R] /Count 1 >>".to_string(),
            "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R \
             /Resources << /Font << /F1 5 0 R >> >> >>"
                .to_string(),
            format!("<< /Length {} >>\nstream\n{}\nendstream", content.len(), content),
            "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_string(),
        ];

        let mut out = String::from("%PDF-1.4\n");
        let mut offsets = vec![0usize];
        for (index, object) in objects.iter().enumerate() {
            offsets.push(out.len());
            out.push_str(&format!("{} 0 obj\n{}\nendobj\n", index + 1, object));
        }
        let xref_pos = out.len();
        out.push_str(&format!("xref\n0 {}\n", objects.len() + 1));
        out.push_str("0000000000 65535 f \n");
        for offset in offsets.iter().skip(1) {
            out.push_str(&format!("{offset:010} 00000 n \n"));
        }
        out.push_str(&format!(
            "trailer\n<< /Size {} /Root 1 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n",
            objects.len() + 1
        ));
        std::fs::write(path, out).unwrap();
    }

    #[test]
    fn parses_xlsx_cells() {
        let dir = fixture_dir("xlsx");
        let path = dir.join("sample.xlsx");
        minimal_xlsx(&path);
        let out = parse_xlsx(&path, DEFAULT_MAX_CELLS).expect("xlsx");
        assert_eq!(out["kind"], "xlsx");
        assert_eq!(out["sheets"][0]["name"], "表1");
        assert_eq!(out["sheets"][0]["rows"][0][0], "标题");
        assert_eq!(out["sheets"][0]["rows"][0][1], 42);
        assert_eq!(out["sheets"][0]["rows"][1][1], 3.5);
        assert_eq!(out["truncated"], false);
    }

    #[test]
    fn truncates_xlsx_at_limit() {
        let dir = fixture_dir("xlsx-limit");
        let path = dir.join("sample.xlsx");
        minimal_xlsx(&path);
        let out = parse_xlsx(&path, 2).expect("xlsx");
        assert_eq!(out["cells"], 2);
        assert_eq!(out["truncated"], true);
    }

    #[test]
    fn parses_docx_paragraphs() {
        let dir = fixture_dir("docx");
        let path = dir.join("sample.docx");
        minimal_docx(&path);
        let out = parse_docx(&path, DEFAULT_MAX_TEXT_CHARS).expect("docx");
        assert_eq!(out["kind"], "docx");
        assert_eq!(out["text"], "第一段继续\n第二段\n");
    }

    #[test]
    fn parses_pdf_pages() {
        let dir = fixture_dir("pdf");
        let path = dir.join("sample.pdf");
        minimal_pdf(&path);
        let out = parse_pdf(&path, DEFAULT_MAX_TEXT_CHARS).expect("pdf");
        assert_eq!(out["kind"], "pdf");
        assert_eq!(out["pages"].as_array().unwrap().len(), 1);
        assert!(out["text"]
            .as_str()
            .unwrap()
            .contains("Hello PDF"), "text={}", out["text"]);
        assert_eq!(out["truncated"], false);
    }

    #[test]
    fn truncates_pdf_text() {
        let dir = fixture_dir("pdf-limit");
        let path = dir.join("sample.pdf");
        minimal_pdf(&path);
        let out = parse_pdf(&path, 5).expect("pdf");
        assert_eq!(out["truncated"], true);
        assert!(out["text"].as_str().unwrap().chars().count() <= 5);
    }

    #[test]
    fn unknown_extension_is_error() {
        let dir = fixture_dir("unknown");
        let path = dir.join("a.txt");
        std::fs::write(&path, b"x").unwrap();
        let err = parse_path(&path, DEFAULT_MAX_CELLS, DEFAULT_MAX_TEXT_CHARS).unwrap_err();
        assert!(err.contains("不支持"), "err={err}");
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
