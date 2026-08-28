use std::collections::{HashMap, HashSet};

use serde::Deserialize;

use crate::models::{EditionMetadata, ProviderReference, WorkDetail};

use super::OPEN_LIBRARY_ID;
use crate::catalog::error::{CatalogError, CatalogResult};
use crate::catalog::models::{
    CatalogArtwork, CatalogEditionCandidate, CatalogSearchFacets, CatalogSearchPage,
    CatalogSearchResult,
};

#[derive(Debug, Deserialize)]
pub(super) struct OpenLibrarySearchResponse {
    #[serde(default)]
    docs: Vec<OpenLibraryWorkDocument>,
    #[serde(default, rename = "numFound")]
    num_found: usize,
    #[serde(default)]
    start: usize,
}

#[derive(Debug, Deserialize)]
struct OpenLibraryWorkDocument {
    #[serde(default)]
    author_name: Vec<String>,
    cover_i: Option<i64>,
    editions: Option<OpenLibraryEditions>,
    first_publish_year: Option<i64>,
    first_sentence: Option<OneOrManyStrings>,
    key: String,
    #[serde(default)]
    language: Vec<String>,
    number_of_pages_median: Option<i64>,
    #[serde(default)]
    subject: Vec<String>,
    title: String,
}

#[derive(Debug, Deserialize)]
struct OpenLibraryEditions {
    #[serde(default)]
    docs: Vec<OpenLibraryEditionDocument>,
}

#[derive(Debug, Deserialize)]
struct OpenLibraryEditionDocument {
    cover_i: Option<i64>,
    #[serde(default)]
    isbn: Vec<String>,
    key: String,
    #[serde(default)]
    language: Vec<String>,
    number_of_pages: Option<i64>,
    physical_format: Option<String>,
    publish_date: Option<OneOrManyStrings>,
    #[serde(default)]
    publisher: Vec<String>,
    subtitle: Option<String>,
    title: Option<String>,
}

#[derive(Debug, Deserialize)]
pub(super) struct OpenLibraryEditionRecord {
    #[serde(default)]
    covers: Vec<i64>,
    #[serde(default)]
    isbn_10: Vec<String>,
    #[serde(default)]
    isbn_13: Vec<String>,
    key: String,
    #[serde(default)]
    languages: Vec<OpenLibraryLanguageReference>,
    number_of_pages: Option<i64>,
    physical_format: Option<String>,
    publish_date: Option<String>,
    #[serde(default)]
    publishers: Vec<String>,
    subtitle: Option<String>,
    title: Option<String>,
}

#[derive(Debug, Deserialize)]
struct OpenLibraryLanguageReference {
    key: String,
}

#[derive(Debug, Deserialize)]
#[serde(untagged)]
enum OneOrManyStrings {
    One(String),
    Many(Vec<String>),
}

pub(super) fn normalize_response(response: OpenLibrarySearchResponse) -> CatalogSearchPage {
    let returned_count = response.docs.len();
    let mut items = Vec::with_capacity(returned_count);
    for document in response.docs {
        if let Some(result) = normalize_work(document) {
            items.push(result);
        }
    }

    let next_offset = response.start + returned_count;
    let next_cursor = (next_offset < response.num_found).then(|| next_offset.to_string());
    let mut facets = CatalogSearchFacets {
        total: response.num_found,
        ..Default::default()
    };
    facets
        .kind_counts
        .insert("book".to_owned(), response.num_found);
    facets
        .provider_counts
        .insert(OPEN_LIBRARY_ID.to_owned(), response.num_found);

    CatalogSearchPage {
        facets,
        items,
        next_cursor,
        total: response.num_found,
    }
}

