# Atlas

Atlas is a private, local-first desktop library for the media that shapes a
person's life: books, manga, anime, comics, games, albums, movies, television shows,
and future media types.

It is not a storefront, streaming service, social network, or productivity
tracker. Atlas should feel like a personal museum and cultural memory: a place
to discover what you consumed, when you consumed it, what you thought about it,
and how your taste changed over time.

> **Current project phase:** local functional foundation. The Windows Tauri app
> persists the library, personal state, activity, contents, and collections in
> SQLite. Browser development and tests use the matching in-memory adapter.
> Desktop catalog search uses the first real Rust provider adapter for Open
> Library. Imported and manually selected covers are normalized into managed
> local artwork assets; browser development retains a deterministic catalog mock.

The initial prototype targets **Windows only** and opens maximized as a
full-screen workspace while retaining the normal Windows window controls. Other
desktop platforms can be evaluated after the visual system is established.

This document is the project brief and architectural source of truth for new
contributors, agents, and sessions. Read it before making project-level
decisions.

## Product principles

1. **Local-first and private.** The application and the user's library must work
   without a hosted backend, mandatory account, telemetry, or cloud database.
2. **One library across media.** Different media types share one coherent
   experience without pretending that an album, a game, and a television show
   have identical metadata or progress.
3. **History matters as much as state.** Atlas should remember starts,
   completions, replays, rereads, rating changes, and other activity—not just a
   single current status.
4. **Adding an item should be effortless.** Future metadata providers will fill
   titles, credits, release information, and artwork. Manual edits remain
   authoritative and must never be overwritten by a provider refresh.
5. **The interface is the product.** It must remain fast, calm, tactile,
   accessible, and visually consistent even with a very large library.
6. **Progressive disclosure over explanation.** Show the information needed for
   the current decision. Put secondary context in inspectors, popovers, and
   detail views.

## Product vocabulary

Use these terms consistently in UI, types, documentation, and future database
schemas:

- **Work:** the conceptual media object, such as an album, novel, manga series,
  game, movie, or television show.
- **Edition:** a specific release, version, platform, region, language, format,
  pressing, or publication of a work.
- **Library entry:** the user's relationship with a work or edition, including
  status, progress, rating, ownership, tags, notes, and personal dates.
- **Activity event:** an append-only historical event such as started, resumed,
  completed, replayed, reread, relistened, rated, paused, or abandoned.
- **Collection:** a user-curated or rule-based group of library entries.
- **Provider:** an optional external catalog used later to discover and import
  metadata. A provider is never the source of truth for personal data.
- **Local content:** a user-owned digital file attached to a specific edition or
  library entry, such as an ebook, manga archive, album, film, or game asset.
  It remains private and local unless the user explicitly exports it.

The distinction between a work and a library entry is important. Shared catalog
metadata belongs to the work or edition; personal state belongs to the library
entry; historical changes belong to activity events.

Personal ratings use a 10-point scale throughout the interface and domain
fixtures.

## Experience map

The principal application areas are:

- **Now:** media currently being read, played, watched, or heard, plus useful
  recent activity.
- **Library:** the complete cross-media collection with grid and list layouts,
  search, filters, sorting, and density controls.
- **Item details:** a dedicated page for catalog information, editions, personal
  state, progress, notes, credits, activity history, and media-specific contents
  such as chapters, tracks, episodes, or game sections.
- **Timeline:** the autobiographical record of the user's media consumption.
- **Collections:** manual lists and, later, saved rule-based collections.
- **Insights:** restrained summaries of habits and history. This is not a
  competitive dashboard and should not gamify consumption.
- **Quick add:** a keyboard-friendly search-and-add flow. The desktop uses real
  provider adapters; browser development and deterministic tests use mocks.
- **Settings:** appearance, data location, backup and restore, provider
  configuration, accessibility, and application preferences.

The default desktop composition is one main window with a compact navigation
rail, a top-level search/command surface, a central content canvas, and an
optional right-side inspector. Prefer in-app sheets and inspectors over creating
many operating-system windows.

## Visual direction

