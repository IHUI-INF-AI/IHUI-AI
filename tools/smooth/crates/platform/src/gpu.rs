//! The graphics cards, by the counters Windows keeps for those of every maker.
use crate::counters::Counters;
use smooth_core::gpu::{engine, memory_of, Choice, Engines, Load};
use windows::core::GUID;
use windows::Wdk::Graphics::Direct3D::*;
use windows::Win32::Foundation::LUID;
use windows::Win32::Graphics::Dxgi::*;

const ENGINES: GUID = GUID::from_u128(0x978c167d_4764_4d9c_9824_14747351dc81);
const RUNNING_TIME: u32 = 1;
const MEMORY: GUID = GUID::from_u128(0xbe2139c7_ab81_424d_b107_d87f7c9322ac);
const DEDICATED: u32 = 2;
const SHARED: u32 = 3;
/// With less memory of its own than this a card works in that of the computer.
const OWN: u64 = 1 << 30;

#[derive(Clone, Debug, PartialEq, Default)]
pub struct Gpu {
    /// What Windows calls it until it starts again.
    pub id: u64,
    pub name: String,
    /// 0–1.
    pub load: f32,
    pub used: u64,
    pub total: u64,
    /// Not every one tells it.
    pub celsius: Option<f32>,
}

struct Card {
    name: String,
    dedicated: u64,
    shared: u64,
}
fn luid(id: u64) -> LUID {
    LUID { HighPart: (id >> 32) as i32, LowPart: id as u32 }
}
/// The cards that draw for real, the one with the main screen first.
fn cards() -> Vec<(u64, Card)> {
    unsafe {
        let Ok(f) = CreateDXGIFactory1::<IDXGIFactory1>() else { return vec![] };
        let all = (0..).map_while(|n| f.EnumAdapters1(n).ok()).filter_map(|a| a.GetDesc1().ok());
        all.filter(|d| d.Flags & DXGI_ADAPTER_FLAG_SOFTWARE.0 as u32 == 0)
            .map(|d| {
                let id = (d.AdapterLuid.HighPart as u32 as u64) << 32 | d.AdapterLuid.LowPart as u64;
                (
                    id,
                    Card {
                        name: crate::util::text(&d.Description).replace("(R)", "").replace("(TM)", "").trim().into(),
                        dedicated: d.DedicatedVideoMemory as u64,
                        shared: d.SharedSystemMemory as u64,
                    },
                )
            })
            .collect()
    }
}
fn celsius(id: u64) -> Option<f32> {
    unsafe {
        let mut card = D3DKMT_OPENADAPTERFROMLUID { AdapterLuid: luid(id), ..Default::default() };
        D3DKMTOpenAdapterFromLuid(&mut card).ok().ok()?;
        let mut p = D3DKMT_ADAPTER_PERFDATA::default();
        let mut ask = D3DKMT_QUERYADAPTERINFO {
            hAdapter: card.hAdapter,
            Type: KMTQAITYPE_ADAPTERPERFDATA,
            pPrivateDriverData: (&raw mut p).cast(),
            PrivateDriverDataSize: size_of::<D3DKMT_ADAPTER_PERFDATA>() as u32,
        };
        let done = D3DKMTQueryAdapterInfo(&mut ask).is_ok();
        let _ = D3DKMTCloseAdapter(&D3DKMT_CLOSEADAPTER { hAdapter: card.hAdapter });
        // Tenths of a degree. A driver that does not know says 0.
        (done && (1..1500).contains(&p.Temperature)).then_some(p.Temperature as f32 / 10.0)
    }
}

