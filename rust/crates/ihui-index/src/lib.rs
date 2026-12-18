// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 工作区全文索引内核（tantivy）。
//!
//! 设计边界：
//! - 只索引**文本类**工作区文件（代码/文档/配置），二进制（图片、音视频、压缩包）不碰；
//! - 单文件体积上限默认 2MiB，超限跳过并计数，不把大二进制读进内存；
//! - 增量判定用 `mtime_ms + size`，与桌面既有清单索引同口径；未变文件不重读；
//! - 中文用 1–3 元 ngram 分词（tantivy 默认空白分词对中文等于不可检索）；
//! - 索引目录是**派生数据**，可随时整目录删除重建，不承载任何业务真相。

use std::collections::{BTreeMap, HashMap};
use std::error::Error;
use std::fs;
use std::io::Read;
use std::path::{Component, Path, PathBuf};
use std::time::UNIX_EPOCH;

use serde::{Deserialize, Serialize};
use tantivy::collector::TopDocs;
use tantivy::query::QueryParser;
use tantivy::schema::{
    IndexRecordOption, Schema, TextFieldIndexing, TextOptions, Value, STORED, STRING,
};
use tantivy::tokenizer::NgramTokenizer;
use tantivy::{doc, Index, IndexWriter, TantivyDocument, Term};

pub type IndexResult<T> = Result<T, Box<dyn Error + Send + Sync>>;

const FIELD_PATH: &str = "path";
const FIELD_TITLE: &str = "title";
const FIELD_BODY: &str = "body";
const FIELD_PREVIEW: &str = "preview";
const FIELD_MTIME: &str = "mtime_ms";
const FIELD_SIZE: &str = "size";
const META_FILE: &str = ".ihui-index-meta.json";
const TOKENIZER_NAME: &str = "ngram";
const MAX_DEPTH: usize = 32;
const MAX_PREVIEW_CHARS: usize = 240;
const DEFAULT_MAX_FILE_BYTES: u64 = 2 * 1024 * 1024;
const DEFAULT_MAX_DOCS: usize = 200_000;
const WRITER_HEAP_BYTES: usize = 50_000_000;

/// 索引器可调的三个旋钮；默认值面向代码仓库，不面向数据仓。
#[derive(Debug, Clone)]
pub struct IndexOptions {
    pub max_file_bytes: u64,
    pub max_docs: usize,
    pub extensions: Vec<String>,
}

impl Default for IndexOptions {
    fn default() -> Self {
        Self {
            max_file_bytes: DEFAULT_MAX_FILE_BYTES,
            max_docs: DEFAULT_MAX_DOCS,
            extensions: default_extensions(),
        }
    }
}

