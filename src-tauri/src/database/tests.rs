use super::Database;
use crate::{
    artwork::ArtworkAsset,
    models::{
        AddCollectionInput, AddLibraryEntryInput, EditLibraryRecordInput, EditionMetadata,
        ProviderReference, UpdateCollectionInput, UpdateEditionMetadataInput,
        UpdateLibraryEntryInput, UpdateWorkMetadataInput, WorkContentItem, WorkContents,
        WorkDetail, WorkProgress,
    },
};

fn entry_input(title: &str) -> AddLibraryEntryInput {
    AddLibraryEntryInput {
        alternate_title: None,
        artwork_index: Some(0),
        artwork_source_path: None,
        artwork_source_url: None,
        contents: None,
        creator: "Test Creator".into(),
        description: Some("A persisted work.".into()),
        edition: Some(crate::models::EditionInput {
            details: vec![WorkDetail {
                label: "Pages".into(),
                value: "240".into(),
            }],
            label: "Hardcover".into(),
            metadata: EditionMetadata {
                catalog_numbers: Vec::new(),
                countries: Vec::new(),
                identifiers: [("ISBN-13".into(), vec!["9780000000001".into()])]
                    .into_iter()
                    .collect(),
                labels: Vec::new(),
                languages: vec!["en".into()],
                page_count: Some(240),
                physical_format: Some("Hardcover".into()),
                publishers: vec!["Atlas Press".into()],
                release_date: Some("2026".into()),
                release_status: None,
                subtitle: None,
                title: Some(title.into()),
                track_count: None,
            },
            provider: None,
        }),
        genres: vec!["Essays".into()],
        kind: "book".into(),
        progress: Some(WorkProgress {
            current: 20.0,
            total: 240.0,
            unit: "pages".into(),
        }),
        rating: Some(9.0),
        status: "in-progress".into(),
        suggested_id: None,
        title: title.into(),
        year: Some(2026),
    }
}

#[test]
fn persists_anime_as_a_first_class_media_kind() {
    let database = Database::open_in_memory().expect("database");
    let mut input = entry_input("Neon Reverie");
    input.kind = "anime".into();
    input.creator = "Studio Meridian".into();
    input.progress = Some(WorkProgress {
        current: 3.0,
        total: 12.0,
        unit: "episodes".into(),
    });

    let created = database.add_library_entry(input).expect("anime entry");

    assert_eq!(created.kind, "anime");
    assert_eq!(created.progress.expect("episode progress").unit, "episodes");
}

#[test]
fn persists_imported_album_metadata_and_tracklists() {
    let database = Database::open_in_memory().expect("database");
    let mut input = entry_input("Kind of Blue");
    input.kind = "album".into();
    input.creator = "Miles Davis".into();
    input.contents = Some(WorkContents {
        heading: "Track list".into(),
        summary: "2 tracks · 19:11".into(),
        items: vec![WorkContentItem {
            id: "recording-so-what".into(),
            index: "A1".into(),
            title: "So What".into(),
            length: Some("9:22".into()),
            state: "upcoming".into(),
        }],
    });
    let metadata = &mut input.edition.as_mut().expect("edition").metadata;
    metadata.labels = vec!["Columbia".into()];
    metadata.catalog_numbers = vec!["CL 1355".into()];
    metadata.countries = vec!["US".into()];
    metadata.release_status = Some("Official".into());
    metadata.track_count = Some(2);

    let created = database.add_library_entry(input).expect("album import");
    let stored_metadata = created.edition_metadata.expect("album metadata");
    let contents = database
        .get_work_contents(&created.id)
        .expect("contents query")
        .expect("track list");

    assert_eq!(stored_metadata.labels, vec!["Columbia"]);
    assert_eq!(stored_metadata.catalog_numbers, vec!["CL 1355"]);
    assert_eq!(stored_metadata.track_count, Some(2));
    assert_eq!(contents.heading, "Track list");
    assert_eq!(contents.items[0].title, "So What");
}

#[test]
fn persists_library_updates_and_activity() {
    let database = Database::open_in_memory().expect("database");
    let created = database
        .add_library_entry(entry_input("A Test Book"))
        .expect("create entry");
    assert_eq!(created.id, "a-test-book");

    let updated = database
        .update_library_entry(
            &created.id,
            UpdateLibraryEntryInput {
                clear_progress: false,
                clear_rating: false,
                favorite: Some(true),
                progress: None,
                rating: None,
                status: Some("completed".into()),
            },
        )
        .expect("update entry");
    assert_eq!(updated.status, "completed");
    assert_eq!(updated.progress.expect("progress").current, 240.0);
    assert_eq!(database.list_activity().expect("activity").len(), 2);
}

