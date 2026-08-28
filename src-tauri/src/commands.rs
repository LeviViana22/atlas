use std::path::PathBuf;

use tauri::State;

use crate::{
    artwork::ArtworkStore,
    catalog::{
        CatalogEditionCandidate, CatalogProviderDescriptor, CatalogSearchPage,
        CatalogSearchRequest, CatalogSearchResult, CatalogService,
    },
    database::Database,
    error::CommandError,
    models::{
        ActivityEvent, AddCollectionInput, AddLibraryEntryInput, BootstrapLibraryInput, Collection,
        EditLibraryRecordInput, LibraryWork, UpdateCollectionInput, UpdateLibraryEntryInput,
        WorkContents,
    },
};

type CommandResult<T> = Result<T, CommandError>;

#[tauri::command]
pub fn initialize_library(
    database: State<'_, Database>,
    input: BootstrapLibraryInput,
) -> CommandResult<bool> {
    database.initialize_library(input).map_err(Into::into)
}

#[tauri::command]
pub fn list_library_works(database: State<'_, Database>) -> CommandResult<Vec<LibraryWork>> {
    database.list_library_works().map_err(Into::into)
}

#[tauri::command]
pub fn get_work_details(
    database: State<'_, Database>,
    work_id: String,
) -> CommandResult<Option<LibraryWork>> {
    database.get_work_details(&work_id).map_err(Into::into)
}

#[tauri::command]
pub fn get_work_contents(
    database: State<'_, Database>,
    work_id: String,
) -> CommandResult<Option<WorkContents>> {
    database.get_work_contents(&work_id).map_err(Into::into)
}

#[tauri::command]
pub fn list_activity(database: State<'_, Database>) -> CommandResult<Vec<ActivityEvent>> {
    database.list_activity().map_err(Into::into)
}

#[tauri::command]
pub async fn add_library_entry(
    database: State<'_, Database>,
    artwork: State<'_, ArtworkStore>,
    input: AddLibraryEntryInput,
) -> CommandResult<LibraryWork> {
    let manual_artwork_asset = match input.artwork_source_path.as_deref() {
        Some(source) => Some(artwork.import_local(&PathBuf::from(source)).await?),
        None => None,
    };
    let provider_artwork_asset = if manual_artwork_asset.is_none() {
        match input.artwork_source_url.as_deref() {
            Some(source) => match artwork.import_remote(source).await {
                Ok(asset) => asset,
                Err(error) => {
                    eprintln!("Atlas could not cache provider artwork: {error}");
                    None
                }
            },
            None => None,
        }
    } else {
        None
    };
    let result = database.add_library_entry_with_artwork(
        input,
        provider_artwork_asset,
        manual_artwork_asset,
    );
    if result.is_err() {
        cleanup_orphan_artwork(&database, &artwork);
    }
    result.map_err(Into::into)
}

#[tauri::command]
pub async fn optimize_legacy_artwork(
    database: State<'_, Database>,
    artwork: State<'_, ArtworkStore>,
) -> CommandResult<usize> {
    let legacy_files = database.list_legacy_artwork_files()?;
    let mut migrated = 0;
    for (work_id, filename) in legacy_files {
        let source = database.artwork_path(&filename);
        match artwork.import_local(&source).await {
            Ok(asset) => {
                if let Some(legacy_filename) =
                    database.adopt_legacy_provider_artwork(&work_id, &asset)?
                {
                    artwork.remove_legacy_file(&legacy_filename);
                    migrated += 1;
                }
            }
            Err(error) => eprintln!("Atlas could not optimize legacy artwork: {error}"),
        }
    }
    for (work_id, source) in database.list_missing_provider_artwork_sources()? {
        match artwork.import_remote(&source).await {
            Ok(Some(asset)) if database.attach_provider_artwork(&work_id, &asset)? => {
                migrated += 1;
            }
            Ok(_) => {}
            Err(error) => eprintln!("Atlas could not backfill provider artwork: {error}"),
        }
    }
    cleanup_orphan_artwork(&database, &artwork);
    Ok(migrated)
}

