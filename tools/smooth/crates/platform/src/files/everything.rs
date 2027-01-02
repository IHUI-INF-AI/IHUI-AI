//! Asks the program Everything, from version 1.4.1 on, for files, the way its makers describe in `everything_ipc.h`.
use super::{of_use, words, Hit, OF_NO_USE};
use std::cell::Cell;
use std::path::Path;
use std::time::{Duration, Instant};
use windows::core::w;
use windows::Win32::Foundation::*;
use windows::Win32::System::DataExchange::COPYDATASTRUCT;
use windows::Win32::System::LibraryLoader::GetModuleHandleW;
use windows::Win32::UI::WindowsAndMessaging::*;

const IS_DB_LOADED: usize = 401;
const QUERY2W: usize = 18;
const FULL_PATH_AND_NAME: u32 = 4;
const DATE_MODIFIED_DESCENDING: u32 = 14;
const TIMEOUT_MS: u32 = 500;

// Each search has a thread and a window of its own.
thread_local! {
    static REPLY: Cell<Option<(WPARAM, Vec<u8>)>> = const { Cell::new(None) };
}

unsafe extern "system" fn receive(h: HWND, msg: u32, w: WPARAM, l: LPARAM) -> LRESULT {
    if msg == WM_COPYDATA && l.0 != 0 {
        let data = &*(l.0 as *const COPYDATASTRUCT);
        if data.dwData == h.0 as u32 as usize && !data.lpData.is_null() && data.cbData <= 1024 * 1024 {
            // Windows owns the buffer only for the duration of this call.
            let bytes = std::slice::from_raw_parts(data.lpData.cast(), data.cbData as usize);
            REPLY.set(Some((w, bytes.to_vec())));
            return LRESULT(1);
        }
    }
    DefWindowProcW(h, msg, w, l)
}

fn send(h: HWND, msg: u32, w: usize, l: isize) -> bool {
    let mut result = 0;
    unsafe { SendMessageTimeoutW(h, msg, WPARAM(w), LPARAM(l), SMTO_ABORTIFHUNG | SMTO_ERRORONEXIT, TIMEOUT_MS, Some(&mut result)).0 != 0 && result != 0 }
}

/// `None`: it does not run or does not answer, so the index of Windows has to do. That nothing was found is an answer too.
pub fn search(query: &str, max: usize) -> Option<Vec<Hit>> {
    unsafe {
        let server = [w!("EVERYTHING_TASKBAR_NOTIFICATION"), w!("EVERYTHING_TASKBAR_NOTIFICATION_(1.5a)")]
            .into_iter()
            .filter_map(|class| FindWindowW(class, None).ok())
            .find(|&h| send(h, WM_USER, IS_DB_LOADED, 0))?;
        let instance = GetModuleHandleW(None).ok()?.into();
        let class = w!("Smooth.Everything");
        static REGISTER: std::sync::Once = std::sync::Once::new();
        REGISTER.call_once(|| {
            RegisterClassW(&WNDCLASSW { lpfnWndProc: Some(receive), hInstance: instance, lpszClassName: class, ..Default::default() });
        });
        let h = CreateWindowExW(Default::default(), class, None, Default::default(), 0, 0, 0, 0, Some(HWND_MESSAGE), None, Some(instance), None).ok()?;
        let hits = request(server, h, query, max);
        let _ = DestroyWindow(h);
        hits
    }
}

fn terms(query: &str) -> String {
    // Even in quotes, Everything treats separators and wildcards as search syntax.
    if query.contains(['\\', '/', '?', '*']) {
        return String::new();
    }
    words(query).map(|w| format!("\"{w}\"")).collect::<Vec<_>>().join(" ")
}

fn request(server: HWND, h: HWND, query: &str, max: usize) -> Option<Vec<Hit>> {
    let mut filter = terms(query);
    if filter.is_empty() || max == 0 {
        return Some(vec![]);
    }
    for path in OF_NO_USE {
        filter.push_str(&format!(" !\"{path}\""));
    }
    // QUERY2W uses 32-bit handles even on Win64. Echo the reply window as the query ID.
    let id = h.0 as u32;
    let header = [id, id, 0, 0, u32::try_from(max).ok()?, FULL_PATH_AND_NAME, DATE_MODIFIED_DESCENDING];
    let mut bytes: Vec<u8> = header.into_iter().flat_map(u32::to_le_bytes).collect();
    bytes.extend(filter.encode_utf16().chain([0]).flat_map(u16::to_le_bytes));
    let data = COPYDATASTRUCT { dwData: QUERY2W, cbData: bytes.len().try_into().ok()?, lpData: bytes.as_mut_ptr().cast() };
    REPLY.set(None);
    if !send(server, WM_COPYDATA, h.0 as usize, &data as *const _ as isize) {
        return None;
    }
    let deadline = Instant::now() + Duration::from_millis(TIMEOUT_MS.into());
    loop {
        // PeekMessage dispatches sent messages, including the reply, before looking at the queue.
        unsafe {
            let _ = PeekMessageW(&mut MSG::default(), Some(h), 0, 0, PM_NOREMOVE);
        }
        if let Some((_, reply)) = REPLY.take().filter(|(sender, _)| sender.0 == server.0 as usize) {
            return parse(&reply, max);
        }
        let left = deadline.checked_duration_since(Instant::now())?.as_millis() as u32;
        if unsafe { MsgWaitForMultipleObjectsEx(None, left, QS_SENDMESSAGE, MWMO_INPUTAVAILABLE) } != WAIT_OBJECT_0 {
            return None;
        }
    }
}

