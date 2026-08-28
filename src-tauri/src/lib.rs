mod commands;
mod database;
mod error;
mod models;

use std::fs;

use database::Database;
use tauri::Manager;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let app_data_dir = app.path().app_data_dir()?;
            fs::create_dir_all(&app_data_dir)?;
            let database = Database::open(&app_data_dir.join("atlas.sqlite3"))?;
            app.manage(database);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::initialize_library,
            commands::list_library_works,
            commands::get_work_details,
            commands::get_work_contents,
            commands::list_activity,
            commands::add_library_entry,
            commands::update_library_entry,
            commands::delete_library_entry,
            commands::list_collections,
            commands::get_collection,
            commands::add_collection,
            commands::update_collection,
            commands::delete_collection,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
