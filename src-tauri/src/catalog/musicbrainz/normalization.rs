use std::collections::{HashMap, HashSet};

use crate::models::{
    EditionMetadata, ProviderReference, WorkContentItem, WorkContents, WorkDetail,
};

use super::responses::{ArtistCredit, Release, ReleaseGroup, ReleaseGroupSearchResponse};
use crate::catalog::models::{
    CatalogArtwork, CatalogEditionCandidate, CatalogSearchFacets, CatalogSearchPage,
    CatalogSearchResult,
};

pub(super) const MUSICBRAINZ_ID: &str = "musicbrainz";

pub(super) fn normalize_search(response: ReleaseGroupSearchResponse) -> CatalogSearchPage {
    let total = response.count;
    let result_count = response.release_groups.len();
    let items = response
        .release_groups
        .into_iter()
        .filter_map(normalize_group_search_result)
        .collect::<Vec<_>>();
    let next_offset = response.offset + result_count;
    let next_cursor = (next_offset < total).then(|| next_offset.to_string());
    let mut facets = CatalogSearchFacets {
        total,
        ..Default::default()
    };
    facets.kind_counts.insert("album".to_owned(), total);
    facets
        .provider_counts
        .insert(MUSICBRAINZ_ID.to_owned(), total);

    CatalogSearchPage {
        facets,
        items,
        next_cursor,
        total,
    }
}

fn normalize_group_search_result(group: ReleaseGroup) -> Option<CatalogSearchResult> {
    if !is_uuid(&group.id) || group.title.trim().is_empty() {
        return None;
    }
    let provider = ProviderReference {
        external_id: group.id.clone(),
        provider_id: MUSICBRAINZ_ID.to_owned(),
    };
    let release_type = release_type(&group);
    let metadata = EditionMetadata {
        identifiers: [(
            "MusicBrainz Release Group ID".to_owned(),
            vec![group.id.clone()],
        )]
        .into_iter()
        .collect(),
        release_date: clean(group.first_release_date.clone()),
        title: clean(Some(group.title.clone())),
        ..Default::default()
    };
    let placeholder = CatalogEditionCandidate {
        artwork: Some(group_artwork(&group.id)),
        contents: None,
        details: Vec::new(),
        id: format!("release-group:{}", group.id),
        is_hydrated: true,
        label: "Loading releases…".to_owned(),
        metadata,
        provider: Some(provider.clone()),
    };
    let mut details = vec![WorkDetail {
        label: "MusicBrainz Release Group ID".to_owned(),
        value: group.id.clone(),
    }];
    if let Some(value) = &release_type {
        details.insert(
            0,
            WorkDetail {
                label: "Release type".to_owned(),
                value: value.clone(),
            },
        );
    }

    Some(CatalogSearchResult {
        artwork: Some(group_artwork(&group.id)),
        creator: non_empty(artist_credit(&group.artist_credit), "Unknown artist"),
        description: String::new(),
        details,
        editions: vec![placeholder],
        genres: distinct(group.genres.into_iter().map(|genre| genre.name)),
        key: format!("{MUSICBRAINZ_ID}:{}", group.id),
        kind: "album".to_owned(),
        languages: Vec::new(),
        needs_hydration: true,
        provider,
        title: group.title.trim().to_owned(),
        year: year(group.first_release_date.as_deref()),
    })
}

pub(super) fn hydrate_group(
    group: ReleaseGroup,
    original: &CatalogSearchResult,
) -> CatalogSearchResult {
    let mut releases = group.releases.clone();
    releases.sort_by_key(|release| std::cmp::Reverse(release_score(release, &group)));
    let editions = releases
        .into_iter()
        .filter_map(|release| normalize_release(&release, false))
        .collect::<Vec<_>>();

    CatalogSearchResult {
        artwork: Some(group_artwork(&group.id)),
        creator: non_empty(artist_credit(&group.artist_credit), &original.creator),
        description: original.description.clone(),
        details: group_details(&group),
        editions: if editions.is_empty() {
            original.editions.clone()
        } else {
            editions
        },
        genres: prefer_values(
            distinct(group.genres.into_iter().map(|genre| genre.name)),
            &original.genres,
        ),
        key: original.key.clone(),
        kind: "album".to_owned(),
        languages: original.languages.clone(),
        needs_hydration: false,
        provider: original.provider.clone(),
        title: non_empty(group.title.trim().to_owned(), &original.title),
        year: year(group.first_release_date.as_deref()).or(original.year),
    }
}

