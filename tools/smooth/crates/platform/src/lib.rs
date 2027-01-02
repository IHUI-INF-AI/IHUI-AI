//! Everything the shell asks of Windows, one module per feature.
//!
//! Slow or blocking calls run on worker threads and report back through a `Post` closure.
//! Nothing here knows about the interface.
pub mod agents;
pub mod apps;
pub mod ask;
pub mod audio;
pub mod badges;
pub mod calendars;
pub mod clipboard;
pub mod copilot;
mod counters;
pub mod desks;
pub mod downloads;
pub mod drives;
pub mod files;
mod gpu;
mod headset;
pub mod hotspot;
pub mod image;
pub mod indicator;
pub mod jumps;
pub mod keyboard;
pub mod keys;
pub mod media;
pub mod net;
pub mod night;
pub mod notify;
pub mod ocr;
pub mod opencode;
pub mod place;
pub mod power;
pub mod privacy;
pub mod sqlite;
pub mod stats;
pub mod taskbar;
pub mod tray;
pub mod util;
pub mod vault;
pub mod vpn;
pub mod wallpaper;
pub mod web;
pub mod wins;

use std::sync::Arc;

/// How a worker thread reports back.
pub type Post<T> = Arc<dyn Fn(T) + Send + Sync>;

pub use windows::core::{Error, Result};
