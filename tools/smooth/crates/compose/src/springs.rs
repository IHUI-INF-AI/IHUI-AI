//! Springs that run in the compositor, and their end. Windows does not end one by itself: once it has come to rest, it wakes
//! this thread for every picture on the screen, for good. So whoever starts one says where it ends, and `rest` puts it there.
use crate::glass::put;
use smooth_motion::Spring;
use std::cell::RefCell;
use std::time::{Duration, Instant};
use windows::core::*;
use windows::UI::Composition::*;

struct Swing {
    what: CompositionObject,
    name: HSTRING,
    to: f32,
    until: Instant,
}
thread_local! {
    static SWINGS: RefCell<Vec<Swing>> = const { RefCell::new(vec![]) };
}

/// Start an animation of one number that ends by itself. It takes the place of a spring that runs there.
pub(crate) fn run(what: &CompositionObject, name: &HSTRING, a: &impl Interface) -> Result<()> {
    SWINGS.with_borrow_mut(|all| all.retain(|s| s.what != *what || s.name != *name));
    what.StartAnimation(name, &a.cast::<CompositionAnimation>()?)
}
/// Start a spring that comes to rest at `to`. It sets out `after` a while.
pub(crate) fn swing(what: &CompositionObject, name: &HSTRING, a: &SpringScalarNaturalMotionAnimation, on: Spring, to: f32, after: Duration) -> Result<()> {
    run(what, name, a)?;
    // By then not even the longest way has a tenth of a pixel left.
    let until = Instant::now() + after + Duration::from_secs_f32(on.settle(1e-5));
    SWINGS.with_borrow_mut(|all| all.push(Swing { what: what.clone(), name: name.clone(), to, until }));
    Ok(())
}
/// Forget all springs. Whoever is known here keeps the compositor alive.
pub fn let_go() {
    SWINGS.take();
}
/// End the springs that have come to rest. Returns when to look again.
pub fn rest(now: Instant) -> Option<Instant> {
    let done: Vec<_> = SWINGS.with_borrow_mut(|all| all.extract_if(.., |s| now >= s.until).collect());
    for s in done {
        let _ = put(&s.what, &s.name, s.to);
    }
    SWINGS.with_borrow(|all| all.iter().map(|s| s.until).min())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::glass::go;
    use windows::Win32::System::WinRT::*;
    use windows::Win32::UI::WindowsAndMessaging::*;

    /// How often this thread is woken meanwhile.
    fn woken(time: Duration) -> u32 {
        let (start, mut n) = (Instant::now(), 0);
        while start.elapsed() < time {
            rest(Instant::now());
            std::thread::sleep(Duration::from_millis(2));
            let mut m = MSG::default();
            while unsafe { PeekMessageW(&mut m, None, 0, 0, PM_REMOVE) }.as_bool() {
                n += 1;
                unsafe { DispatchMessageW(&m) };
            }
        }
        n
    }
    #[test]
    fn a_spring_that_has_come_to_rest_wakes_nobody() {
        // The compositor wants one on its thread.
        let queue = DispatcherQueueOptions { dwSize: size_of::<DispatcherQueueOptions>() as u32, threadType: DQTYPE_THREAD_CURRENT, apartmentType: DQTAT_COM_STA };
        let _queue = unsafe { CreateDispatcherQueueController(queue) }.unwrap();
        let v = Compositor::new().unwrap().CreateSpriteVisual().unwrap();
        let on = Spring::new(18.0, 0.9);
        go(&v, h!("Offset.Y"), Some(-60.0), 0.0, Some(on), Duration::ZERO).unwrap();
        go(&v, h!("Offset.X"), Some(0.0), 60.0, Some(on), Duration::from_millis(50)).unwrap();
        // Something else takes the place of this one.
        go(&v, h!("Scale.X"), Some(0.5), 1.0, Some(on), Duration::ZERO).unwrap();
        put(&v, h!("Scale.X"), 1.0).unwrap();
        assert_eq!(SWINGS.with_borrow(Vec::len), 2);
        woken(Duration::from_millis(1100));
        assert_eq!(rest(Instant::now()), None);
        let n = woken(Duration::from_millis(500));
        assert!(n < 10, "woken {n} times in half a second");
    }
}