pub(super) fn hydrate_release(
    release: &Release,
    candidate: &CatalogEditionCandidate,
) -> CatalogEditionCandidate {
    let mut hydrated = normalize_release(release, true).unwrap_or_else(|| candidate.clone());
    hydrated.id = candidate.id.clone();
    hydrated.provider = candidate.provider.clone();
    hydrated
}

fn normalize_release(release: &Release, include_contents: bool) -> Option<CatalogEditionCandidate> {
    if !is_uuid(&release.id) || release.title.trim().is_empty() {
        return None;
    }
    let labels = distinct(
        release
            .label_info
            .iter()
            .filter_map(|info| info.label.as_ref().map(|label| label.name.clone())),
    );
    let catalog_numbers = distinct(
        release
            .label_info
            .iter()
            .filter_map(|info| info.catalog_number.clone()),
    );
    let formats = distinct(
        release
            .media
            .iter()
            .filter_map(|medium| medium.format.clone()),
    );
    let track_count = release
        .media
        .iter()
        .filter_map(|medium| medium.track_count)
        .sum::<i64>();
    let mut identifiers = HashMap::from([(
        "MusicBrainz Release ID".to_owned(),
        vec![release.id.clone()],
    )]);
    if let Some(group) = release.release_group.as_ref() {
        identifiers.insert(
            "MusicBrainz Release Group ID".to_owned(),
            vec![group.id.clone()],
        );
    }
    if let Some(barcode) = clean(release.barcode.clone()) {
        identifiers.insert("Barcode".to_owned(), vec![barcode]);
    }
    let countries = release.country.clone().into_iter().collect::<Vec<_>>();
    let languages = release
        .text_representation
        .as_ref()
        .and_then(|representation| clean(representation.language.clone()))
        .into_iter()
        .collect::<Vec<_>>();
    let metadata = EditionMetadata {
        catalog_numbers,
        countries,
        identifiers,
        labels,
        languages,
        page_count: None,
        physical_format: if formats.is_empty() {
            clean(release.packaging.clone())
        } else {
            Some(formats.join(", "))
        },
        publishers: Vec::new(),
        release_date: clean(release.date.clone()),
        release_status: clean(release.status.clone()),
        subtitle: None,
        title: clean(Some(release.title.clone())),
        track_count: (track_count > 0).then_some(track_count),
    };
    let artwork = release
        .cover_art_archive
        .front
        .then(|| release_artwork(&release.id));
    let contents = include_contents
        .then(|| release_contents(release))
        .flatten();

    Some(CatalogEditionCandidate {
        artwork,
        contents,
        details: release_details(
            &metadata,
            &release.artist_credit,
            release.disambiguation.as_deref(),
        ),
        id: release.id.clone(),
        is_hydrated: include_contents,
        label: edition_label(&metadata, release.disambiguation.as_deref()),
        metadata,
        provider: Some(ProviderReference {
            external_id: release.id.clone(),
            provider_id: MUSICBRAINZ_ID.to_owned(),
        }),
    })
}

fn release_contents(release: &Release) -> Option<WorkContents> {
    let multiple_media = release.media.len() > 1;
    let mut duration = 0_i64;
    let items = release
        .media
        .iter()
        .flat_map(|medium| {
            let medium_position = medium.position.unwrap_or(1);
            medium.tracks.iter().map(move |track| {
                let length = track.length.or_else(|| {
                    track
                        .recording
                        .as_ref()
                        .and_then(|recording| recording.length)
                });
                (medium_position, track, length)
            })
        })
        .map(|(medium_position, track, length)| {
            duration += length.unwrap_or_default();
            let position = track.position.unwrap_or_default();
            let index = if multiple_media {
                format!("{medium_position}.{position:02}")
            } else {
                track
                    .number
                    .clone()
                    .filter(|number| !number.trim().is_empty())
                    .unwrap_or_else(|| format!("{position:02}"))
            };
            WorkContentItem {
                id: track
                    .recording
                    .as_ref()
                    .map(|recording| recording.id.clone())
                    .unwrap_or_else(|| track.id.clone()),
                index,
                title: track
                    .recording
                    .as_ref()
                    .map(|recording| recording.title.trim())
                    .filter(|title| !title.is_empty())
                    .unwrap_or_else(|| track.title.trim())
                    .to_owned(),
                length: length.map(format_duration),
                state: "upcoming".to_owned(),
            }
        })
        .collect::<Vec<_>>();
    if items.is_empty() {
        return None;
    }
    let summary = if duration > 0 {
        format!("{} tracks · {}", items.len(), format_duration(duration))
    } else {
        format!("{} tracks", items.len())
    };
    Some(WorkContents {
        heading: "Track list".to_owned(),
        summary,
        items,
    })
}