#[test]
fn persists_user_metadata_overrides_and_can_clear_personal_values() {
    let database = Database::open_in_memory().expect("database");
    let created = database
        .add_library_entry(entry_input("Original title"))
        .expect("create entry");

    let updated = database
        .edit_library_record(
            &created.id,
            EditLibraryRecordInput {
                metadata: UpdateWorkMetadataInput {
                    alternate_title: Some("Alternate title".into()),
                    creator: "Edited Creator".into(),
                    description: "Edited description.".into(),
                    edition: Some(UpdateEditionMetadataInput {
                        details: vec![WorkDetail {
                            label: "Language".into(),
                            value: "English".into(),
                        }],
                        label: "English paperback".into(),
                        metadata: EditionMetadata {
                            catalog_numbers: Vec::new(),
                            countries: Vec::new(),
                            identifiers: [("ISBN-13".into(), vec!["9780000000002".into()])]
                                .into_iter()
                                .collect(),
                            labels: Vec::new(),
                            languages: vec!["en".into()],
                            page_count: Some(224),
                            physical_format: Some("Paperback".into()),
                            publishers: vec!["Atlas Press".into()],
                            release_date: Some("2024".into()),
                            release_status: None,
                            subtitle: None,
                            title: Some("Edited title".into()),
                            track_count: None,
                        },
                    }),
                    genres: vec!["Fiction".into(), "Memory".into()],
                    kind: "book".into(),
                    title: "Edited title".into(),
                    year: Some(2024),
                },
                personal: UpdateLibraryEntryInput {
                    clear_progress: true,
                    clear_rating: true,
                    favorite: Some(true),
                    progress: None,
                    rating: None,
                    status: Some("planned".into()),
                },
            },
        )
        .expect("edit record");

    assert_eq!(updated.title, "Edited title");
    assert_eq!(updated.alternate_title.as_deref(), Some("Alternate title"));
    assert_eq!(updated.creator, "Edited Creator");
    assert_eq!(updated.edition_label.as_deref(), Some("English paperback"));
    assert_eq!(
        updated
            .edition_metadata
            .as_ref()
            .expect("edition metadata")
            .identifiers["ISBN-13"],
        vec!["9780000000002"]
    );
    assert_eq!(updated.genres, vec!["Fiction", "Memory"]);
    assert!(updated.favorite);
    assert!(updated.progress.is_none());
    assert!(updated.rating.is_none());
    assert_eq!(updated.status, "planned");
}

#[test]
fn persists_collection_membership_in_order() {
    let database = Database::open_in_memory().expect("database");
    let first = database
        .add_library_entry(entry_input("First"))
        .expect("first entry");
    let second = database
        .add_library_entry(entry_input("Second"))
        .expect("second entry");
    let collection = database
        .add_collection(AddCollectionInput {
            description: Some("Two works".into()),
            entry_ids: vec![
                second.entry_id.expect("second id"),
                first.entry_id.expect("first id"),
            ],
            name: "Test shelf".into(),
        })
        .expect("collection");
    assert_eq!(collection.entry_ids.len(), 2);
    assert!(
        database
            .get_collection(&collection.id)
            .expect("get collection")
            .is_some()
    );
}

#[test]
fn updates_and_deletes_collections_without_deleting_library_entries() {
    let database = Database::open_in_memory().expect("database");
    let created = database
        .add_library_entry(entry_input("Collection Work"))
        .expect("entry");
    let collection = database
        .add_collection(AddCollectionInput {
            description: Some("Initial".into()),
            entry_ids: vec![created.entry_id.clone().expect("entry id")],
            name: "Original shelf".into(),
        })
        .expect("collection");

    let updated = database
        .update_collection(
            &collection.id,
            UpdateCollectionInput {
                description: Some("Updated".into()),
                entry_ids: Some(vec![]),
                name: Some("Renamed shelf".into()),
            },
        )
        .expect("update collection");
    assert_eq!(updated.name, "Renamed shelf");
    assert_eq!(updated.description, "Updated");
    assert!(updated.entry_ids.is_empty());

    database
        .delete_collection(&collection.id)
        .expect("delete collection");
    assert!(
        database
            .get_collection(&collection.id)
            .expect("collection lookup")
            .is_none()
    );
    assert!(
        database
            .get_work_details(&created.id)
            .expect("work lookup")
            .is_some()
    );
}