fn normalize_work(document: OpenLibraryWorkDocument) -> Option<CatalogSearchResult> {
    let external_id = strip_open_library_key(&document.key, "/works/")?;
    let title = document.title.trim();
    if title.is_empty() {
        return None;
    }

    let provider = ProviderReference {
        external_id: external_id.clone(),
        provider_id: OPEN_LIBRARY_ID.to_owned(),
    };
    let languages = normalize_languages(&document.language);
    let artwork = document.cover_i.map(catalog_artwork);
    let mut details = Vec::new();
    if let Some(pages) = document.number_of_pages_median {
        details.push(WorkDetail {
            label: "Pages".to_owned(),
            value: pages.to_string(),
        });
    }
    if let Some(year) = document.first_publish_year {
        details.push(WorkDetail {
            label: "First published".to_owned(),
            value: year.to_string(),
        });
    }
    details.push(WorkDetail {
        label: "Open Library ID".to_owned(),
        value: external_id.clone(),
    });

    let editions = normalize_editions(document.editions, title, &provider, &languages);
    let creator = document
        .author_name
        .into_iter()
        .map(|author| author.trim().to_owned())
        .filter(|author| !author.is_empty())
        .collect::<Vec<_>>()
        .join(", ");
    Some(CatalogSearchResult {
        artwork,
        creator: if creator.is_empty() {
            "Unknown author".to_owned()
        } else {
            creator
        },
        description: first_sentence(document.first_sentence),
        details,
        editions,
        genres: normalize_subjects(document.subject),
        key: format!("{OPEN_LIBRARY_ID}:{external_id}"),
        kind: "book".to_owned(),
        languages,
        needs_hydration: false,
        provider,
        title: title.to_owned(),
        year: document.first_publish_year,
    })
}

fn normalize_editions(
    editions: Option<OpenLibraryEditions>,
    work_title: &str,
    work_provider: &ProviderReference,
    work_languages: &[String],
) -> Vec<CatalogEditionCandidate> {
    let candidates = editions
        .into_iter()
        .flat_map(|editions| editions.docs)
        .filter_map(|edition| {
            let external_id = strip_open_library_key(&edition.key, "/books/")?;
            let languages = normalize_languages(&edition.language);
            let language = languages.first().or(work_languages.first());
            let edition_title = edition.title.as_deref().unwrap_or(work_title).trim();
            let release_date = first_string(edition.publish_date);
            let identifiers = normalize_identifiers(edition.isbn);
            let metadata = EditionMetadata {
                catalog_numbers: Vec::new(),
                countries: Vec::new(),
                identifiers,
                labels: Vec::new(),
                languages: languages.clone(),
                page_count: edition.number_of_pages.filter(|pages| *pages > 0),
                physical_format: clean_optional(edition.physical_format),
                publishers: clean_strings(edition.publisher),
                release_date,
                release_status: None,
                subtitle: clean_optional(edition.subtitle),
                title: (!edition_title.is_empty()).then(|| edition_title.to_owned()),
                track_count: None,
            };
            let label = edition_label(&metadata, work_title, language.map(String::as_str));
            let mut details = Vec::new();
            if let Some(language) = language {
                details.push(WorkDetail {
                    label: "Language".to_owned(),
                    value: language_label(language).to_owned(),
                });
            }
            details.push(WorkDetail {
                label: "Open Library edition".to_owned(),
                value: external_id.clone(),
            });
            Some(CatalogEditionCandidate {
                artwork: edition.cover_i.map(catalog_artwork),
                contents: None,
                details,
                id: external_id.clone(),
                is_hydrated: false,
                label,
                metadata,
                provider: Some(ProviderReference {
                    external_id,
                    provider_id: OPEN_LIBRARY_ID.to_owned(),
                }),
            })
        })
        .take(5)
        .collect::<Vec<_>>();

    if candidates.is_empty() {
        vec![CatalogEditionCandidate {
            artwork: None,
            contents: None,
            details: Vec::new(),
            id: work_provider.external_id.clone(),
            is_hydrated: true,
            label: "Open Library work".to_owned(),
            metadata: EditionMetadata {
                languages: work_languages.to_vec(),
                title: Some(work_title.to_owned()),
                ..Default::default()
            },
            provider: Some(work_provider.clone()),
        }]
    } else {
        candidates
    }
}

