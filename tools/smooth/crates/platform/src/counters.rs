//! The counters Windows keeps for its own tools. They are asked directly: the library in between takes a third of a
//! second and 6 MB to begin with, for the same numbers.
use smooth_core::counters::read;
use windows::core::{GUID, PCWSTR};
use windows::Win32::Foundation::{ERROR_NOT_ENOUGH_MEMORY, ERROR_SUCCESS, HANDLE};
use windows::Win32::System::Performance::*;

/// Everything one set of counters knows. Open only while somebody looks at it.
pub struct Counters {
    query: HANDLE,
    answer: Vec<u64>,
}
impl Counters {
    /// `instance`: which of the things that are counted, or `*`.
    pub fn open(set: GUID, instance: &str) -> Option<Counters> {
        const HEAD: usize = size_of::<PERF_COUNTER_IDENTIFIER>();
        unsafe {
            let mut query = HANDLE::default();
            if PerfOpenQueryHandle(PCWSTR::null(), &mut query) != ERROR_SUCCESS.0 {
                return None;
            }
            let c = Counters { query, answer: vec![] };
            // The name stands right behind the question.
            let name: Vec<u16> = instance.encode_utf16().chain([0]).collect();
            let size = (HEAD + name.len() * 2).next_multiple_of(8);
            let mut b = vec![0u64; size / 8];
            let ask = b.as_mut_ptr() as *mut PERF_COUNTER_IDENTIFIER;
            *ask = PERF_COUNTER_IDENTIFIER { CounterSetGuid: set, Size: size as u32, CounterId: PERF_WILDCARD_COUNTER, InstanceId: u32::MAX, ..Default::default() };
            std::ptr::copy_nonoverlapping(name.as_ptr(), (ask as *mut u8).add(HEAD) as *mut u16, name.len());
            (PerfAddCounters(query, ask, size as u32) == ERROR_SUCCESS.0 && (*ask).Status == ERROR_SUCCESS.0).then_some(c)
        }
    }
    /// See [`read`].
    pub fn read<const N: usize>(&mut self, ids: [u32; N], each: impl FnMut(&str, [u64; N])) -> Option<u64> {
        // What is counted may have grown in the meantime.
        for _ in 0..4 {
            let mut n = 0;
            let e = unsafe { PerfQueryCounterData(self.query, Some(self.answer.as_mut_ptr().cast()), (self.answer.len() * 8) as u32, &mut n) };
            let words = (n as usize).div_ceil(8);
            if e == ERROR_NOT_ENOUGH_MEMORY.0 && words > self.answer.len() {
                self.answer.resize(words + 512, 0);
            } else if e == ERROR_SUCCESS.0 && words <= self.answer.len() {
                return read(unsafe { std::slice::from_raw_parts(self.answer.as_ptr().cast(), n as usize) }, ids, each);
            } else {
                break;
            }
        }
        None
    }
}
impl Drop for Counters {
    fn drop(&mut self) {
        unsafe {
            PerfCloseQueryHandle(self.query);
        }
    }
}