/// Holds the counters open until it may rest.
#[derive(Default)]
pub struct Cards {
    open: Option<(Counters, Counters)>,
    /// `None` for what has memory and engines, but draws nothing.
    known: Vec<(u64, Option<Card>)>,
    engines: Engines,
    load: Load,
    choice: Choice,
    shown: Option<u64>,
}
impl Cards {
    /// Let go of the counters. How long the engines ran so far stays: without that the next reading has nothing to compare
    /// with, and says that every card does nothing.
    pub fn rest(&mut self) {
        self.open = None;
    }
    /// The card that stands for all comes first: the one of that name, or else the busiest.
    pub fn sample(&mut self, celsius: bool, wanted: &str) -> Vec<Gpu> {
        if self.open.is_none() {
            self.open = Counters::open(ENGINES, "*").zip(Counters::open(MEMORY, "*"));
        }
        let Some((engines, memory)) = &mut self.open else { return vec![] };
        let mut used: Vec<(u64, u64, u64)> = vec![];
        memory.read([DEDICATED, SHARED], |name, [d, s]| used.extend(memory_of(name).map(|id| (id, d, s))));
        if used.iter().any(|u| self.known.iter().all(|k| k.0 != u.0)) {
            let mut all: Vec<_> = cards().into_iter().map(|(id, c)| (id, Some(c))).collect();
            all.extend(used.iter().filter(|u| all.iter().all(|a| a.0 != u.0)).map(|u| (u.0, None)).collect::<Vec<_>>());
            self.known = all;
        }
        let mut ran = vec![];
        if let Some(at) = engines.read([RUNNING_TIME], |name, [t]| ran.extend(engine(name).map(|e| (e, t)))) {
            self.load = self.engines.next(at, &ran);
        }
        // One that was taken out no longer has memory.
        let here = |id: u64| used.iter().find(|u| u.0 == id);
        let mut all: Vec<_> = self.known.iter().filter_map(|(id, c)| Some((*id, c.as_ref()?, here(*id)?, self.load.card(*id)))).collect();
        let busiest = self.choice.next(&all.iter().map(|c| (c.0, c.3)).collect::<Vec<_>>());
        let wanted = all.iter().find(|c| c.1.name == wanted).map(|c| c.0);
        self.shown = wanted.or(busiest);
        // Asking wakes a card up. The one with the main screen is awake anyway.
        let first = all.first().map(|c| c.0);
        let celsius = celsius && (wanted.is_none() || wanted == first || wanted.is_some_and(|id| !self.choice.sleeps(id)));
        all.sort_by_key(|c| Some(c.0) != self.shown);
        all.into_iter()
            .map(|(id, c, (_, own, shared), load)| {
                let (used, total) = if c.dedicated >= OWN { (*own, c.dedicated) } else { (own + shared, c.dedicated + c.shared) };
                Gpu { id, name: c.name.clone(), load, used, total, celsius: (celsius && Some(id) == self.shown).then(|| self::celsius(id)).flatten() }
            })
            .collect()
    }
    /// How much of the card that is shown some processes use.
    pub fn program(&self, pids: &[u32]) -> f32 {
        self.shown.map_or(0.0, |c| self.load.program(c, pids))
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::time::{Duration, Instant};
    #[test]
    #[ignore = "measures this computer, which has to draw something meanwhile"]
    fn the_first_reading_after_a_pause_says_something() {
        let mut c = Cards::default();
        c.sample(false, "");
        for _ in 0..3 {
            c.rest();
            std::thread::sleep(Duration::from_secs(1));
            let v = c.sample(false, "");
            println!("{v:?}");
            assert!(v.iter().any(|g| g.load > 0.0));
        }
    }
    #[test]
    #[ignore = "measures this computer"]
    fn what_a_reading_costs() {
        let mut c = Cards::default();
        for _ in 0..6 {
            let t = Instant::now();
            let v = c.sample(false, "");
            let plain = t.elapsed();
            let t = Instant::now();
            let id = c.shown.and_then(celsius);
            println!("{plain:?}, temperature {:?} {id:?}: {v:?}", t.elapsed());
            std::thread::sleep(Duration::from_millis(700));
        }
    }
}