fn release_details(
    metadata: &EditionMetadata,
    artists: &[ArtistCredit],
    disambiguation: Option<&str>,
) -> Vec<WorkDetail> {
    let mut details = Vec::new();
    let credit = artist_credit(artists);
    if !credit.is_empty() {
        details.push(WorkDetail {
            label: "Release credit".to_owned(),
            value: credit,
        });
    }
    if let Some(count) = metadata.track_count {
        details.push(WorkDetail {
            label: "Tracks".to_owned(),
            value: count.to_string(),
        });
    }
    if let Some(disambiguation) = disambiguation
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        details.push(WorkDetail {
            label: "Release note".to_owned(),
            value: disambiguation.to_owned(),
        });
    }
    details
}

fn group_details(group: &ReleaseGroup) -> Vec<WorkDetail> {
    let mut details = Vec::new();
    if let Some(value) = release_type(group) {
        details.push(WorkDetail {
            label: "Release type".to_owned(),
            value,
        });
    }
    details.push(WorkDetail {
        label: "MusicBrainz Release Group ID".to_owned(),
        value: group.id.clone(),
    });
    details
}

fn edition_label(metadata: &EditionMetadata, disambiguation: Option<&str>) -> String {
    let mut parts = Vec::new();
    if let Some(date) = &metadata.release_date {
        parts.push(date.clone());
    }
    if let Some(country) = metadata.countries.first() {
        parts.push(country.clone());
    }
    if let Some(format) = &metadata.physical_format {
        parts.push(format.clone());
    }
    if let Some(label) = metadata.labels.first() {
        parts.push(label.clone());
    }
    if let Some(disambiguation) = disambiguation
        .map(str::trim)
        .filter(|value| !value.is_empty())
    {
        parts.push(disambiguation.to_owned());
    }
    if parts.is_empty() {
        "Unspecified release".to_owned()
    } else {
        parts.join(" · ")
    }
}

fn release_score(release: &Release, group: &ReleaseGroup) -> i64 {
    let mut score = 0;
    if release.status.as_deref() == Some("Official") {
        score += 100;
    }
    if release.cover_art_archive.front {
        score += 50;
    }
    if year(release.date.as_deref()) == year(group.first_release_date.as_deref()) {
        score += 25;
    }
    if release.date.is_some() {
        score += 10;
    }
    if !release.media.is_empty() {
        score += 5;
    }
    score
}

fn release_type(group: &ReleaseGroup) -> Option<String> {
    let mut values = group.primary_type.clone().into_iter().collect::<Vec<_>>();
    values.extend(group.secondary_types.clone());
    (!values.is_empty()).then(|| values.join(", "))
}

fn artist_credit(credits: &[ArtistCredit]) -> String {
    credits
        .iter()
        .map(|credit| format!("{}{}", credit.name.trim(), credit.joinphrase))
        .collect::<String>()
        .trim()
        .to_owned()
}

fn group_artwork(id: &str) -> CatalogArtwork {
    CatalogArtwork {
        placeholder_index: None,
        preview_url: Some(format!(
            "https://coverartarchive.org/release-group/{id}/front-500"
        )),
        source_url: Some(format!(
            "https://coverartarchive.org/release-group/{id}/front-1200"
        )),
    }
}