pub(super) fn normalize_edition_record(
    record: OpenLibraryEditionRecord,
    candidate: &CatalogEditionCandidate,
) -> CatalogResult<CatalogEditionCandidate> {
    let external_id = strip_open_library_key(&record.key, "/books/").ok_or_else(|| {
        CatalogError::InvalidReference("Open Library returned an invalid edition ID".into())
    })?;
    if external_id != candidate.id {
        return Err(CatalogError::InvalidReference(
            "Open Library returned a different edition".into(),
        ));
    }

    let languages = normalize_languages(
        &record
            .languages
            .into_iter()
            .filter_map(|language| strip_open_library_key(&language.key, "/languages/"))
            .collect::<Vec<_>>(),
    );
    let mut identifiers = HashMap::new();
    insert_identifiers(&mut identifiers, "ISBN-10", record.isbn_10);
    insert_identifiers(&mut identifiers, "ISBN-13", record.isbn_13);
    let title = clean_optional(record.title).or_else(|| candidate.metadata.title.clone());
    let metadata = EditionMetadata {
        catalog_numbers: candidate.metadata.catalog_numbers.clone(),
        countries: candidate.metadata.countries.clone(),
        identifiers: merge_identifiers(&candidate.metadata.identifiers, identifiers),
        labels: candidate.metadata.labels.clone(),
        languages: prefer_values(languages, &candidate.metadata.languages),
        page_count: record
            .number_of_pages
            .filter(|pages| *pages > 0)
            .or(candidate.metadata.page_count),
        physical_format: clean_optional(record.physical_format)
            .or_else(|| candidate.metadata.physical_format.clone()),
        publishers: prefer_values(
            clean_strings(record.publishers),
            &candidate.metadata.publishers,
        ),
        release_date: clean_optional(record.publish_date)
            .or_else(|| candidate.metadata.release_date.clone()),
        release_status: candidate.metadata.release_status.clone(),
        subtitle: clean_optional(record.subtitle).or_else(|| candidate.metadata.subtitle.clone()),
        title,
        track_count: candidate.metadata.track_count,
    };
    let language = metadata.languages.first().map(String::as_str);
    let label = edition_label(&metadata, "", language);

    Ok(CatalogEditionCandidate {
        artwork: record
            .covers
            .into_iter()
            .next()
            .map(catalog_artwork)
            .or_else(|| candidate.artwork.clone()),
        contents: candidate.contents.clone(),
        details: candidate.details.clone(),
        id: candidate.id.clone(),
        is_hydrated: true,
        label,
        metadata,
        provider: candidate.provider.clone(),
    })
}

pub(super) fn normalize_query(query: &str, language: Option<&str>) -> String {
    let trimmed = query.trim();
    let base_query = if trimmed.contains(':') {
        trimmed.to_owned()
    } else {
        let identifier = trimmed
            .chars()
            .filter(|character| !matches!(character, '-' | ' '))
            .collect::<String>();
        if matches!(identifier.len(), 10 | 13)
            && identifier
                .chars()
                .all(|character| character.is_ascii_digit() || character == 'X' || character == 'x')
        {
            format!("isbn:{identifier}")
        } else {
            trimmed.to_owned()
        }
    };

    if let Some(language) = language.and_then(open_library_language_code) {
        format!("{base_query} language:{language}")
    } else {
        base_query
    }
}

fn open_library_language_code(language: &str) -> Option<&str> {
    match language {
        "de" => Some("ger"),
        "en" => Some("eng"),
        "es" => Some("spa"),
        "fr" => Some("fre"),
        "it" => Some("ita"),
        "ja" => Some("jpn"),
        "pt" => Some("por"),
        _ => None,
    }
}

fn strip_open_library_key(key: &str, prefix: &str) -> Option<String> {
    key.strip_prefix(prefix)
        .filter(|value| !value.is_empty())
        .map(str::to_owned)
}