Atlas should feel like a **private museum**, not another content platform.

The visual language is dark-first, quiet, image-led, and spatial. Cover artwork
provides most of the color. Neutral surfaces, precise typography, subtle depth,
and controlled motion form the surrounding interface. A light theme may be
added without redesign because all colors and materials are tokenized from the
beginning.

### Materials

- Use a flat graphite or warm-charcoal foundation.
- Use translucent glass selectively for the navigation rail, search or command
  palette, inspectors, menus, and other transient chrome.
- Keep library cards comparatively quiet: artwork, essential metadata, and
  restrained state indicators.
- Preserve the native shape of each medium's artwork. Album covers are square;
  books, manga, anime, films, games, and television artwork use an A4-like portrait
  ratio unless a specific edition requires something different. Do not crop all
  media into one universal card shape.
- Build depth with opacity, blur, one-pixel borders, subtle monochrome noise,
  and restrained shadows.
- Use a single configurable accent family. Semantic colors are reserved for
  success, warning, and destructive states.
- Use locally bundled variable fonts and a single consistent outline icon set.
  Do not use emoji as interface icons.

Glass is an accent, not a wrapper for every component. Avoid stacking several
blurred surfaces or nesting decorative cards inside decorative cards.

### Motion

Motion communicates origin, destination, hierarchy, and state. It is not
decoration.

- Controls and micro-interactions: approximately 140–180 ms.
- Panels, route changes, and shared-element transitions: approximately
  260–360 ms.
- Prefer restrained springs with little or no bounce.
- Animate opacity and transforms where possible; avoid layout-thrashing effects.
- Cover cards may expand into detail views through shared-element transitions.
- Grid filtering and layout changes should retain spatial continuity.
- Every animation must respect `prefers-reduced-motion`.
- Do not stagger large grids or replay entrance animations every time the user
  navigates back to the library.

### Content and copy

Assume the user is capable. Labels should be direct and concise.

- Do not add helper paragraphs beneath every heading, field, button, or empty
  state.
- Do not explain familiar controls such as search, sort, close, back, play, or
  favorite in persistent text.
- Put optional clarification in a tooltip, popover, inspector, or documentation
  surface. Tooltips must not contain information required to complete a task.
- Use empty-state copy to explain what is missing and offer one useful next
  action, not to market the feature.
- Prefer specific verbs such as `Add to library`, `Mark complete`, and
  `Edit metadata` over vague actions such as `Continue` or `Submit`.
- Avoid fake enthusiasm, gamified language, engagement prompts, and needless
  confirmation dialogs.

## Things to avoid

These are project guardrails, not optional taste preferences:

- Decorative gradients, colored glow fields, neon borders, and uncontrolled
  bloom. Artwork may naturally contain gradients; application chrome should not
  introduce them.
- Glassmorphism on every card or excessive blur that reduces contrast and scroll
  performance.
- Exaggerated helper text or UI copy that narrates obvious controls.
- Dashboards packed with unrelated widgets merely to fill space.
- Deeply nested cards, excessive pills, and a rounded container around every
  piece of text.
- Huge headings that displace useful library content.
- Continuous, bouncy, slow, or ornamental animation.
- Hover-only actions with no keyboard or touch-accessible alternative.
- Color as the only indicator of status.
- Hard-coded colors, spacing, radii, shadows, typography, or animation timings
  when a design token exists.
- One-off visual components that duplicate an existing primitive with slightly
  different styling.
- Generic component names such as `Box`, `Wrapper`, `Thing`, or `Data` when the
  component has a clear responsibility.
- Giant files, route files containing entire screens, and components that mix
  rendering, data access, transformation, and domain decisions.
- Provider-specific models leaking into the domain, or provider integration
  before its data quality, terms, authentication, and rate limits are reviewed.
- A monorepo, shared package, abstraction layer, or plugin system created for a
  hypothetical future use case. Extract only when a second real consumer exists.

## Chosen stack

Versions are pinned to current stable releases when the project is scaffolded.
Do not encode version numbers in architecture documentation unless a feature
depends on them.

