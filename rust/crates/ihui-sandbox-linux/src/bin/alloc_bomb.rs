//! 测试辅助：申请大块内存并逐页触实，用于验证 RLIMIT_AS 是否真的生效。
fn main() {
    let n: usize = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(256 * 1024 * 1024);
    let mut v = vec![0u8; n];
    let mut i = 0;
    while i < n {
        v[i] = 1;
        i += 4096;
    }
    println!("ALLOC_OK {n}");
}
