mod artwork;
mod catalog;
mod commands;
mod database;
mod error;
mod models;

use std::fs;

use artwork::ArtworkStore;
use catalog::CatalogService;
use database::Database;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;
            let database = Database::open(&app_data_dir.join("atlas.sqlite3"))?;
            let artwork = ArtworkStore::new(app_data_dir.join("artwork"))?;
            let catalog = CatalogService::default_providers()?;
            app.manage(database);
            app.manage(artwork);
            app.manage(catalog);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::initialize_library,
            commands::list_library_works,
            commands::get_work_details,
            commands::get_work_contents,
            commands::list_activity,
            commands::add_library_entry,
            commands::optimize_legacy_artwork,
            commands::replace_work_artwork,
            commands::restore_provider_artwork,
            commands::update_library_entry,
            commands::edit_library_record,
            commands::delete_library_entry,
            commands::list_collections,
            commands::get_collection,
            commands::add_collection,
            commands::update_collection,
            commands::delete_collection,
            commands::list_catalog_providers,
            commands::search_catalog,
            commands::hydrate_catalog_result,
            commands::hydrate_catalog_edition,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
