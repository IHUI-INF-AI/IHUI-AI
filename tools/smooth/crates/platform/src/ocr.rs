//! Reads the words in a picture with what Windows brings along. Nothing leaves the computer.
use windows::core::*;
use windows::Graphics::Imaging::{BitmapAlphaMode, BitmapDecoder, BitmapPixelFormat};
use windows::Media::Ocr::OcrEngine;
use windows::Storage::Streams::IRandomAccessStream;
use windows::Win32::Foundation::E_OUTOFMEMORY;
use windows::Win32::System::WinRT::{CreateRandomAccessStreamOverStream, BSOS_DEFAULT};
use windows::Win32::UI::Shell::SHCreateMemStream;

/// For one of the user's languages, or else for any that is installed. An error if there is none.
fn engine() -> Result<OcrEngine> {
    OcrEngine::TryCreateFromUserProfileLanguages().or_else(|e| {
        let installed = OcrEngine::AvailableRecognizerLanguages()?;
        installed.into_iter().find_map(|l| OcrEngine::TryCreateFromLanguage(&l).ok()).ok_or(e)
    })
}
/// Is there a language Windows can read?
pub fn ready() -> bool {
    engine().is_ok()
}
/// A line of text for each line in the picture; none if there are no words in it. Takes a while.
pub fn read(path: &str) -> Result<Vec<String>> {
    let bytes = crate::vault::read(path)?;
    let stream: IRandomAccessStream = unsafe {
        let s = SHCreateMemStream(Some(&bytes)).ok_or(Error::from(E_OUTOFMEMORY))?;
        CreateRandomAccessStreamOverStream(&s, BSOS_DEFAULT)?
    };
    let picture = BitmapDecoder::CreateAsync(&stream)?.join()?.GetSoftwareBitmapConvertedAsync(BitmapPixelFormat::Bgra8, BitmapAlphaMode::Premultiplied)?.join()?;
    let found = engine()?.RecognizeAsync(&picture)?.join()?;
    Ok(found.Lines()?.into_iter().filter_map(|l| l.Text().ok()).map(|t| t.to_string()).collect())
}
