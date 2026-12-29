// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。
// [IHUI-AI-PROVENANCE]:⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠

//! 行级差异内核（P4-A）。
//!
//! 与 `apps/api/src/services/diff-service.ts` 的既有 LCS 口径逐字对齐：
//! - 切行只认 `\n`，每行去掉行尾一个 `\r`；保留末尾空行（`"a\n"` 是两行）；
//! - 回溯时 `nextRow[j] >= row[j+1]` 优先记为删除，平局不漂移；
//! - `lineNumber` 从 0 起，equal/add 自增，delete 不自增；
//! - 只回 `additions` / `deletions` / `similarity` 与非 equal 的前 100 条，避免把整份差异搬过进程边界。
//!
//! 预算与 Node 侧一致：单侧 5000 行、LCS 单元格 4,000,000；超限显式报错，不返回半份结果。

use serde::Serialize;

/// 单侧最大行数。
pub const MAX_DIFF_LINES: usize = 5_000;
/// LCS 动态规划表最大单元格数。
pub const MAX_DIFF_LCS_CELLS: usize = 4_000_000;
/// 返回给调用方的非 equal 行上限。
pub const MAX_CHANGES_LIST: usize = 100;

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffLine {
    pub line_number: usize,
    pub content: String,
    pub diff_type: DiffType,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum DiffType {
    Add,
    Delete,
}

#[derive(Debug, Clone, PartialEq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DiffSummary {
    pub additions: usize,
    pub deletions: usize,
    /// LCS 命中行数 / 较大行数；两侧都空为 1.0，单侧空为 0.0。
    pub similarity: f64,
    pub changes_list: Vec<DiffLine>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DiffError {
    pub message: String,
}

impl std::fmt::Display for DiffError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.message)
    }
}

impl std::error::Error for DiffError {}

fn budget_error(message: impl Into<String>) -> DiffError {
    DiffError {
        message: message.into(),
    }
}

/// 与 Node `text.split(/\r?\n/)` 同语义；保留末尾空行。
pub fn split_lines(text: &str) -> Vec<String> {
    text.split('\n')
        .map(|line| line.strip_suffix('\r').unwrap_or(line).to_string())
        .collect()
}

fn assert_budget(from_lines: usize, to_lines: usize, max_cells: usize) -> Result<(), DiffError> {
    if from_lines > MAX_DIFF_LINES || to_lines > MAX_DIFF_LINES {
        return Err(budget_error(format!(
            "{} / {} 行，单侧上限 {} 行",
            from_lines, to_lines, MAX_DIFF_LINES
        )));
    }
    let cells = from_lines
        .checked_mul(to_lines)
        .ok_or_else(|| budget_error("行数相乘溢出"))?;
    if cells > max_cells {
        return Err(budget_error(format!(
            "{}×{}={} 个 LCS 单元格，上限 {}",
            from_lines, to_lines, cells, max_cells
        )));
    }
    Ok(())
}

/// 计算两段文本的逐行差异摘要。
pub fn diff_texts(from_text: &str, to_text: &str) -> Result<DiffSummary, DiffError> {
    diff_texts_with_budget(from_text, to_text, MAX_DIFF_LCS_CELLS)
}

/// 可注入预算的版本（测试超限分支用，生产默认 `MAX_DIFF_LCS_CELLS`）。
pub fn diff_texts_with_budget(
    from_text: &str,
    to_text: &str,
    max_cells: usize,
) -> Result<DiffSummary, DiffError> {
    let from_lines = split_lines(from_text);
    let to_lines = split_lines(to_text);
    let m = from_lines.len();
    let n = to_lines.len();
    assert_budget(m, n, max_cells)?;

    // 内容完全一致是调用方最常见的“没改”路径；不必为它铺满 DP 表。
    if from_text == to_text {
        return Ok(DiffSummary {
            additions: 0,
            deletions: 0,
            similarity: 1.0,
            changes_list: Vec::new(),
        });
    }

    // 一维数组代替 Node 的 m+1 个二维数组：同样 O(m×n)，但少 m+1 次分配与指针跳转。
    let cols = n + 1;
    let mut dp = vec![0u32; (m + 1) * cols];
    for i in (0..m).rev() {
        for j in (0..n).rev() {
            dp[i * cols + j] = if from_lines[i] == to_lines[j] {
                dp[(i + 1) * cols + j + 1] + 1
            } else {
                dp[(i + 1) * cols + j].max(dp[i * cols + j + 1])
            };
        }
    }

    let mut additions = 0usize;
    let mut deletions = 0usize;
    let mut changes_list = Vec::with_capacity(MAX_CHANGES_LIST);
    let mut i = 0usize;
    let mut j = 0usize;
    let mut line_num = 0usize;

    let similarity = match (m, n) {
        (0, 0) => 1.0,
        (0, _) | (_, 0) => 0.0,
        _ => dp[0] as f64 / m.max(n) as f64,
    };

    while i < m && j < n {
        if from_lines[i] == to_lines[j] {
            line_num += 1;
            i += 1;
            j += 1;
        } else if dp[(i + 1) * cols + j] >= dp[i * cols + j + 1] {
            deletions += 1;
            if changes_list.len() < MAX_CHANGES_LIST {
                changes_list.push(DiffLine {
                    line_number: line_num,
                    content: from_lines[i].clone(),
                    diff_type: DiffType::Delete,
                });
            }
            i += 1;
        } else {
            additions += 1;
            if changes_list.len() < MAX_CHANGES_LIST {
                changes_list.push(DiffLine {
                    line_number: line_num,
                    content: to_lines[j].clone(),
                    diff_type: DiffType::Add,
                });
            }
            line_num += 1;
            j += 1;
        }
    }
    while i < m {
        deletions += 1;
        if changes_list.len() < MAX_CHANGES_LIST {
            changes_list.push(DiffLine {
                line_number: line_num,
                content: from_lines[i].clone(),
                diff_type: DiffType::Delete,
            });
        }
        i += 1;
    }
    while j < n {
        additions += 1;
        if changes_list.len() < MAX_CHANGES_LIST {
            changes_list.push(DiffLine {
                line_number: line_num,
                content: to_lines[j].clone(),
                diff_type: DiffType::Add,
            });
        }
        line_num += 1;
        j += 1;
    }

    Ok(DiffSummary {
        additions,
        deletions,
        similarity,
        changes_list,
    })
}

