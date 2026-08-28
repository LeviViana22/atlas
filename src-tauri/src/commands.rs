use tauri::State;

use crate::{
    database::Database,
    error::CommandError,
    models::{
        ActivityEvent, AddCollectionInput, AddLibraryEntryInput, BootstrapLibraryInput, Collection,
        LibraryWork, UpdateCollectionInput, UpdateLibraryEntryInput, WorkContents,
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
pub fn add_library_entry(
    database: State<'_, Database>,
    input: AddLibraryEntryInput,
) -> CommandResult<LibraryWork> {
    database.add_library_entry(input).map_err(Into::into)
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
pub fn delete_library_entry(database: State<'_, Database>, work_id: String) -> CommandResult<()> {
    database.delete_library_entry(&work_id).map_err(Into::into)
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