#[tauri::command]
pub async fn replace_work_artwork(
    database: State<'_, Database>,
    artwork: State<'_, ArtworkStore>,
    work_id: String,
    source_path: String,
) -> CommandResult<LibraryWork> {
    let asset = artwork.import_local(&PathBuf::from(source_path)).await?;
    let result = database.replace_work_artwork(&work_id, &asset);
    if result.is_err() {
        cleanup_orphan_artwork(&database, &artwork);
    }
    let (work, unused) = result?;
    artwork.remove_files(&unused);
    Ok(work)
}

fn cleanup_orphan_artwork(database: &Database, artwork: &ArtworkStore) {
    match database.list_managed_artwork_files() {
        Ok(files) => artwork.remove_orphan_files(&files),
        Err(error) => eprintln!("Atlas could not inspect managed artwork: {error}"),
    }
}

#[tauri::command]
pub fn restore_provider_artwork(
    database: State<'_, Database>,
    artwork: State<'_, ArtworkStore>,
    work_id: String,
) -> CommandResult<LibraryWork> {
    let (work, unused) = database.restore_provider_artwork(&work_id)?;
    artwork.remove_files(&unused);
    Ok(work)
}

#[tauri::command]
pub fn update_library_entry(
    database: State<'_, Database>,
    work_id: String,
    patch: UpdateLibraryEntryInput,
) -> CommandResult<LibraryWork> {
    database
        .update_library_entry(&work_id, patch)
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_library_entry(
    database: State<'_, Database>,
    artwork: State<'_, ArtworkStore>,
    work_id: String,
) -> CommandResult<()> {
    let unused = database.delete_library_entry(&work_id)?;
    artwork.remove_files(&unused);
    Ok(())
}

#[tauri::command]
pub fn edit_library_record(
    database: State<'_, Database>,
    work_id: String,
    input: EditLibraryRecordInput,
) -> CommandResult<LibraryWork> {
    database
        .edit_library_record(&work_id, input)
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_collections(database: State<'_, Database>) -> CommandResult<Vec<Collection>> {
    database.list_collections().map_err(Into::into)
}

#[tauri::command]
pub fn get_collection(
    database: State<'_, Database>,
    collection_id: String,
) -> CommandResult<Option<Collection>> {
    database.get_collection(&collection_id).map_err(Into::into)
}

#[tauri::command]
pub fn add_collection(
    database: State<'_, Database>,
    input: AddCollectionInput,
) -> CommandResult<Collection> {
    database.add_collection(input).map_err(Into::into)
}

#[tauri::command]
pub fn update_collection(
    database: State<'_, Database>,
    collection_id: String,
    patch: UpdateCollectionInput,
) -> CommandResult<Collection> {
    database
        .update_collection(&collection_id, patch)
        .map_err(Into::into)
}

#[tauri::command]
pub fn delete_collection(
    database: State<'_, Database>,
    collection_id: String,
) -> CommandResult<()> {
    database
        .delete_collection(&collection_id)
        .map_err(Into::into)
}

#[tauri::command]
pub fn list_catalog_providers(
    catalog: State<'_, CatalogService>,
) -> Vec<CatalogProviderDescriptor> {
    catalog.list_providers()
}

#[tauri::command]
pub async fn search_catalog(
    catalog: State<'_, CatalogService>,
    request: CatalogSearchRequest,
) -> CommandResult<CatalogSearchPage> {
    catalog.search(request).await.map_err(Into::into)
}

#[tauri::command]
pub async fn hydrate_catalog_edition(
    catalog: State<'_, CatalogService>,
    edition: CatalogEditionCandidate,
) -> CommandResult<CatalogEditionCandidate> {
    catalog.hydrate_edition(edition).await.map_err(Into::into)
}

#[tauri::command]
pub async fn hydrate_catalog_result(
    catalog: State<'_, CatalogService>,
    result: CatalogSearchResult,
) -> CommandResult<CatalogSearchResult> {
    catalog.hydrate_result(result).await.map_err(Into::into)
}
