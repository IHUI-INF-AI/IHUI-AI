// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! `ihui-index` CLI：
//! - `index <root> --index <dir> [--max-file-mb N] [--max-docs N]`
//! - `search <index-dir> <query> [--limit N]`
//! - `stats <index-dir>`
//!
//! stdout 一律单行 JSON；错误走 stderr + 退出码 2。

use std::path::PathBuf;
use std::process;

use ihui_index::{index_directory, search, stats, IndexOptions};

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    let Some(command) = args.first().map(String::as_str) else {
        fail("用法: ihui-index <index|search|stats> …");
    };

    match command {
        "index" => run_index(&args[1..]),
        "search" => run_search(&args[1..]),
        "stats" => run_stats(&args[1..]),
        other => fail(&format!("未知子命令: {other}")),
    }
}

fn run_index(args: &[String]) {
    let Some(root) = args.first().filter(|value| !value.starts_with('-')) else {
        fail("index 需要 <root> 参数");
    };
    let mut index_dir: Option<PathBuf> = None;
    let mut options = IndexOptions::default();
    let mut i = 1;
    while i < args.len() {
        match args[i].as_str() {
            "--index" => {
                i += 1;
                index_dir = args.get(i).map(PathBuf::from);
            }
            "--max-file-mb" => {
                i += 1;
                let mb = args
                    .get(i)
                    .and_then(|value| value.parse::<u64>().ok())
                    .filter(|value| *value > 0)
                    .unwrap_or_else(|| fail("--max-file-mb 需要正整数"));
                options.max_file_bytes = mb.saturating_mul(1024 * 1024);
            }
            "--max-docs" => {
                i += 1;
                options.max_docs = args
                    .get(i)
                    .and_then(|value| value.parse::<usize>().ok())
                    .filter(|value| *value > 0)
                    .unwrap_or_else(|| fail("--max-docs 需要正整数"));
            }
            other => fail(&format!("未知参数: {other}")),
        }
        i += 1;
    }
    let Some(index_dir) = index_dir else {
        fail("index 需要 --index <dir> 参数");
    };

    match index_directory(&PathBuf::from(root), &index_dir, &options) {
        Ok(outcome) => println!("{}", serde_json::to_string(&outcome).unwrap()),
        Err(error) => fail(&format!("建索引失败: {error}")),
    }
}

fn run_search(args: &[String]) {
    let Some(index_dir) = args.first().filter(|value| !value.starts_with('-')) else {
        fail("search 需要 <index-dir> 参数");
    };
    let Some(query) = args.get(1).filter(|value| !value.starts_with('-')) else {
        fail("search 需要 <query> 参数");
    };
    let mut limit = 20usize;
    let mut i = 2;
    while i < args.len() {
        match args[i].as_str() {
            "--limit" => {
                i += 1;
                limit = args
                    .get(i)
                    .and_then(|value| value.parse::<usize>().ok())
                    .filter(|value| *value > 0)
                    .unwrap_or_else(|| fail("--limit 需要正整数"));
            }
            other => fail(&format!("未知参数: {other}")),
        }
        i += 1;
    }

    match search(&PathBuf::from(index_dir), query, limit) {
        Ok(reply) => println!("{}", serde_json::to_string(&reply).unwrap()),
        Err(error) => fail(&format!("检索失败: {error}")),
    }
}

fn run_stats(args: &[String]) {
    let Some(index_dir) = args.first().filter(|value| !value.starts_with('-')) else {
        fail("stats 需要 <index-dir> 参数");
    };
    match stats(&PathBuf::from(index_dir)) {
        Ok(value) => println!("{value}"),
        Err(error) => fail(&format!("读取索引统计失败: {error}")),
    }
}

fn fail(message: &str) -> ! {
    eprintln!("{message}");
    process::exit(2);
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