| Concern | Choice | Responsibility |
| --- | --- | --- |
| Desktop shell | Tauri 2 | Native window, installer, filesystem access, and secure IPC |
| UI | React + TypeScript | Component-driven application interface |
| Frontend build | Vite | Static SPA build and fast local development |
| Styling | Tailwind CSS + authored CSS | Token-backed layout and carefully authored materials |
| Accessible primitives | Radix UI | Menus, popovers, dialogs, tooltips, tabs, and controls without imposed visuals |
| Animation | Motion for React | Layout, gesture, presence, and shared-element animation |
| Routing | TanStack Router | Typed routes and route-level composition |
| Server/local async state | TanStack Query | Queries, cache, invalidation, and mutations across repository adapters |
| Ephemeral UI state | Zustand | Selection, panels, view density, transient filters, and command surfaces |
| Large collections | TanStack Virtual | Virtualized grids and lists for large libraries |
| Forms and validation | React Hook Form + Zod | Manual metadata and settings forms |
| Component workshop | Storybook | Isolated component states and local visual review |
| Tests | Vitest, Testing Library, Playwright, axe | Unit, component, interaction, visual, and accessibility checks |
| Local core | Rust | Application services, persistence, and secure desktop operations |
| Persistence | SQLite via rusqlite | Local relational data, migrations, constraints, and transactions |
| Repository tooling | pnpm, strict TypeScript, Biome | Dependencies, type safety, formatting, and linting |

Do not introduce Next.js or another server-rendered framework. Atlas is a Tauri
SPA, not a website. Do not introduce a pre-styled visual framework such as
Material UI or Ant Design; accessible behavior may come from primitives, but the
visual system belongs to Atlas.

## Development

Atlas currently targets Windows. Install dependencies and start the native
development application with:

```powershell
pnpm install
pnpm tauri dev
```

Use `pnpm dev` for browser-based visual work and `pnpm check` to run formatting
rules, interaction tests, TypeScript validation, and the production frontend
build. The native build additionally requires the stable Rust MSVC toolchain and
the standard Windows Tauri prerequisites.

Open Library and MusicBrainz calls are identified by Atlas and throttled to one
request per second per provider. Forks may set `ATLAS_PROVIDER_CONTACT` to their
own project URL or contact email before starting Tauri; Rust includes it in the
provider User-Agent:

```powershell
$env:ATLAS_PROVIDER_CONTACT = "https://your-project-contact.example"
pnpm tauri dev
```

## Application architecture

The UI depends on application-facing contracts, never directly on SQLite,
Tauri commands, filesystem paths, or provider response shapes.

```text
React routes and features
          |
          v
Application services and repository contracts
          |
          +----> Mock adapters            (browser development and tests)
          |
          +----> Tauri IPC adapters       (functional phase)
                        |
                        v
                  Rust application core
                   |        |        |
                   v        v        v
                SQLite   local files  provider adapters
```

### Current functional foundation

The React layer calls semantic repository operations and never executes raw SQL.
In the desktop runtime, a typed Tauri adapter invokes thin Rust commands backed
by a bundled SQLite database in the operating system's application-data
directory. Ordered migrations establish works, editions, library entries,
activity events, media-specific contents, collections, and collection
membership. Foreign-key cascades protect dependent personal data.

The current functional surface supports:

- Optional, development-only bootstrap of the sample library through
  `VITE_ATLAS_SEED_DEMO_DATA=true`. Real installations start empty.
- Adding library entries manually and through provider-neutral catalog search.
- Treating Anime as a distinct media kind with episode-aware metadata and
  progress. It remains manual-only until its catalog provider is selected.
- Searching Open Library from the desktop through Rust with request throttling,
  normalized work/edition results, live cover previews, and a short-lived
  in-memory response cache.
- Hydrating only the selected Open Library edition and preserving structured
  publisher, publication date, format, page count, language, ISBN, localized
  title, and edition-cover metadata. Canonical work titles remain available as
  alternates when a matching translated edition becomes the display title.
