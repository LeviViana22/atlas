use std::{
    collections::HashSet,
    io::{BufWriter, Cursor},
    path::{Path, PathBuf},
};

use image::{
    DynamicImage, GenericImageView, ImageDecoder, ImageReader, Limits, codecs::jpeg::JpegEncoder,
    imageops::FilterType,
};
use reqwest::{Client, Url};
use sha2::{Digest, Sha256};
use thiserror::Error;

const MAX_SOURCE_BYTES: usize = 16 * 1024 * 1024;
const MAX_DECODED_ALLOCATION: u64 = 256 * 1024 * 1024;
const MAX_IMAGE_DIMENSION: u32 = 8_000;
const CARD_MAX_WIDTH: u32 = 420;
const CARD_MAX_HEIGHT: u32 = 630;
const DETAIL_MAX_WIDTH: u32 = 1_200;
const DETAIL_MAX_HEIGHT: u32 = 1_800;
const CARD_QUALITY: u8 = 82;
const DETAIL_QUALITY: u8 = 88;
const OPEN_LIBRARY_COVERS_HOST: &str = "covers.openlibrary.org";
const COVER_ART_ARCHIVE_HOST: &str = "coverartarchive.org";

#[derive(Debug, Clone)]
pub struct ArtworkAsset {
    pub id: String,
    pub card_file: String,
    pub detail_file: String,
    pub width: u32,
    pub height: u32,
    pub card_bytes: u64,
    pub detail_bytes: u64,
}

#[derive(Debug, Clone)]
pub struct ArtworkFiles {
    pub card_file: String,
    pub detail_file: String,
}