/// 文本类扩展名白名单（小写，不带点）。刻意不含 `.env` / 密钥 / 数据库文件。
pub fn default_extensions() -> Vec<String> {
    [
        "md", "mdx", "txt", "rst", "adoc", "rs", "ts", "tsx", "js", "jsx", "mjs", "cjs", "py",
        "go", "java", "kt", "kts", "c", "h", "cc", "cpp", "hpp", "cs", "swift", "rb", "php",
        "lua", "sh", "bash", "zsh", "ps1", "bat", "cmd", "sql", "json", "jsonc", "yaml", "yml",
        "toml", "ini", "cfg", "conf", "xml", "html", "htm", "css", "scss", "sass", "less", "vue",
        "svelte", "graphql", "gql", "proto", "dockerfile", "gitignore", "editorconfig",
    ]
    .iter()
    .map(|s| s.to_string())
    .collect()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
struct Fingerprint {
    mtime_ms: u64,
    size: u64,
}

#[derive(Debug, Default, Serialize, Deserialize)]
struct IndexMeta {
    version: u32,
    files: HashMap<String, Fingerprint>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
pub struct IndexOutcome {
    pub root: String,
    pub index_dir: String,
    pub added: usize,
    pub updated: usize,
    pub removed: usize,
    pub unchanged: usize,
    pub skipped_large: usize,
    pub skipped_binary: usize,
    pub skipped_unsupported: usize,
    pub skipped_errors: usize,
    pub total_docs: u64,
    pub truncated: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchHit {
    pub path: String,
    pub title: String,
    pub score: f32,
    pub preview: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SearchReply {
    pub query: String,
    pub limit: usize,
    pub total_docs: u64,
    pub hits: Vec<SearchHit>,
}

struct Candidate {
    rel: String,
    abs: PathBuf,
    size: u64,
    mtime_ms: u64,
}

struct Collected {
    candidates: Vec<Candidate>,
    skipped_large: usize,
    skipped_unsupported: usize,
    truncated: bool,
}

fn schema() -> Schema {
    let mut builder = Schema::builder();
    builder.add_text_field(FIELD_PATH, STRING | STORED);
    builder.add_text_field(FIELD_TITLE, STRING | STORED);
    builder.add_u64_field(FIELD_MTIME, tantivy::schema::INDEXED | STORED);
    builder.add_u64_field(FIELD_SIZE, tantivy::schema::INDEXED | STORED);
    let body_indexing = TextFieldIndexing::default()
        .set_tokenizer(TOKENIZER_NAME)
        .set_index_option(IndexRecordOption::WithFreqsAndPositions);
    builder.add_text_field(
        FIELD_BODY,
        TextOptions::default().set_indexing_options(body_indexing),
    );
    builder.add_text_field(FIELD_PREVIEW, STORED);
    builder.build()
}

fn register_tokenizer(index: &Index) -> IndexResult<()> {
    let tokenizer = NgramTokenizer::new(1, 3, false)?;
    index.tokenizers().register(TOKENIZER_NAME, tokenizer);
    Ok(())
}

fn open_or_create(index_dir: &Path) -> IndexResult<Index> {
    let schema = schema();
    if index_dir.join("meta.json").is_file() {
        let index = Index::open_in_dir(index_dir)?;
        register_tokenizer(&index)?;
        return Ok(index);
    }
    fs::create_dir_all(index_dir)?;
    let index = Index::create_in_dir(index_dir, schema)?;
    register_tokenizer(&index)?;
    Ok(index)
}

fn load_meta(index_dir: &Path) -> IndexMeta {
    let path = index_dir.join(META_FILE);
    match fs::read(&path) {
        Ok(bytes) => serde_json::from_slice::<IndexMeta>(&bytes).unwrap_or_else(|_| IndexMeta {
            version: 1,
            files: HashMap::new(),
        }),
        Err(_) => IndexMeta {
            version: 1,
            files: HashMap::new(),
        },
    }
}

fn save_meta(index_dir: &Path, meta: &IndexMeta) -> IndexResult<()> {
    let bytes = serde_json::to_vec(meta)?;
    fs::write(index_dir.join(META_FILE), bytes)?;
    Ok(())
}

fn to_rel(root: &Path, path: &Path) -> Option<String> {
    let rel = path.strip_prefix(root).ok()?;
    let mut parts: Vec<String> = Vec::new();
    for component in rel.components() {
        match component {
            Component::Normal(part) => parts.push(part.to_string_lossy().into_owned()),
            Component::CurDir => {}
            _ => return None,
        }
    }
    if parts.is_empty() {
        None
    } else {
        Some(parts.join("/"))
    }
}

fn skip_dir_name(name: &str) -> bool {
    matches!(
        name.to_ascii_lowercase().as_str(),
        ".git" | ".hg" | ".svn" | "node_modules" | "target" | ".next" | ".turbo" | ".cache"
            | "dist" | "build" | "coverage" | ".venv" | "venv" | "__pycache__"
    )
}

fn is_probably_text(name: &str, ext_list: &[String]) -> bool {
    let lower = name.to_ascii_lowercase();
    if lower == "dockerfile" || lower == "makefile" || lower == "readme" || lower == "license" {
        return true;
    }
    if lower == ".env" || lower.ends_with(".pem") || lower.ends_with(".key") {
        return false;
    }
    let Some(ext) = lower.rsplit('.').next() else {
        return false;
    };
    if ext == lower {
        return false;
    }
    ext_list.iter().any(|allowed| allowed == ext)
}

fn collect_candidates(root: &Path, options: &IndexOptions) -> Collected {
    let mut seen: BTreeMap<String, Candidate> = BTreeMap::new();
    let mut skipped_unsupported = 0usize;
    let mut skipped_large = 0usize;
    let mut truncated = false;
    let mut stack: Vec<(PathBuf, usize)> = vec![(root.to_path_buf(), 0)];

    while let Some((dir, depth)) = stack.pop() {
        if depth > MAX_DEPTH {
            continue;
        }
        let entries = match fs::read_dir(&dir) {
            Ok(entries) => entries,
            Err(_) => continue,
        };
        let mut children: Vec<fs::DirEntry> = entries.flatten().collect();
        children.sort_by_key(|entry| entry.file_name());

        for entry in children {
            if seen.len() >= options.max_docs {
                truncated = true;
                break;
            }
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().into_owned();
            let file_type = match entry.file_type() {
                Ok(kind) => kind,
                Err(_) => continue,
            };
            if file_type.is_symlink() {
                continue;
            }
            if file_type.is_dir() {
                if skip_dir_name(&name) {
                    continue;
                }
                stack.push((path, depth + 1));
                continue;
            }
            if !file_type.is_file() {
                continue;
            }
            if !is_probably_text(&name, &options.extensions) {
                skipped_unsupported += 1;
                continue;
            }
            let metadata = match entry.metadata() {
                Ok(value) => value,
                Err(_) => continue,
            };
            if metadata.len() > options.max_file_bytes {
                skipped_large += 1;
                continue;
            }
            let Some(rel) = to_rel(root, &path) else {
                continue;
            };
            let mtime_ms = metadata
                .modified()
                .ok()
                .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                .map(|duration| duration.as_millis() as u64)
                .unwrap_or(0);
            seen.insert(
                rel.clone(),
                Candidate {
                    rel,
                    abs: path,
                    size: metadata.len(),
                    mtime_ms,
                },
            );
        }
        if truncated {
            break;
        }
    }
    Collected {
        candidates: seen.into_values().collect(),
        skipped_large,
        skipped_unsupported,
        truncated,
    }
}

fn read_text(candidate: &Candidate, max_bytes: u64) -> Result<String, &'static str> {
    let metadata = fs::metadata(&candidate.abs).map_err(|_| "read_error")?;
    if metadata.len() > max_bytes {
        return Err("too_large");
    }
    let mut file = fs::File::open(&candidate.abs).map_err(|_| "read_error")?;
    let mut bytes = Vec::with_capacity(metadata.len() as usize);
    file.read_to_end(&mut bytes).map_err(|_| "read_error")?;
    String::from_utf8(bytes).map_err(|_| "binary")
}

fn preview_of(body: &str) -> String {
    let mut out = String::new();
    for ch in body.chars() {
        if out.chars().count() >= MAX_PREVIEW_CHARS {
            break;
        }
        if ch == '\r' {
            continue;
        }
        out.push(if ch == '\n' { ' ' } else { ch });
    }
    out.trim().to_string()
}

/// 全量/增量索引一个工作区目录。
pub fn index_directory(
    root: &Path,
    index_dir: &Path,
    options: &IndexOptions,
) -> IndexResult<IndexOutcome> {
    let root = fs::canonicalize(root)?;
    let index = open_or_create(index_dir)?;
    register_tokenizer(&index)?;
    let schema = index.schema();
    let path_field = schema.get_field(FIELD_PATH)?;
    let title_field = schema.get_field(FIELD_TITLE)?;
    let body_field = schema.get_field(FIELD_BODY)?;
    let preview_field = schema.get_field(FIELD_PREVIEW)?;
    let mtime_field = schema.get_field(FIELD_MTIME)?;
    let size_field = schema.get_field(FIELD_SIZE)?;

    let mut meta = load_meta(index_dir);
    let collected = collect_candidates(&root, options);
    let candidates = collected.candidates;

    let mut writer: IndexWriter = index.writer_with_num_threads(1, WRITER_HEAP_BYTES)?;
    let mut outcome = IndexOutcome {
        root: root.display().to_string(),
        index_dir: index_dir.display().to_string(),
        skipped_large: collected.skipped_large,
        skipped_unsupported: collected.skipped_unsupported,
        truncated: collected.truncated,
        ..IndexOutcome::default()
    };
    let mut present: HashMap<String, Fingerprint> = HashMap::new();

    for candidate in &candidates {
        let fingerprint = Fingerprint {
            mtime_ms: candidate.mtime_ms,
            size: candidate.size,
        };
        present.insert(candidate.rel.clone(), fingerprint.clone());
        let old = meta.files.get(&candidate.rel);
        if old == Some(&fingerprint) {
            outcome.unchanged += 1;
            continue;
        }

        let body = match read_text(candidate, options.max_file_bytes) {
            Ok(body) => body,
            Err("too_large") => {
                outcome.skipped_large += 1;
                continue;
            }
            Err("binary") => {
                outcome.skipped_binary += 1;
                continue;
            }
            Err(_) => {
                outcome.skipped_errors += 1;
                continue;
            }
        };
        if body.trim().is_empty() {
            outcome.skipped_binary += 1;
            continue;
        }

        if old.is_some() {
            writer.delete_term(Term::from_field_text(path_field, &candidate.rel));
            outcome.updated += 1;
        } else {
            outcome.added += 1;
        }

        let title = Path::new(&candidate.rel)
            .file_name()
            .map(|name| name.to_string_lossy().into_owned())
            .unwrap_or_else(|| candidate.rel.clone());
        writer.add_document(doc!(
            path_field => candidate.rel.clone(),
            title_field => title,
            body_field => body.clone(),
            preview_field => preview_of(&body),
            mtime_field => candidate.mtime_ms,
            size_field => candidate.size,
        ))?;
    }

    for rel in meta.files.keys() {
        if !present.contains_key(rel) {
            writer.delete_term(Term::from_field_text(path_field, rel));
            outcome.removed += 1;
        }
    }

    writer.commit()?;
    drop(writer);

    meta.version = 1;
    meta.files = present;
    save_meta(index_dir, &meta)?;
    outcome.total_docs = open_or_create(index_dir)?
        .reader()?
        .searcher()
        .num_docs();
    Ok(outcome)
}

/// 在已建索引里检索；空查询返回空结果，不把"没输入"当成"无匹配"。
pub fn search(index_dir: &Path, query: &str, limit: usize) -> IndexResult<SearchReply> {
    let limit = limit.clamp(1, 100);
    let index = open_or_create(index_dir)?;
    let reader = index.reader()?;
    reader.reload()?;
    let searcher = reader.searcher();
    let total_docs = searcher.num_docs();
    let trimmed = query.trim();
    if trimmed.is_empty() {
        return Ok(SearchReply {
            query: String::new(),
            limit,
            total_docs,
            hits: Vec::new(),
        });
    }

    let schema = index.schema();
    let path_field = schema.get_field(FIELD_PATH)?;
    let title_field = schema.get_field(FIELD_TITLE)?;
    let preview_field = schema.get_field(FIELD_PREVIEW)?;
    let body_field = schema.get_field(FIELD_BODY)?;
    let title_query = schema.get_field(FIELD_TITLE)?;

    let mut parser = QueryParser::for_index(&index, vec![body_field, title_query]);
    parser.set_conjunction_by_default();
    let parsed = parser.parse_query(trimmed)?;
    let top = searcher.search(&parsed, &TopDocs::with_limit(limit))?;

    let mut hits = Vec::with_capacity(top.len());
    for (score, addr) in top {
        let doc: TantivyDocument = searcher.doc(addr)?;
        let path = doc
            .get_first(path_field)
            .and_then(|value| value.as_str())
            .unwrap_or_default()
            .to_string();
        let title = doc
            .get_first(title_field)
            .and_then(|value| value.as_str())
            .unwrap_or_default()
            .to_string();
        let preview = doc
            .get_first(preview_field)
            .and_then(|value| value.as_str())
            .unwrap_or_default()
            .to_string();
        hits.push(SearchHit {
            path,
            title,
            score,
            preview,
        });
    }

    Ok(SearchReply {
        query: trimmed.to_string(),
        limit,
        total_docs,
        hits,
    })
}

/// 索引统计（给 CLI/桌面显示"索引到底有没有内容"）。
pub fn stats(index_dir: &Path) -> IndexResult<serde_json::Value> {
    let index = open_or_create(index_dir)?;
    let reader = index.reader()?;
    let searcher = reader.searcher();
    let meta = load_meta(index_dir);
    Ok(serde_json::json!({
        "total_docs": searcher.num_docs(),
        "tracked_files": meta.files.len(),
        "index_dir": index_dir.display().to_string(),
    }))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::Duration;

    fn write(root: &Path, rel: &str, body: &str) {
        let path = root.join(rel);
        if let Some(parent) = path.parent() {
            fs::create_dir_all(parent).unwrap();
        }
        fs::write(path, body).unwrap();
    }

    #[test]
    fn indexes_and_finds_chinese_without_whitespace() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("ws");
        let idx = dir.path().join("idx");
        fs::create_dir_all(&root).unwrap();
        write(&root, "a.md", "项目工作台使用说明");
        write(&root, "b.ts", "export const answer = 42");
        write(&root, "skip.png", "not really png");

        let outcome = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(outcome.added, 2);
        assert_eq!(outcome.total_docs, 2);

        let reply = search(&idx, "工作", 10).unwrap();
        assert_eq!(reply.hits.len(), 1);
        assert_eq!(reply.hits[0].path, "a.md");
        assert!(reply.hits[0].preview.contains("工作"));
    }

    #[test]
    fn second_run_is_incremental_and_has_no_duplicates() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("ws");
        let idx = dir.path().join("idx");
        fs::create_dir_all(&root).unwrap();
        write(&root, "a.md", "第一版 内容");
        write(&root, "b.md", "第二份 文档");

        let first = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(first.added, 2);
        let second = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(second.added, 0);
        assert_eq!(second.unchanged, 2);
        assert_eq!(second.total_docs, 2);

        write(&root, "a.md", "第二版 内容更长");
        std::thread::sleep(Duration::from_millis(10));
        let third = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(third.updated, 1);
        assert_eq!(third.unchanged, 1);
        assert_eq!(third.total_docs, 2);

        fs::remove_file(root.join("b.md")).unwrap();
        let fourth = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(fourth.removed, 1);
        assert_eq!(fourth.total_docs, 1);
    }

    #[test]
    fn skips_oversize_and_unsupported_files() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("ws");
        let idx = dir.path().join("idx");
        fs::create_dir_all(&root).unwrap();
        write(&root, "big.txt", &"x".repeat(2 * 1024 * 1024 + 1));
        write(&root, "pic.jpg", "binary-ish");
        write(&root, "ok.md", "有效内容");

        let options = IndexOptions::default();
        let outcome = index_directory(&root, &idx, &options).unwrap();
        assert_eq!(outcome.added, 1);
        assert_eq!(outcome.skipped_large, 1);
        assert_eq!(outcome.skipped_unsupported, 1);
        assert_eq!(outcome.total_docs, 1);
    }

    #[test]
    fn skips_node_modules_and_git_dirs() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().join("ws");
        let idx = dir.path().join("idx");
        fs::create_dir_all(&root).unwrap();
        write(&root, "src/main.rs", "fn main() {}");
        write(&root, "node_modules/pkg/readme.md", "依赖里的说明不应进索引");
        write(&root, ".git/config", "[core]");

        let outcome = index_directory(&root, &idx, &IndexOptions::default()).unwrap();
        assert_eq!(outcome.added, 1);
        assert_eq!(search(&idx, "依赖", 5).unwrap().hits.len(), 0);
        assert_eq!(search(&idx, "main", 5).unwrap().hits.len(), 1);
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