- Searching MusicBrainz release groups, expanding releases only for the selected
  album, and hydrating only the chosen pressing. Release MBIDs, labels, catalog
  numbers, barcode, country, status, date, format, language, and track count are
  stored as structured edition metadata.
- Importing MusicBrainz media and recordings as a local track list with disc/
  track positions and durations. MusicBrainz editorial descriptions are left
  blank and remain user-editable.
- Loading release covers from Cover Art Archive with release-group fallback,
  then applying the same local validation, optimization, deduplication, and
  manual-override behavior used for book covers.
- Importing Open Library and manually selected cover art into the private
  application-data artwork store. Atlas validates and orients JPEG, PNG, and
  WebP inputs, then creates a compact card JPEG and a larger detail JPEG instead
  of retaining arbitrary multi-megabyte source files.
- Keeping provider and manual artwork references separate. Manual artwork wins
  without destroying the provider asset, so item details can restore the
  provider cover. Content hashes deduplicate identical imports and replacement
  or deletion removes assets once nothing references them.
- Migrating cover files created by the earlier artwork cache into the optimized
  asset model the first time the current desktop repository starts.
- Native image lazy-loading on every cover plus row virtualization when a
  filtered library grid or list exceeds 80 works.
- Updating status, rating, progress, and favorites with activity history.
- Editing work, edition, and personal metadata in one local record editor.
  Manual metadata is marked as authoritative for future provider refreshes.
- Removing library entries after explicit confirmation.
- Creating, editing, reordering membership through selection, and deleting
  manual collections without deleting their works.
- Matching in-memory behavior for browser development and deterministic tests.

Provider request flows and persisted mappings are recorded in
[`docs/providers/open-library.md`](docs/providers/open-library.md) and
[`docs/providers/musicbrainz.md`](docs/providers/musicbrainz.md).

Still deferred are provider artwork refresh, user-owned media attachment and
internal viewers, import/export and backups,
synchronization, accounts, and telemetry.

### Catalog discovery boundary

Catalog discovery is separate from personal-library persistence. The Add Entry
feature depends on the provider-neutral `CatalogSearchService` contract through
TanStack Query; it does not import catalog fixtures, provider response types, or
provider-specific IDs. Search requests contain text and optional media,
language, and provider filters. Results contain normalized works, editions,
optional imported contents, provider references, and aggregate facets.
Providers may hydrate a conceptual result before hydrating its selected edition;
this supports MusicBrainz release groups without eagerly fetching every pressing
during search. External discovery is explicitly submitted with Enter or the
Search button, so pauses while typing never queue provider requests. Media
filters disable incompatible providers without forgetting the user's source
choices. Transient MusicBrainz failures use a bounded provider-side retry policy;
the UI exposes a manual retry after that policy is exhausted.

Desktop runtime composition uses the Tauri catalog adapter backed by Rust Open
Library and MusicBrainz providers. Browser development and deterministic tests use the mock
adapter. Mock catalog fixtures must not become a fallback for a desktop provider
failure or be reachable through production runtime composition. Raw provider
responses remain behind Rust normalization and never cross into feature code.

### Rust core responsibilities

The Rust core owns:

- Database connections, migrations, and transactions.
- Domain invariants and write operations.
- Filesystem access and the artwork cache.
- Import, export, backup, and restore.
- Metadata provider adapters and normalization.
- Search indexing and long-running background work.
- Tauri commands, permissions, and application-level state.

### Future local content and internal viewers

Atlas will eventually let a user attach an owned digital copy to the relevant
edition or library entry. The application will provide an internal reader,
player, or viewer appropriate to the medium and supported file format. Reading,
listening, or playback position should feed the same progress and activity-event
model used for manually tracked media.

Original user files are private and remain authoritative. Atlas must never
modify, move, or delete an attached original without an explicit user action.
Whether Atlas references a file in place or creates a managed local copy is a
future product and architecture decision; the visual phase must not assume one
storage model. Format support, media engines, transcoding, DRM, and attachment
flows remain deferred until the functional phase.