fn normalize_languages(languages: &[String]) -> Vec<String> {
    let mut seen = HashSet::new();
    languages
        .iter()
        .map(|language| match language.as_str() {
            "eng" => "en",
            "fre" | "fra" => "fr",
            "ger" | "deu" => "de",
            "ita" => "it",
            "jpn" => "ja",
            "por" => "pt",
            "spa" => "es",
            value => value,
        })
        .filter(|language| seen.insert((*language).to_owned()))
        .map(str::to_owned)
        .collect()
}

fn normalize_subjects(subjects: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    subjects
        .into_iter()
        .filter_map(|subject| {
            let trimmed = subject.trim();
            let normalized = trimmed.to_lowercase();
            (!trimmed.is_empty()
                && trimmed.len() <= 60
                && !normalized.starts_with("nyt:")
                && !normalized.starts_with("award:")
                && seen.insert(normalized))
            .then(|| trimmed.to_owned())
        })
        .take(6)
        .collect()
}

fn first_sentence(value: Option<OneOrManyStrings>) -> String {
    match value {
        Some(OneOrManyStrings::One(value)) => value,
        Some(OneOrManyStrings::Many(values)) => values.into_iter().next().unwrap_or_default(),
        None => String::new(),
    }
}

fn catalog_artwork(cover_id: i64) -> CatalogArtwork {
    CatalogArtwork {
        placeholder_index: None,
        preview_url: Some(format!(
            "https://covers.openlibrary.org/b/id/{cover_id}-M.jpg?default=false"
        )),
        source_url: Some(format!(
            "https://covers.openlibrary.org/b/id/{cover_id}-L.jpg?default=false"
        )),
    }
}

fn clean_optional(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn clean_strings(values: Vec<String>) -> Vec<String> {
    let mut seen = HashSet::new();
    values
        .into_iter()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty() && seen.insert(value.to_lowercase()))
        .collect()
}

fn first_string(value: Option<OneOrManyStrings>) -> Option<String> {
    match value {
        Some(OneOrManyStrings::One(value)) => clean_optional(Some(value)),
        Some(OneOrManyStrings::Many(values)) => clean_strings(values).into_iter().next(),
        None => None,
    }
}

fn normalize_identifiers(values: Vec<String>) -> HashMap<String, Vec<String>> {
    let mut identifiers = HashMap::new();
    for value in values {
        let normalized = value
            .chars()
            .filter(|character| character.is_ascii_alphanumeric())
            .collect::<String>()
            .to_uppercase();
        match normalized.len() {
            10 => identifiers
                .entry("ISBN-10".to_owned())
                .or_insert_with(Vec::new)
                .push(normalized),
            13 => identifiers
                .entry("ISBN-13".to_owned())
                .or_insert_with(Vec::new)
                .push(normalized),
            _ => {}
        }
    }
    for values in identifiers.values_mut() {
        values.sort();
        values.dedup();
    }
    identifiers
}

fn insert_identifiers(target: &mut HashMap<String, Vec<String>>, kind: &str, values: Vec<String>) {
    let normalized = normalize_identifiers(values);
    if let Some(values) = normalized.get(kind) {
        target.insert(kind.to_owned(), values.clone());
    }
}

fn merge_identifiers(
    fallback: &HashMap<String, Vec<String>>,
    preferred: HashMap<String, Vec<String>>,
) -> HashMap<String, Vec<String>> {
    let mut merged = fallback.clone();
    for (kind, values) in preferred {
        if !values.is_empty() {
            merged.insert(kind, values);
        }
    }
    merged
}

fn prefer_values(preferred: Vec<String>, fallback: &[String]) -> Vec<String> {
    if preferred.is_empty() {
        fallback.to_vec()
    } else {
        preferred
    }
}

fn edition_label(metadata: &EditionMetadata, work_title: &str, language: Option<&str>) -> String {
    let mut parts = Vec::new();
    if let Some(title) = metadata
        .title
        .as_deref()
        .filter(|title| work_title.is_empty() || !title.eq_ignore_ascii_case(work_title))
    {
        parts.push(title.to_owned());
    }
    if let Some(format) = metadata.physical_format.as_deref() {
        parts.push(format.to_owned());
    }
    if let Some(release_date) = metadata.release_date.as_deref() {
        parts.push(release_date.to_owned());
    }
    if parts.is_empty() {
        return language
            .map(|language| format!("{} edition", language_label(language)))
            .unwrap_or_else(|| "Open Library edition".to_owned());
    }
    if let Some(language) = language {
        parts.push(language_label(language).to_owned());
    }
    parts.join(" · ")
}