/// 读文件并按 UTF-8 有损解码；与 Node `readFileSync(path, 'utf-8')` 的替换字符行为一致。
pub fn read_text(path: &std::path::Path) -> Result<String, DiffError> {
    let bytes = std::fs::read(path)
        .map_err(|e| budget_error(format!("读取文件失败（{}）: {e}", path.display())))?;
    Ok(String::from_utf8_lossy(&bytes).into_owned())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn split_keeps_trailing_empty_and_strips_cr() {
        assert_eq!(split_lines(""), vec![""]);
        assert_eq!(split_lines("a\n"), vec!["a", ""]);
        assert_eq!(split_lines("a\r\nb\r\n"), vec!["a", "b", ""]);
    }

    #[test]
    fn simple_replace_matches_node_lcs_tie_break() {
        let out = diff_texts("a\nb\nc", "a\nc\nd").unwrap();
        assert_eq!(out.additions, 1);
        assert_eq!(out.deletions, 1);
        assert_eq!(
            out.changes_list,
            vec![
                DiffLine {
                    line_number: 1,
                    content: "b".into(),
                    diff_type: DiffType::Delete,
                },
                DiffLine {
                    line_number: 2,
                    content: "d".into(),
                    diff_type: DiffType::Add,
                },
            ]
        );
    }

    #[test]
    fn similarity_matches_node_ratio() {
        let out = diff_texts("a\nb\nc", "a\nc\nd").unwrap();
        assert!((out.similarity - 2.0 / 3.0).abs() < 1e-12);
        assert_eq!(diff_texts("", "").unwrap().similarity, 1.0);
    }

    #[test]
    fn trailing_newline_is_a_real_change() {
        let out = diff_texts("a\n", "a").unwrap();
        assert_eq!(out.additions, 0);
        assert_eq!(out.deletions, 1);
        assert_eq!(out.changes_list[0].line_number, 1);
        assert_eq!(out.changes_list[0].content, "");
    }

    #[test]
    fn identical_text_is_zero_and_fast_path_is_exact() {
        let out = diff_texts("a\r\nb\r\n", "a\nb\n").unwrap();
        assert_eq!(out.additions, 0);
        assert_eq!(out.deletions, 0);
        assert!(out.changes_list.is_empty());
    }

    #[test]
    fn changes_list_caps_at_100_but_counts_stay_full() {
        let from = (0..300)
            .map(|i| format!("old-{i}"))
            .collect::<Vec<_>>()
            .join("\n");
        let to = (0..300)
            .map(|i| format!("new-{i}"))
            .collect::<Vec<_>>()
            .join("\n");
        let out = diff_texts(&from, &to).unwrap();
        assert_eq!(out.changes_list.len(), 100);
        assert!(out.additions >= 1);
        assert!(out.deletions >= 1);
    }

    #[test]
    fn budget_is_explicit() {
        let from = "a\nb\nc";
        let to = "a\nc\nd";
        let err = diff_texts_with_budget(from, to, 1).unwrap_err();
        assert!(err.message.contains("LCS"));
    }
}
// ⁠​‌​​‌​​‌‍‍​‌​​‌​​​‍‍​‌​‌​‌​‌‍‍​‌​​‌​​‌‍‍​​‌​‌‌​‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌​​‌‌‌‌​‌​‍‍‌‌​‌‌​​​‌​​​‌‌‌‍‍​‌​​​​​‌‍‍​‌​​‌​​‌‍‍‌​‌‌​‌‌‌‍‍‌‌​​‌‌‌​‌​​‌‌‌​‍‍‌‌​​‌‌​​​‌​​‌​‌‍‍‌​‌‌‌​‌‌‌​‌‌‌​‌‍‍‌​‌‌​‌‌‌‍‍​‌​​‌‌​​‍‍​‌​​​​‌‌‍‍‌​‌‌​‌‌‌‍‍​‌‌​​​​‌‍‍​‌‌​‌​​‌‍‍​‌‌‌‌​‌​‍‍​‌‌​‌​​​‍‍​‌‌‌​​‌‌‍‍​​‌​‌‌‌​‍‍​‌‌‌​‌​​‍‍​‌‌​‌‌‌‌‍‍​‌‌‌​​​​‍‍‌​‌‌​‌‌‌‍‍​‌​‌​​​​‍‍​‌​‌​​‌​‍‍​‌​​‌‌‌‌‍‍​‌​‌​‌‌​‍‍​‌​​​‌​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​​‌‍‍​‌​​‌‌‌​‍‍​‌​​​​‌‌‍‍​‌​​​‌​‌‍‍​​‌​‌‌​‌‍‍​​‌‌​​‌​‍‍​​‌‌​​​​‍‍​​‌‌​​‌​‍‍​​‌‌​‌‌​⁠