SQLite stores structured data and local asset references. On Windows, the
database and managed artwork live below Atlas's private roaming application-data
directory (`app.atlas.desktop`); they are not written into the Git checkout.
Covers live as files rather than database blobs, with content-addressed card and
detail variants recorded by the `artwork_assets` table. A backup must eventually
contain both the database and referenced local assets.

Provider metadata follows this precedence model:

```text
raw provider response -> normalized catalog value -> managed provider asset
                                                     |
                                                     v
                                           optional manual asset override
```

Raw responses are cache/debug material, normalized values are provider-neutral,
and manual overrides are authoritative. Refreshing a provider must never erase a
manual override or any personal library data.

## Planned repository structure

Atlas starts as one application repository. This keeps navigation and tooling
simple while preserving clear boundaries. Do not convert it to a monorepo until
there is a second real deployable application or independently consumed package.

```text
atlas/
├── README.md
├── package.json
├── pnpm-lock.yaml
├── tsconfig.json
├── vite.config.ts
├── index.html
├── docs/
│   ├── decisions/                 # Short architecture decision records
│   ├── design/                    # Visual specifications and screen notes
│   └── product/                   # Product rules, flows, and terminology
├── public/                        # Files copied without bundler processing
├── src/
│   ├── main.tsx                   # Browser/Tauri UI entry point only
│   ├── app/
│   │   ├── App.tsx                # Root composition only
│   │   ├── router.tsx             # Route definitions
│   │   └── providers.tsx          # Global React providers
│   ├── routes/                    # Thin route-level screen composition
│   ├── features/
│   │   ├── now/
│   │   ├── library/
│   │   ├── work-details/
│   │   ├── timeline/
│   │   ├── collections/
│   │   ├── insights/
│   │   ├── quick-add/
│   │   └── settings/
│   ├── components/
│   │   ├── ui/                    # Domain-free visual primitives
│   │   ├── layout/                # Shell, rail, panels, and layout primitives
│   │   └── media/                 # Reusable cross-media presentation
│   ├── design-system/
│   │   ├── tokens.css             # Color, spacing, radius, shadow, and z-index
│   │   ├── themes.css             # Semantic dark/light theme mappings
│   │   ├── typography.css         # Font faces and type roles
│   │   └── motion.ts              # Shared durations, easings, and springs
│   ├── domain/                    # Provider-neutral UI/domain contracts
│   ├── application/               # Use cases and repository interfaces
│   ├── infrastructure/
│   │   ├── mock/                  # Browser/test in-memory implementations
│   │   └── tauri/                 # Typed desktop IPC implementation
│   ├── fixtures/                  # Realistic reusable sample library data
│   ├── hooks/                     # Truly cross-feature React hooks
│   ├── lib/                       # Small framework-agnostic utilities
│   ├── assets/                    # Bundled fonts, icons, textures, and placeholders
│   └── test/                      # Shared test setup and helpers
└── src-tauri/
    ├── Cargo.toml
    ├── capabilities/              # Least-privilege Tauri capabilities
    ├── migrations/                # Ordered SQLite migrations
    └── src/
        ├── lib.rs                 # Tauri setup and composition root
        ├── commands.rs            # Thin IPC command handlers
        ├── models.rs              # Persisted domain and IPC models
        ├── catalog.rs             # Catalog module boundary
        ├── catalog/               # Provider contract, service, and adapters
        │   ├── service.rs
        │   ├── provider.rs
        │   └── open_library.rs
        ├── database.rs            # Persistence module boundary
        └── database/              # SQLite repositories and support modules
```

Directories should be created when their first real file is added. Do not commit
empty directory trees or placeholder modules solely to match this diagram.

### Feature layout

A feature owns its feature-specific presentation and state. A typical feature
may contain:

```text
features/library/
├── components/
├── hooks/
├── model/
├── library-screen.tsx
└── index.ts
```

Not every feature needs every directory. Add structure only when content exists.
The feature's `index.ts` is its public boundary; code outside the feature should
not reach into its internal directories.

### Dependency direction

- `app` composes the application and may import routes, features, and adapters.
- `routes` compose screens from features and reusable components. They contain
  little or no business logic.