#[derive(Debug, Error)]
pub enum ArtworkError {
    #[error("artwork request failed: {0}")]
    Request(#[from] reqwest::Error),
    #[error("artwork file could not be stored: {0}")]
    Storage(#[from] std::io::Error),
    #[error("artwork processing could not finish: {0}")]
    ProcessingTask(#[from] tokio::task::JoinError),
    #[error("the artwork is too large")]
    TooLarge,
    #[error("the artwork is not a supported JPEG, PNG, or WebP image")]
    UnsupportedImage,
    #[error("the artwork source is not allowed")]
    UnsupportedSource,
}

pub struct ArtworkStore {
    client: Client,
    directory: PathBuf,
}

impl ArtworkStore {
    pub fn new(directory: PathBuf) -> Result<Self, ArtworkError> {
        std::fs::create_dir_all(directory.join("assets"))?;
        Ok(Self {
            client: Client::builder()
                .timeout(std::time::Duration::from_secs(20))
                .build()?,
            directory,
        })
    }

    pub async fn import_remote(&self, source: &str) -> Result<Option<ArtworkAsset>, ArtworkError> {
        let url = validate_source(source)?;
        let response = self.client.get(url).send().await?;
        if response.status() == reqwest::StatusCode::NOT_FOUND {
            return Ok(None);
        }
        let response = response.error_for_status()?;
        if response
            .content_length()
            .is_some_and(|length| length > MAX_SOURCE_BYTES as u64)
        {
            return Err(ArtworkError::TooLarge);
        }

        let bytes = response.bytes().await?;
        if bytes.len() > MAX_SOURCE_BYTES {
            return Err(ArtworkError::TooLarge);
        }
        self.process(bytes.to_vec()).await.map(Some)
    }

    pub async fn import_local(&self, source: &Path) -> Result<ArtworkAsset, ArtworkError> {
        let metadata = tokio::fs::metadata(source).await?;
        if !metadata.is_file() {
            return Err(ArtworkError::UnsupportedImage);
        }
        if metadata.len() > MAX_SOURCE_BYTES as u64 {
            return Err(ArtworkError::TooLarge);
        }
        let bytes = tokio::fs::read(source).await?;
        self.process(bytes).await
    }

    pub fn remove_files(&self, assets: &[ArtworkFiles]) {
        for asset in assets {
            for relative_path in [&asset.card_file, &asset.detail_file] {
                let path = self.directory.join(relative_path);
                if let Err(error) = std::fs::remove_file(&path)
                    && error.kind() != std::io::ErrorKind::NotFound
                {
                    eprintln!(
                        "Atlas could not remove unused artwork {}: {error}",
                        path.display()
                    );
                }
            }
        }
    }

    pub fn remove_legacy_file(&self, filename: &str) {
        let relative = Path::new(filename);
        if relative
            .parent()
            .is_some_and(|parent| parent != Path::new(""))
        {
            return;
        }
        let path = self.directory.join(relative);
        if let Err(error) = std::fs::remove_file(&path)
            && error.kind() != std::io::ErrorKind::NotFound
        {
            eprintln!(
                "Atlas could not remove legacy artwork {}: {error}",
                path.display()
            );
        }
    }

    pub fn remove_orphan_files(&self, managed_files: &[String]) {
        let managed = managed_files.iter().cloned().collect::<HashSet<_>>();
        let assets_directory = self.directory.join("assets");
        remove_orphans_in(&self.directory, &assets_directory, &managed);
    }

    async fn process(&self, bytes: Vec<u8>) -> Result<ArtworkAsset, ArtworkError> {
        let directory = self.directory.clone();
        tokio::task::spawn_blocking(move || process_source(&directory, &bytes)).await?
    }
}

fn validate_source(source: &str) -> Result<Url, ArtworkError> {
    let url = Url::parse(source).map_err(|_| ArtworkError::UnsupportedSource)?;
    if url.scheme() != "https"
        || !matches!(
            url.host_str(),
            Some(OPEN_LIBRARY_COVERS_HOST | COVER_ART_ARCHIVE_HOST)
        )
    {
        return Err(ArtworkError::UnsupportedSource);
    }
    Ok(url)
}

fn process_source(directory: &Path, bytes: &[u8]) -> Result<ArtworkAsset, ArtworkError> {
    if bytes.len() > MAX_SOURCE_BYTES {
        return Err(ArtworkError::TooLarge);
    }

    let reader = ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|_| ArtworkError::UnsupportedImage)?;
    if !matches!(
        reader.format(),
        Some(image::ImageFormat::Jpeg | image::ImageFormat::Png | image::ImageFormat::WebP)
    ) {
        return Err(ArtworkError::UnsupportedImage);
    }
    let mut decoder = reader
        .into_decoder()
        .map_err(|_| ArtworkError::UnsupportedImage)?;

    let mut limits = Limits::default();
    limits.max_image_width = Some(MAX_IMAGE_DIMENSION);
    limits.max_image_height = Some(MAX_IMAGE_DIMENSION);
    limits.max_alloc = Some(MAX_DECODED_ALLOCATION);
    decoder
        .set_limits(limits)
        .map_err(|_| ArtworkError::TooLarge)?;
    let orientation = decoder
        .orientation()
        .map_err(|_| ArtworkError::UnsupportedImage)?;
    let mut image =
        DynamicImage::from_decoder(decoder).map_err(|_| ArtworkError::UnsupportedImage)?;
    image.apply_orientation(orientation);

    let hash = hex_digest(bytes);
    let shard = PathBuf::from("assets").join(&hash[0..2]).join(&hash[2..4]);
    let card_file = shard.join(format!("{hash}-card.jpg"));
    let detail_file = shard.join(format!("{hash}-detail.jpg"));
    let card_path = directory.join(&card_file);
    let detail_path = directory.join(&detail_file);
    let (width, height) = image.dimensions();

    if let Some(parent) = card_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    write_variant(
        &image,
        &card_path,
        CARD_MAX_WIDTH,
        CARD_MAX_HEIGHT,
        CARD_QUALITY,
    )?;
    write_variant(
        &image,
        &detail_path,
        DETAIL_MAX_WIDTH,
        DETAIL_MAX_HEIGHT,
        DETAIL_QUALITY,
    )?;

    Ok(ArtworkAsset {
        id: hash,
        card_file: relative_string(&card_file),
        detail_file: relative_string(&detail_file),
        width,
        height,
        card_bytes: std::fs::metadata(card_path)?.len(),
        detail_bytes: std::fs::metadata(detail_path)?.len(),
    })
}

fn write_variant(
    image: &DynamicImage,
    destination: &Path,
    max_width: u32,
    max_height: u32,
    quality: u8,
) -> Result<(), ArtworkError> {
    if destination.exists() {
        return Ok(());
    }

    let (width, height) = image.dimensions();
    let resized = if width <= max_width && height <= max_height {
        image.clone()
    } else {
        image.resize(max_width, max_height, FilterType::Lanczos3)
    };
    let temporary = destination.with_extension(format!("jpg.{}.tmp", std::process::id()));
    let file = std::fs::File::create(&temporary)?;
    let encoder = JpegEncoder::new_with_quality(BufWriter::new(file), quality);
    resized
        .write_with_encoder(encoder)
        .map_err(|_| ArtworkError::UnsupportedImage)?;

    match std::fs::rename(&temporary, destination) {
        Ok(()) => Ok(()),
        Err(_error) if destination.exists() => {
            let _ = std::fs::remove_file(temporary);
            Ok(())
        }
        Err(error) => Err(error.into()),
    }
}

fn hex_digest(bytes: &[u8]) -> String {
    Sha256::digest(bytes)
        .iter()
        .map(|byte| format!("{byte:02x}"))
        .collect()
}

fn relative_string(path: &Path) -> String {
    path.to_string_lossy().replace('\\', "/")
}

fn remove_orphans_in(root: &Path, directory: &Path, managed: &HashSet<String>) {
    let Ok(entries) = std::fs::read_dir(directory) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            remove_orphans_in(root, &path, managed);
            let _ = std::fs::remove_dir(&path);
            continue;
        }
        let Ok(relative) = path.strip_prefix(root) else {
            continue;
        };
        if !managed.contains(&relative_string(relative))
            && let Err(error) = std::fs::remove_file(&path)
        {
            eprintln!(
                "Atlas could not remove orphan artwork {}: {error}",
                path.display()
            );
        }
    }
}