fn language_label(language: &str) -> &str {
    match language {
        "de" => "German",
        "en" => "English",
        "es" => "Spanish",
        "fr" => "French",
        "it" => "Italian",
        "ja" => "Japanese",
        "pt" => "Portuguese",
        value => value,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn turns_plain_isbns_into_fielded_searches() {
        assert_eq!(
            normalize_query("978-0-441-17271-9", None),
            "isbn:9780441172719"
        );
        assert_eq!(
            normalize_query("Dune Frank Herbert", Some("pt")),
            "Dune Frank Herbert language:por"
        );
    }

    #[test]
    fn normalizes_open_library_work_and_edition_data() {
        let response: OpenLibrarySearchResponse =
            serde_json::from_str(include_str!("../fixtures/open_library_search.json"))
                .expect("fixture");

        let page = normalize_response(response);

        assert_eq!(page.total, 1);
        assert_eq!(page.items.len(), 1);
        let result = &page.items[0];
        assert_eq!(result.key, "open-library:OL893414W");
        assert_eq!(result.creator, "Frank Herbert");
        assert_eq!(result.languages, vec!["en", "pt"]);
        assert_eq!(result.editions[0].id, "OL24981555M");
        assert_eq!(
            result.editions[0].label,
            "Paperback · August 2005 · English"
        );
        assert_eq!(result.editions[0].metadata.page_count, Some(688));
        assert_eq!(
            result.editions[0].metadata.identifiers["ISBN-13"],
            vec!["9780441172719"]
        );
        assert_eq!(result.genres, vec!["Science fiction", "Ecology"]);
        assert!(
            result
                .artwork
                .as_ref()
                .and_then(|artwork| artwork.preview_url.as_ref())
                .is_some_and(|url| url.contains("11481354-M.jpg"))
        );
        assert!(
            result
                .artwork
                .as_ref()
                .and_then(|artwork| artwork.source_url.as_ref())
                .is_some_and(|url| url.contains("11481354-L.jpg"))
        );
        assert_eq!(
            result
                .artwork
                .as_ref()
                .and_then(|artwork| artwork.placeholder_index),
            None
        );
    }

    #[test]
    fn hydrates_structured_edition_metadata_and_cover() {
        let response: OpenLibrarySearchResponse =
            serde_json::from_str(include_str!("../fixtures/open_library_search.json"))
                .expect("search fixture");
        let candidate = normalize_response(response)
            .items
            .remove(0)
            .editions
            .remove(0);
        let record: OpenLibraryEditionRecord =
            serde_json::from_str(include_str!("../fixtures/open_library_edition.json"))
                .expect("edition fixture");
        let candidate = CatalogEditionCandidate {
            id: "OL35887141M".into(),
            provider: Some(ProviderReference {
                external_id: "OL35887141M".into(),
                provider_id: OPEN_LIBRARY_ID.into(),
            }),
            ..candidate
        };

        let hydrated = normalize_edition_record(record, &candidate).expect("hydrated edition");

        assert!(hydrated.is_hydrated);
        assert_eq!(
            hydrated.metadata.title.as_deref(),
            Some("Killing Commendatore")
        );
        assert_eq!(hydrated.metadata.subtitle.as_deref(), Some("A Novel"));
        assert_eq!(hydrated.metadata.publishers, vec!["Alfred A. Knopf"]);
        assert_eq!(hydrated.metadata.languages, vec!["en"]);
        assert_eq!(hydrated.metadata.identifiers["ISBN-10"], vec!["052552004X"]);
        assert!(
            hydrated
                .artwork
                .and_then(|artwork| artwork.source_url)
                .is_some_and(|url| url.contains("12498354-L.jpg"))
        );
    }
}