fn dword(data: &[u8], at: usize) -> Option<u32> {
    Some(u32::from_le_bytes(*data.get(at..)?.first_chunk()?))
}

fn parse(data: &[u8], max: usize) -> Option<Vec<Hit>> {
    // LIST2 has five DWORDs, then a pair (flags, byte offset) for each ITEM2.
    let count = dword(data, 4)? as usize;
    if count > max || dword(data, 12)? != FULL_PATH_AND_NAME {
        return None;
    }
    let items = data.get(20..)?.get(..count.checked_mul(8)?)?;
    let mut hits = vec![];
    for item in items.as_chunks::<8>().0 {
        let offset = dword(item, 4)? as usize;
        if offset < 20 + items.len() {
            return None;
        }
        let field = data.get(offset..)?;
        let len = dword(field, 0)? as usize;
        let text = field.get(4..)?.get(..len.checked_add(1)?.checked_mul(2)?)?;
        let mut units: Vec<_> = text.as_chunks::<2>().0.iter().copied().map(u16::from_le_bytes).collect();
        if units.pop()? != 0 || units.contains(&0) {
            return None;
        }
        let Ok(path) = String::from_utf16(&units) else { continue };
        let file = Path::new(&path);
        if !file.is_absolute() || !of_use(&path) {
            continue;
        }
        if let Some(name) = file.file_name() {
            hits.push(Hit { name: name.to_str()?.into(), path, folder: dword(item, 0)? & 1 != 0 });
        }
    }
    Some(hits)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn path_separators_and_wildcards_cannot_match_a_filename() {
        assert_eq!(terms("report 2026"), r#""report" "2026""#);
        for query in [r"report 2026\", "report/", "report 202?", "report*"] {
            assert!(terms(query).is_empty(), "{query}");
        }
    }

    #[test]
    fn skips_only_the_entry_with_invalid_utf16() {
        // Two four-unit names, each with a DWORD length and a trailing NUL.
        let header = [2, 2, 0, FULL_PATH_AND_NAME, 14, 0, 36, 0, 50];
        let mut data: Vec<_> = header.into_iter().flat_map(u32::to_le_bytes).collect();
        for last in [0xd800, u16::from(b'x')] {
            data.extend(4u32.to_le_bytes());
            data.extend(r"C:\".encode_utf16().chain([last, 0]).flat_map(u16::to_le_bytes));
        }
        assert_eq!(parse(&data, 2), Some(vec![Hit { name: "x".into(), path: r"C:\x".into(), folder: false }]));
    }

    #[test]
    fn empty_is_a_reply_but_missing_data_is_not() {
        let empty: Vec<_> = [0, 0, 0, FULL_PATH_AND_NAME, 14].into_iter().flat_map(u32::to_le_bytes).collect();
        assert_eq!(parse(&empty, 8), Some(vec![]));
        assert_eq!(parse(&empty[..19], 8), None);
    }

    #[test]
    fn reads_unicode_and_checks_the_limits_before_using_offsets() {
        let path = r"C:\Zdjęcia\Łódź";
        let header = [1, 1, 0, FULL_PATH_AND_NAME, 14, 1, 28, path.encode_utf16().count() as u32];
        let mut data: Vec<_> = header.into_iter().flat_map(u32::to_le_bytes).collect();
        data.extend(path.encode_utf16().chain([0]).flat_map(u16::to_le_bytes));
        assert_eq!(parse(&data, 1), Some(vec![Hit { name: "Łódź".into(), path: path.into(), folder: true }]));
        assert_eq!(parse(&data, 0), None);
        for n in 0..data.len() {
            assert_eq!(parse(&data[..n], 1), None);
        }
        data[24..28].fill(0xff);
        assert_eq!(parse(&data, 1), None);
    }
}