#[cfg(test)]
mod tests {
    use image::{ImageBuffer, ImageFormat, Rgb};

    use super::*;

    #[test]
    fn only_allows_known_https_cover_sources() {
        assert!(
            validate_source("https://covers.openlibrary.org/b/id/123-L.jpg?default=false").is_ok()
        );
        assert!(validate_source("http://covers.openlibrary.org/b/id/123-L.jpg").is_err());
        assert!(validate_source(
            "https://coverartarchive.org/release/3dc1f2f0-2b4b-4f88-8d6d-4e0244bbec43/front-1200"
        )
        .is_ok());
        assert!(validate_source("https://example.com/cover.jpg").is_err());
    }

    #[test]
    fn creates_bounded_card_and_detail_variants() {
        let directory = tempfile::tempdir().expect("temporary artwork directory");
        let image =
            DynamicImage::ImageRgb8(ImageBuffer::from_pixel(2_000, 3_000, Rgb([25, 80, 120])));
        let mut source = Cursor::new(Vec::new());
        image
            .write_to(&mut source, ImageFormat::Png)
            .expect("source image");

        let asset = process_source(directory.path(), source.get_ref()).expect("processed artwork");
        let card = image::open(directory.path().join(&asset.card_file)).expect("card artwork");
        let detail =
            image::open(directory.path().join(&asset.detail_file)).expect("detail artwork");

        assert_eq!(card.dimensions(), (420, 630));
        assert_eq!(detail.dimensions(), (1_200, 1_800));
        assert!(asset.card_bytes < source.get_ref().len() as u64);
        assert!(asset.detail_bytes < source.get_ref().len() as u64);
    }

    #[tokio::test]
    #[ignore = "downloads a real Open Library cover"]
    async fn live_download_stores_a_real_cover() {
        let directory = tempfile::tempdir().expect("temporary artwork directory");
        let store = ArtworkStore::new(directory.path().to_owned()).expect("artwork store");
        let asset = store
            .import_remote("https://covers.openlibrary.org/b/id/11481354-L.jpg?default=false")
            .await
            .expect("live artwork request")
            .expect("known cover");

        assert!(directory.path().join(asset.card_file).is_file());
        assert!(directory.path().join(asset.detail_file).is_file());
    }

    #[tokio::test]
    #[ignore = "downloads a real Cover Art Archive cover"]
    async fn live_download_stores_a_cover_art_archive_cover() {
        let directory = tempfile::tempdir().expect("temporary artwork directory");
        let store = ArtworkStore::new(directory.path().to_owned()).expect("artwork store");
        let asset = store
            .import_remote(
                "https://coverartarchive.org/release/bee5e0cd-1767-4a8e-9578-6455e87ba60b/front-1200",
            )
            .await
            .expect("live artwork request")
            .expect("known cover");

        assert!(directory.path().join(asset.card_file).is_file());
        assert!(directory.path().join(asset.detail_file).is_file());
    }
}