#[test]
fn deleting_a_work_cascades_its_personal_data() {
    let database = Database::open_in_memory().expect("database");
    let created = database
        .add_library_entry(entry_input("Disposable Work"))
        .expect("entry");
    let entry_id = created.entry_id.clone().expect("entry id");
    let collection = database
        .add_collection(AddCollectionInput {
            description: None,
            entry_ids: vec![entry_id.clone()],
            name: "Temporary shelf".into(),
        })
        .expect("collection");

    database
        .delete_library_entry(&created.id)
        .expect("delete entry");

    assert!(
        database
            .get_work_details(&created.id)
            .expect("work lookup")
            .is_none()
    );
    assert!(
        database
            .get_collection(&collection.id)
            .expect("collection lookup")
            .expect("collection")
            .entry_ids
            .is_empty()
    );
    assert!(
        database
            .list_activity()
            .expect("activity")
            .iter()
            .all(|event| event.entry_id != entry_id)
    );
}

#[test]
fn keeps_library_data_after_reopening_the_database_file() {
    let directory = tempfile::tempdir().expect("temporary directory");
    let path = directory.path().join("atlas.sqlite3");

    {
        let database = Database::open(&path).expect("open database");
        database
            .add_library_entry(entry_input("Persistent Book"))
            .expect("create entry");
    }

    let reopened = Database::open(&path).expect("reopen database");
    let works = reopened.list_library_works().expect("list works");
    assert_eq!(works.len(), 1);
    assert_eq!(works[0].title, "Persistent Book");
    assert_eq!(reopened.list_activity().expect("activity").len(), 1);
}

#[test]
fn returns_cached_and_compatible_open_library_artwork() {
    let directory = tempfile::tempdir().expect("temporary directory");
    let path = directory.path().join("atlas.sqlite3");
    let database = Database::open(&path).expect("open database");
    let mut input = entry_input("Provider Book");
    input.artwork_source_url =
        Some("https://covers.openlibrary.org/b/id/42-L.jpg?default=false".to_owned());
    input.edition.as_mut().expect("edition").provider = Some(ProviderReference {
        provider_id: "open-library".to_owned(),
        external_id: "OL123M".to_owned(),
    });

    let created = database
        .add_library_entry_with_artwork(
            input,
            Some(ArtworkAsset {
                id: "provider-cover".to_owned(),
                card_file: "assets/provider-card.jpg".to_owned(),
                detail_file: "assets/provider-detail.jpg".to_owned(),
                width: 800,
                height: 1_200,
                card_bytes: 10_000,
                detail_bytes: 40_000,
            }),
            None,
        )
        .expect("create provider entry");

    assert_eq!(
        created.artwork_path.as_deref(),
        Some(
            directory
                .path()
                .join("artwork")
                .join("assets/provider-detail.jpg")
                .to_string_lossy()
                .as_ref()
        )
    );
    assert_eq!(
        created.artwork_url.as_deref(),
        Some("https://covers.openlibrary.org/b/id/42-L.jpg?default=false")
    );

    let mut legacy_input = entry_input("Legacy Provider Book");
    legacy_input.edition.as_mut().expect("edition").provider = Some(ProviderReference {
        provider_id: "open-library".to_owned(),
        external_id: "OL456M".to_owned(),
    });
    let legacy = database
        .add_library_entry(legacy_input)
        .expect("create legacy provider entry");
    assert_eq!(
        legacy.artwork_url.as_deref(),
        Some("https://covers.openlibrary.org/b/olid/OL456M-L.jpg?default=false")
    );
}

#[test]
fn manual_artwork_can_replace_and_restore_provider_artwork() {
    let database = Database::open_in_memory().expect("open database");
    let provider = ArtworkAsset {
        id: "provider-artwork".to_owned(),
        card_file: "assets/provider-card.jpg".to_owned(),
        detail_file: "assets/provider-detail.jpg".to_owned(),
        width: 800,
        height: 1_200,
        card_bytes: 10_000,
        detail_bytes: 40_000,
    };
    let manual = ArtworkAsset {
        id: "manual-artwork".to_owned(),
        card_file: "assets/manual-card.jpg".to_owned(),
        detail_file: "assets/manual-detail.jpg".to_owned(),
        width: 1_000,
        height: 1_500,
        card_bytes: 12_000,
        detail_bytes: 48_000,
    };
    let created = database
        .add_library_entry_with_artwork(entry_input("Artwork Book"), Some(provider), None)
        .expect("create provider entry");

    let (replaced, unused) = database
        .replace_work_artwork(&created.id, &manual)
        .expect("replace artwork");
    assert_eq!(replaced.artwork_origin, "manual");
    assert!(replaced.provider_artwork_available);
    assert!(unused.is_empty());

    let (restored, unused) = database
        .restore_provider_artwork(&created.id)
        .expect("restore provider artwork");
    assert_eq!(restored.artwork_origin, "provider");
    assert_eq!(unused.len(), 1);
    assert_eq!(unused[0].detail_file, "assets/manual-detail.jpg");
}
