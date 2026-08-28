# MusicBrainz and Cover Art Archive metadata coverage

Atlas treats a MusicBrainz release group as the conceptual album and a release
as the exact pressing or digital edition owned by the user. Recordings become
the imported track list. This keeps album identity, release facts, and personal
listening state separate.

Official references:

- [MusicBrainz API](https://musicbrainz.org/doc/MusicBrainz_API)
- [Release Group API](https://musicbrainz.org/doc/MusicBrainz_API/Search#Release_Group)
- [Release API](https://musicbrainz.org/doc/MusicBrainz_API/Search#Release)
- [Cover Art Archive API](https://musicbrainz.org/doc/Cover_Art_Archive/API)
- [MusicBrainz data licensing](https://musicbrainz.org/doc/About/Data_License)

## Request flow

Atlas does not send provider requests while the user types. A catalog search
runs only when the user presses Enter or chooses Search, then follows this flow:

1. Search release groups with `/ws/2/release-group`.
2. Expand only the selected release group with
   `inc=artist-credits+releases+genres`.
3. Hydrate only the selected release with
   `inc=artist-credits+labels+recordings+release-groups+media`.
4. Prefer the release cover, fall back to the release-group cover, then use the
   normal missing-art placeholder.
5. On import, optimize and save the chosen cover in Atlas's managed local
   artwork store and persist the track list in `work_contents`.

MusicBrainz requests are serialized behind a one-request-per-second throttle
and carry an identifiable Atlas User-Agent. Search, expanded release groups,
and hydrated releases are cached in memory so changing selection does not
repeat completed calls. A failure from MusicBrainz does not discard results
already returned by another enabled provider. Rate limits, connection timeouts,
and server failures use a bounded three-attempt backoff that honors numeric
`Retry-After` headers up to 15 seconds. React Query does not add a second hidden
retry loop; after the provider attempts are exhausted, Atlas shows a concise
error and leaves retry under the user's control.

## Persisted mapping

| Provider field | Atlas use |
| --- | --- |
| Release-group MBID | Work provider reference and durable identifier |
| Release-group title | Album title |
| Artist credit | Creator display value, including join phrases |
| First release date | Album year and original release context |
| Primary and secondary types | Release type detail |
| Genres | Album tags when MusicBrainz supplies them |
| Release MBID | Selected edition provider reference and identifier |
| Release title and date | Pressing title and release date |
| Status and country | Structured release metadata |
| Media format | Structured format such as CD, vinyl, or digital media |
| Labels and catalog numbers | Structured pressing metadata |
| Barcode | Structured identifier |
| Text-representation language | Edition language |
| Media and track count | Structured track count |
| Track/recording IDs, positions, names, and lengths | Local track-list rows |
| Cover Art Archive front image | Preview plus locally optimized provider artwork |

MusicBrainz generally does not provide editorial album descriptions. Atlas
leaves the description empty instead of inventing copy; the field remains
fully editable after import.

## Artwork and ownership

Cover Art Archive images can redirect to Internet Archive storage. Atlas only
accepts Cover Art Archive or Open Library HTTPS URLs as remote artwork entry
points, applies the same byte and decoded-image limits to both, and keeps compact
card and detail JPEG variants rather than the arbitrary source file.

Cover images remain copyrighted by their owners. Atlas stores them for the
user's private local library and must not bundle, publish, or redistribute the
downloaded artwork. MusicBrainz core data is largely CC0, while supplementary
data can carry different terms; provider provenance remains attached to the
selected release.

## Deliberately deferred

- Full release pagination when a release group has more linked releases than a
  single MusicBrainz lookup returns.
- Multi-artist structured credits and contributor roles beyond the current
  display credit.
- Per-track artist credits, ISRCs, disc IDs, acoustical relationships, and
  external streaming links.
- Provider refresh and merge UI. Manual metadata remains authoritative.
- Audio-file attachment and playback. Imported track rows are metadata, not
  references to owned audio files.
