//! Where this computer is, as far as Windows knows and lets us know.
use windows::core::*;
use windows::Devices::Geolocation::*;
use windows::Foundation::TimeSpan;

/// Latitude and longitude, to about a kilometre: enough for the weather. An error if Windows may not tell or does not know. Takes a while.
pub fn here() -> Result<(f64, f64)> {
    let secs = |n: i64| TimeSpan { Duration: n * 10_000_000 };
    // Newer versions of Windows ask the user here, the first time.
    let _ = Geolocator::RequestAccessAsync().and_then(|a| a.join());
    let at = Geolocator::new()?.GetGeopositionAsyncWithAgeAndTimeout(secs(600), secs(15))?.join()?.Coordinate()?.Point()?.Position()?;
    Ok((coarse(at.Latitude), coarse(at.Longitude)))
}
fn coarse(degrees: f64) -> f64 {
    (degrees * 100.0).round() / 100.0
}

#[cfg(test)]
mod tests {
    #[test]
    fn a_place_is_only_told_roughly() {
        assert_eq!([52.123456, -0.004, -33.8688].map(super::coarse), [52.12, 0.0, -33.87]);
    }
}
