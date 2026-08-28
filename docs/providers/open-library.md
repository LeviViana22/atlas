# Open Library metadata coverage

This is the implementation audit for Atlas's Open Library adapter. It records
what the provider can return, what Atlas requests today, what is persisted, and
which fields are deliberately deferred.

Open Library search is work-first: one result represents a conceptual work and
may contain matching editions. This matters for translated books. A work's
canonical title can be Japanese while the best matching edition has the English
title the user searched for. Atlas therefore keeps work metadata, edition
metadata, and personal library state separate, and lets the user override all
display metadata after import.

Official references:

- [Search API](https://openlibrary.org/dev/docs/api/search)
- [Covers API](https://openlibrary.org/dev/docs/api/covers)
- [Read API](https://openlibrary.org/dev/docs/api/read)

## Requested today

Atlas explicitly requests these fields from `search.json`:

| Open Library field | Atlas use |
| --- | --- |
| `key` | Stable work provider reference and visible Open Library ID |
| `title` | Work title |
| `author_name` | Creator display value |
| `first_publish_year` | Release year and `First published` detail |
| `cover_i` | Preview cover and source cover imported into local managed artwork |
| `language` | Result language filtering and edition-label fallback |
| `subject` | Up to six cleaned genres/tags |
| `number_of_pages_median` | Work-level approximate `Pages` detail |
| `first_sentence` | Initial description |
| `editions` and explicit `editions.*` fields | The best matching edition candidates, including localized title, subtitle, publisher, date, ISBNs, format, pages, language, and cover |

After a result is selected, Atlas hydrates that exact edition through its
`/books/{OLID}.json` resource. Search stays compact while import can retain the
edition title and subtitle, publisher, publication date, ISBN-10 and ISBN-13,
physical format, page count, languages, and edition cover. Hydrated editions
are cached for one hour in the desktop catalog service.

On import, the matching edition title becomes the Atlas display title when it
differs from the canonical work title. The canonical title is retained as the
alternate title. Atlas prefers the edition cover and falls back to the work
cover, then saves an optimized local copy. Structured edition metadata lives in
dedicated edition columns and JSON identifier/language collections; arbitrary
provider details remain available as label/value rows. The user's status,
rating, favorite state, and progress are stored independently.

Manual edits to title, alternate title, creator, media type, release year,
genres/tags, description, edition label, arbitrary edition details, status,
rating, favorite state, and progress are supported. Metadata edits mark the
work and edition as manually edited so a future provider refresh can preserve
their precedence.

## Field families available from search

Open Library supports `fields=*`, but its documentation calls this expensive
and says the search schema is not guaranteed stable. The exact keys also vary
by result. Atlas must continue requesting an intentional allowlist rather than
persisting raw `*` responses as its domain model.

Representative work/search field families are:

| Family | Common fields | Atlas decision |
| --- | --- | --- |
| Identity and display | `key`, `title`, `title_suggest`, `author_name`, `author_key`, `author_alternative_name` | Title and author names are used; preserve author IDs in a future credits model |
| Publication summary | `first_publish_year`, `publish_year`, `publish_date`, `publisher`, `edition_count`, `format`, `number_of_pages_median` | First year and median pages are used; edition-specific publication facts are next priority |
| Languages and subjects | `language`, `subject`, plus subject keys/facets | Language and a restrained subject subset are used; provider facets are not persisted |
| Covers | `cover_i`, `cover_edition_key` | Work and selected-edition covers are supported; the edition cover wins |
| Identifiers | `edition_key`, `isbn`, `lccn`, `oclc`, `ddc`, `lcc`, and provider IDs such as `id_amazon` | ISBN-10 and ISBN-13 are structured; additional identifier families remain deferred |
| Contributors | `contributor` and author-related fields | Translator/editor/contributor credits need a structured credits model |
| Digital access | `ebook_access`, `ebook_count_i`, `ebook_provider`, `has_fulltext`, `ia`, `public_scan_b`, `printdisabled_s` | Useful for optional read/borrow links; treat availability as volatile, not library truth |
| Community aggregates | `ratings_average`, `ratings_count`, per-star counts, and reading-log counts | May be displayed later, clearly separate from the user's rating and history |
| Search implementation | facets, sort values, trending values, `_root_`, `_version_` | Never persist as library metadata |

The Search API can also request explicit nested edition fields using names such
as `editions.key`, `editions.title`, `editions.language`, and
`editions.ebook_access`. The relevant edition is ranked by the query, language,
readability, and cover availability, so its title is often a better display
choice than the work's canonical title.

## Completed edition expansion

The Books v1.1 expansion completed these edition-focused tasks:

1. Request edition title and subtitle, publisher, publication date, ISBNs,
   physical format, page count, language, and cover ID.
2. Extend the provider-neutral edition candidate with structured identifiers
   and publication facts instead of turning all values into loose rows.
3. Use the matching edition title as the display title while retaining the
   canonical work title as an alternate.
4. Import the selected edition's cover when present, falling back to the work
   cover.
5. Hydrate only the selected edition and cache the result.

Translator, editor, and contributor credits remain deferred until Atlas has a
cross-media credits model that can also represent album, film, television, and
game roles without becoming book-specific.

Availability, external ratings, and reading-log totals should be fetched on
demand and cached with an expiry. They are not durable facts about the user's
library and must not overwrite personal state.
