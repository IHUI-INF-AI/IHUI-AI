// © 2026 IHUI AI (智汇AI) · 版权所有者: 李春川 (Li Chunchuan) · https://aizhs.top
// Provenance-watermarked. 未授权商用可被溯源追责 (Apache-2.0 须保留本声明与 NOTICE)。

//! `ihui-sse`：读环境变量后启动边车；配置错误直接退出码 2。

use std::process;

#[tokio::main]
async fn main() {
    let config = match ihui_sse::Config::from_env() {
        Ok(config) => config,
        Err(error) => {
            eprintln!("配置错误: {error}");
            process::exit(2);
        }
    };
    if let Err(error) = ihui_sse::run(config).await {
        eprintln!("{error}");
        process::exit(1);
    }
}
