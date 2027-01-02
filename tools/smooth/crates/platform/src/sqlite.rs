//! Reading the databases of other programs, with the SQLite that comes with Windows.
use std::ffi::{c_char, c_int, c_void, CStr, CString};
use std::path::Path;
use std::ptr::{null, null_mut};

#[link(name = "winsqlite3", kind = "raw-dylib")]
extern "system" {
    fn sqlite3_open_v2(path: *const c_char, db: *mut *mut c_void, flags: c_int, vfs: *const c_char) -> c_int;
    fn sqlite3_close(db: *mut c_void) -> c_int;
    fn sqlite3_prepare_v2(db: *mut c_void, sql: *const c_char, len: c_int, st: *mut *mut c_void, tail: *mut *const c_char) -> c_int;
    fn sqlite3_bind_int64(st: *mut c_void, i: c_int, v: i64) -> c_int;
    fn sqlite3_step(st: *mut c_void) -> c_int;
    fn sqlite3_column_count(st: *mut c_void) -> c_int;
    fn sqlite3_column_blob(st: *mut c_void, i: c_int) -> *const c_void;
    fn sqlite3_column_bytes(st: *mut c_void, i: c_int) -> c_int;
    fn sqlite3_finalize(st: *mut c_void) -> c_int;
}
const READONLY: c_int = 1;
const ROW: c_int = 100;
const DONE: c_int = 101;

/// Open only as long as it is needed: a program may want to replace its file.
pub struct Db(*mut c_void);

impl Db {
    pub fn open(path: &Path) -> Option<Db> {
        let path = CString::new(path.to_string_lossy().as_bytes()).ok()?;
        // It has to be closed even when opening it failed.
        let mut db = Db(null_mut());
        let ok = unsafe { sqlite3_open_v2(path.as_ptr(), &mut db.0, READONLY, null()) } == 0;
        ok.then_some(db)
    }
    /// Every value as text, nothing as an empty one. `arg` stands for `?1`. `None` when the
    /// question makes no sense there, for example after an update of that program.
    pub fn rows(&self, sql: &CStr, arg: i64) -> Option<Vec<Vec<String>>> {
        let mut st = null_mut();
        let mut out = vec![];
        unsafe {
            if sqlite3_prepare_v2(self.0, sql.as_ptr(), -1, &mut st, null_mut()) != 0 {
                return None;
            }
            // Refused when there is no `?1`, which is fine.
            sqlite3_bind_int64(st, 1, arg);
            let end = loop {
                match sqlite3_step(st) {
                    ROW => out.push((0..sqlite3_column_count(st)).map(|i| text(st, i)).collect()),
                    end => break end,
                }
            };
            sqlite3_finalize(st);
            (end == DONE).then_some(out)
        }
    }
}
impl Drop for Db {
    fn drop(&mut self) {
        unsafe { sqlite3_close(self.0) };
    }
}

unsafe fn text(st: *mut c_void, i: c_int) -> String {
    let (p, n) = (sqlite3_column_blob(st, i) as *const u8, sqlite3_column_bytes(st, i));
    if p.is_null() || n <= 0 {
        return String::new();
    }
    String::from_utf8_lossy(std::slice::from_raw_parts(p, n as usize)).into_owned()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn values_come_as_text() {
        let db = Db::open(Path::new(":memory:")).unwrap();
        assert_eq!(db.rows(c"SELECT 'zażółć', ?1 + 1, NULL UNION ALL SELECT x'41', 2.5, ''", 41).unwrap(), [["zażółć", "42", ""], ["A", "2.5", ""]]);
        assert!(db.rows(c"SELECT x FROM nothing", 0).is_none());
        assert!(Db::open(Path::new(r"C:\no\such.db")).is_none());
    }
}