fn release_artwork(id: &str) -> CatalogArtwork {
    CatalogArtwork {
        placeholder_index: None,
        preview_url: Some(format!(
            "https://coverartarchive.org/release/{id}/front-500"
        )),
        source_url: Some(format!(
            "https://coverartarchive.org/release/{id}/front-1200"
        )),
    }
}

fn format_duration(milliseconds: i64) -> String {
    let seconds = milliseconds.max(0) / 1_000;
    let hours = seconds / 3_600;
    let minutes = (seconds % 3_600) / 60;
    let seconds = seconds % 60;
    if hours > 0 {
        format!("{hours}:{minutes:02}:{seconds:02}")
    } else {
        format!("{minutes}:{seconds:02}")
    }
}

fn year(value: Option<&str>) -> Option<i64> {
    value?
        .get(0..4)
        .filter(|year| year.chars().all(|character| character.is_ascii_digit()))?
        .parse()
        .ok()
}

fn clean(value: Option<String>) -> Option<String> {
    value
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

fn distinct(values: impl IntoIterator<Item = String>) -> Vec<String> {
    let mut seen = HashSet::new();
    values
        .into_iter()
        .filter_map(|value| clean(Some(value)))
        .filter(|value| seen.insert(value.to_lowercase()))
        .collect()
}

fn prefer_values(values: Vec<String>, fallback: &[String]) -> Vec<String> {
    if values.is_empty() {
        fallback.to_vec()
    } else {
        values
    }
}

fn non_empty(value: String, fallback: &str) -> String {
    if value.trim().is_empty() {
        fallback.to_owned()
    } else {
        value
    }
}

pub(super) fn is_uuid(value: &str) -> bool {
    value.len() == 36
        && value.chars().enumerate().all(|(index, character)| {
            if matches!(index, 8 | 13 | 18 | 23) {
                character == '-'
            } else {
                character.is_ascii_hexdigit()
            }
        })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::catalog::musicbrainz::responses::{
        Release, ReleaseGroup, ReleaseGroupSearchResponse,
    };

    #[test]
    fn normalizes_release_groups_without_eagerly_loading_releases() {
        let response: ReleaseGroupSearchResponse = serde_json::from_str(include_str!(
            "../fixtures/musicbrainz_release_group_search.json"
        ))
        .expect("search fixture");
        let page = normalize_search(response);
        let result = page.items.first().expect("result");

        assert_eq!(result.title, "Kind of Blue");
        assert_eq!(result.creator, "Miles Davis");
        assert!(result.needs_hydration);
        assert_eq!(result.year, Some(1959));
        assert!(result.artwork.is_some());
    }

    #[test]
    fn expands_a_group_into_ranked_structured_releases() {
        let response: ReleaseGroupSearchResponse = serde_json::from_str(include_str!(
            "../fixtures/musicbrainz_release_group_search.json"
        ))
        .expect("search fixture");
        let original = normalize_search(response).items.remove(0);
        let group: ReleaseGroup =
            serde_json::from_str(include_str!("../fixtures/musicbrainz_release_group.json"))
                .expect("group fixture");
        let result = hydrate_group(group, &original);
        let release = result.editions.first().expect("release");

        assert!(!result.needs_hydration);
        assert_eq!(result.genres, vec!["modal jazz", "jazz"]);
        assert_eq!(release.metadata.labels, vec!["Columbia"]);
        assert_eq!(release.metadata.catalog_numbers, vec!["CL 1355"]);
        assert_eq!(release.metadata.track_count, Some(5));
        assert!(release.artwork.is_some());
        assert!(!release.is_hydrated);
    }

    #[test]
    fn hydrates_a_release_tracklist_and_duration() {
        let release: Release =
            serde_json::from_str(include_str!("../fixtures/musicbrainz_release.json"))
                .expect("release fixture");
        let candidate = normalize_release(&release, false).expect("candidate");
        let hydrated = hydrate_release(&release, &candidate);
        let contents = hydrated.contents.expect("track list");

        assert!(hydrated.is_hydrated);
        assert_eq!(
            hydrated.metadata.identifiers["Barcode"],
            vec!["012345678905"]
        );
        assert_eq!(contents.summary, "2 tracks · 19:11");
        assert_eq!(contents.items[0].index, "A1");
        assert_eq!(contents.items[0].length.as_deref(), Some("9:22"));
    }
}