- `features` may import `components`, `design-system`, `domain`, `application`,
  `hooks`, and `lib`.
- One feature must not import another feature's internals. Move genuinely shared
  behavior to an explicit lower-level home.
- `components/ui` is domain-free and must not import from features, routes,
  application services, or infrastructure.
- `domain` and `application` do not import React or Tauri.
- `infrastructure` implements application contracts. UI code must not import an
  implementation except in the application composition root.
- Rust command handlers stay thin; they delegate to Rust application services.

## Repository and component sanity

### File size and responsibility

- Aim for focused source files under roughly 250 lines.
- Files approaching 350 lines should trigger a deliberate split or a documented
  reason to remain intact.
- Files over 450 lines require review. Generated files, fixtures, and migrations
  are exceptions.
- A component should primarily render one concept. Move data transformation,
  repository access, and complex state transitions into appropriate hooks or
  application services.
- Route files compose feature components; they do not implement an entire screen
  in one file.
- Prefer one exported component per file. Small private subcomponents are fine
  when they have no independent meaning or reuse.

Line count is a warning signal, not a reason to fragment cohesive code into
dozens of tiny files. Split by responsibility, not mechanically.

### Reuse and duplication

- Search the repository before creating a primitive, layout, card, badge,
  toolbar, empty state, or interaction pattern.
- Do not copy a component to change spacing or color. Add an intentional variant
  only when the design system supports that semantic distinction.
- Feature-specific components stay in the feature until another real consumer
  appears. Then promote the shared portion to `components` rather than creating
  a generic abstraction in advance.
- Similar domain presentation across media belongs in `components/media`; fields
  unique to one media type remain feature/domain-specific.
- Shared components require documented states in Storybook.

### Visual consistency enforcement

- All reusable colors, typography roles, spacing, radii, shadows, z-index levels,
  and motion values originate in `design-system` tokens.
- Avoid arbitrary Tailwind values when a token or named utility can express the
  design. Repeated arbitrary values indicate a missing token.
- Interactive primitives must define default, hover, focus-visible, pressed,
  disabled, and loading states where applicable.
- Focus rings, hit areas, contrast, keyboard navigation, and reduced-motion
  behavior are part of the component definition—not later polish.
- New primitives and variants receive Storybook stories before broad use.
- Critical screens receive deterministic Playwright screenshots at agreed
  desktop viewport sizes.
- Do not silently alter a shared primitive to solve one screen's local layout
  problem. Fix the composition or add a reviewed semantic variant.

### Naming and placement

- React components and their files use clear semantic names such as
  `LibraryToolbar`, `WorkCoverCard`, and `ProgressEditor`.
- Hooks begin with `use` and describe the state or capability they expose.
- Domain types use product vocabulary from this README.
- Utilities in `lib` must be framework-independent and narrowly named. `lib` is
  not a dumping ground.
- Keep tests and stories next to the source they describe using `.test.ts(x)` and
  `.stories.tsx`. Use `src/test` only for shared setup and helpers.
- Comments explain constraints and reasoning, not what an obvious line of code
  does.

## Definition of done for visual work

A screen or reusable component is not complete merely because its ideal mock
state looks good. Before considering it complete, verify:

- It uses design-system tokens and existing primitives.
- Long titles, missing artwork, unusual aspect ratios, and dense metadata do not
  break the layout.
- Empty, loading, disabled, error, selected, hover, and focus states exist where
  relevant.
- It works with keyboard navigation and visible focus.
- Important actions do not depend on hover.
- Motion has a reduced-motion alternative.
- Copy is concise and does not explain the obvious.
- The component has appropriate stories and interaction coverage.
- It remains usable at the minimum supported desktop window size.

## Decision discipline

Architectural changes should solve a current, demonstrated need. When a decision
changes a boundary or principle in this document, record a short architecture
decision under `docs/decisions/` and update this README so it remains trustworthy.

When uncertain, favor the option that keeps personal data local, the interface
calm, the dependency direction clear, and the future implementation replaceable
without rewriting the visual layer.
