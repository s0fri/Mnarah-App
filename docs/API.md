# Adhkar content API

Mnarah serves its own versioned, static JSON API from `/api/v1/`. The web app
uses only this same-origin API at runtime; it does not send content, account
data, or location to an external content provider. Prayer times continue to be
calculated on-device with the bundled `adhan` library.

## Endpoints

| Request | Purpose |
|---|---|
| `GET /api/v1/manifest.json` | Content version, supported languages, section metadata, file checksums and translation attribution |
| `GET /api/v1/{ar\|en\|fr}/{morning\|evening\|afterPrayer}.json` | Arabic original plus the selected language's reviewed translation, references and virtue notes |

Section files use API version `"1"`. Each file contains `lang`, `section`,
`title`, `count`, and `adhkar`. An entry has this shape:

```json
{
  "id": "stable-content-id",
  "order": 1,
  "category": "dhikr",
  "repeat": 3,
  "arabic": { "title": "", "text": "Arabic original" },
  "translation": {
    "title": "",
    "text": "Reviewed translation",
    "translator": "Translator name",
    "source": "Translation source",
    "license": "Reuse terms"
  },
  "reference": { "ar": "Arabic citation", "local": "Localized citation" },
  "virtue": { "ar": "Arabic note", "local": "Localized note" },
  "sources": [{ "name": "Primary source", "url": "https://example.org/source" }],
  "audio": {
    "url": "https://example.org/adhkar.mp3",
    "format": "audio/mpeg",
    "source": "Recording source",
    "reciter": null,
    "license": "Explicit reuse terms",
    "duration": null,
    "playbackAllowed": true,
    "redistributionAllowed": false
  },
  "verification": {
    "status": "verified",
    "by": "Qualified human reviewer",
    "date": "YYYY-MM-DD",
    "hash": "sha256 of reviewed content and attribution"
  }
}
```

`translation` is `null` when no reviewed translation exists in the requested
language. No translation is inferred or filled from another language.
`audio` is `null` when a recording is unavailable. Audio URLs must use HTTPS;
source, license and both permission flags are required. Playback requires
`playbackAllowed: true`; offline download additionally requires
`redistributionAllowed: true`. Unknown rights must remain disabled. Audio is
played with native browser controls (including seeking), one active track at a
time. Downloads are user-initiated per track, require persistent browser
storage permission, and are limited to 25 MB per recording. No audio library
is downloaded automatically.
`verification.status` is generated as `unverified` in development builds when
the source entry is unreviewed; the client refuses to display such API rows.
`sources` and per-language translation provenance are retained when adapting
the API to the existing card/search data model.

## Versioning and integrity

The manifest's `contentVersion` changes with generated API content. Its file
records contain a SHA-256 checksum for each language/section JSON file. The
client verifies the checksum when Web Crypto is available, then validates
the response schema, entry count, source attribution and human-review
metadata before rendering. Additive fields are backward-compatible within API
version 1; breaking response changes require a new versioned API path.

## Providers evaluated

### Mnarah reviewed source set — runtime provider

`data/source/adhkar.json` is the canonical import/review input. `tools/build-data.js`
generates the static API and the legacy `data/*.json` application files. The
checked-in source set currently contains no entries: previous content was
explicit test placeholder text, not authentic adhkar, despite being marked
verified. Empty sections are intentional until real content receives qualified
human review. Production generation rejects an empty or unverified source set.

### Islamic.app — import candidate only

Documentation: [Dhikr API](https://docs.islamic.app/api-reference/dhikr).
The docs describe a Hisn al-Muslim collection with Arabic and English fields
and named morning/evening/after-prayer groupings. The documented base entry
shape does not offer French. The docs describe source/repeat/virtue metadata as
an incremental curation available only on a subset of entries, and the base
English/Arabic payload includes HTML as well as plain text. The `/entry/`
response was reachable during evaluation, but the shortcut endpoint could not
be reliably fetched in this environment. No redistribution license for the
content was established from the API documentation.

The existing importer at `tools/import-islamic-app.js` is an opt-in candidate
capture tool, not a production client. It must not be used to mark content
verified or to publish its output without checking the raw payload, exact
Arabic, references, repetition guidance, translation provenance, license and
qualified review.

### Athkar API (`athkar.thkee.com`) — candidate importer

Documentation: [Quick start](https://athkar.thkee.com/en/quickstart/),
[content model](https://athkar.thkee.com/en/concepts/), and
[audio guide](https://athkar.thkee.com/en/guides/audio/). The provider states
that its content and recordings are free for any use. Its API is currently
documented as beta, and each dhikr carries a publication state (`draft`,
`in_review`, or `published`). The collection endpoint used by Mnarah is
`https://athkar-api.thkeecdn.com/v1/collections/morning-evening`. It returns a
combined morning/evening collection; each item supplies `position`,
`repeat_count`, and a dhikr record with Arabic text, time-of-day metadata,
references, translations, and recordings when available.

The live collection evaluated for this integration contained 24 entries, but
the returned records were marked `draft` and had empty reference and
translation arrays. The importer at `tools/import-athkar-api.js` preserves the
raw response and creates `data/source/candidates-athkar-api.json`. It never
modifies `data/source/adhkar.json`, assigns a human reviewer, or marks content
verified. The combined collection is not split into separate morning and
evening lists by guessing; `time_of_day` and the source wording must be reviewed
first. The provider’s published status is useful provenance, but it does not replace
Mnarah’s qualified review and per-entry reference checks.

Run it with:

```bash
npm run import:athkar-api
```

Audio candidates are recorded as provider metadata only. They are not enabled
in the application until a reviewed canonical entry contains a valid recording
record with explicit playback and redistribution permissions.

### Hisn al-Muslim (`hisnmuslim.com`) — candidate importer only

The public API index inspected for this integration is
[`https://hisnmuslim.com/api/husn.json`](https://hisnmuslim.com/api/husn.json).
It links the Arabic catalogue at
[`https://hisnmuslim.com/api/ar/husn_ar.json`](https://hisnmuslim.com/api/ar/husn_ar.json)
and the English catalogue at
[`https://hisnmuslim.com/api/en/husn_en.json`](https://hisnmuslim.com/api/en/husn_en.json).
Those catalogues link individual chapter JSON documents through their `TEXT`
fields. Chapter 27 is the combined morning/evening adhkar chapter; chapter 25
is the after-prayer chapter. The importer keeps chapter 27 combined rather than
duplicating or guessing which records belong in separate periods.

The observed record fields include `ID`, `ARABIC_TEXT`,
`LANGUAGE_ARABIC_TRANSLATED_TEXT`, `TRANSLATED_TEXT`, `REPEAT` and `AUDIO`.
The importer preserves the original Arabic string, order, record IDs and
repetition counts, compares Arabic/order across the two language endpoints,
and reports entries without English text. The English catalogue has no
French counterpart. The API records inspected did not provide adequate
per-entry citation, translator attribution, license, reciter or audio duration
metadata; these must not be inferred or marked verified.

The catalogue advertises full-section audio via `AUDIO_URL`. The observed
Arabic links are
[`http://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_028.mp3`](http://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_028.mp3)
for combined morning/evening and
[`http://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_026.mp3`](http://www.hisnmuslim.com/audio/ar/ar_7esn_AlMoslem_by_Doors_026.mp3)
for after-prayer. Individual record `AUDIO` fields observed in the chapter
responses included
[`http://www.hisnmuslim.com/audio/ar/75.mp3`](http://www.hisnmuslim.com/audio/ar/75.mp3)
and
[`http://www.hisnmuslim.com/audio/ar/66.mp3`](http://www.hisnmuslim.com/audio/ar/66.mp3).
These URLs have `.mp3` suffixes, but their HTTP content type, recording
attribution and redistribution permission were not established. All observed
audio URLs use HTTP, which the app will not play because the player requires
HTTPS. Audio candidates therefore carry unknown license/reciter/duration and
both playback and download permission flags are false. No candidate audio is
automatically cached. Full-section audio links are recorded as source URLs,
not made into per-entry recordings.

`npm run import:hisnmuslim -- --confirm-content-rights` captures an
unverified candidate at `data/source/candidates-hisnmuslim.json`; use it only
after establishing permission to copy/redistribute the provider's text. An
alternate output path may be specified with `--out <path>`. The script never
overwrites the canonical source and its candidate output is not accepted by
the production build. Preserve the candidate for qualified review, verify
content provenance and licensing, and only then map approved entries into the
canonical schema. No Hisn content is currently bundled.

### QuranEnc — limited Quran translation candidate

Documentation: [QuranEnc API](https://quranenc.com/en/home/api) and its
[OpenAPI definition](https://quranenc.com/openapi.json). The API documents
Arabic text and translations in multiple languages, including English and
French, but supplies Quran aya translations, not the general adhkar collection
or hadith content needed by Mnarah. Its API docs establish public read access
and CORS, but not permission to redistribute the content in Mnarah. It is not
queried by the app and must not be treated as a licensed content source without
separate permission review.

Neither external candidate is trusted as a runtime source. A future adapter
may import from multiple providers, but API responses remain candidates until
their source, licensing and religious content have been checked and entered
into Mnarah's reviewed source set.

## Verification and update workflow

1. Capture the original provider response and record its URL, retrieval date,
   license/terms and any version identifier.
2. Compare Arabic wording and references against two independent reliable
   sources. Keep each source attached to the entry.
3. Have a qualified human reviewer verify the Arabic, citations, repetition
   count, and any virtue/explanation. A translation needs its translator,
   source and reuse license; have a qualified reviewer review it as well.
4. Record the review with `node tools/verify.js --by "Reviewer Name" --ids morning-001`.
   Only the actual reviewer may be named. Never use AI output as a review.
5. Run `npm test`, then `npm run build:data`. The release build refuses empty,
   unverified, or changed-after-review content.
6. Deploy the generated `api/v1/` and `data/` files together.

`npm run build:data:dev` is for testing only. It may emit empty or unverified
entries; the client still filters unverified entries, and this command is not
a substitute for review.

## Offline behavior

The Adhkar service validates all three section responses as a unit and stores
the last valid non-empty snapshot per language in local storage, alongside its
`contentVersion`. Network failures and invalid API responses use that snapshot.
An empty API update never overwrites a previously cached non-empty snapshot.
The service worker uses network-first refresh for same-origin `/api/v1/`
responses and caches only non-empty entries with verification and source
metadata; other app resources remain available from the offline shell. When
connectivity returns, the current language's content is refreshed. Favorites,
progress, statistics, settings and sync storage keys are independent of this
content cache. Audio is excluded from automatic service-worker/API caching.
Only a user-requested download with explicit playback and redistribution
permission is written to the dedicated `mnarah-audio-v1` Cache Storage bucket;
that bucket is retained across app shell updates.

## Adding a provider

Add a candidate importer under `tools/` that preserves raw responses and
records source/license metadata. Map it into `data/source/adhkar.json` only
after review. Do not fetch a provider from the client or merge providers
automatically: adapters must preserve Arabic originals, translation provenance,
references, repetition counts, categories, per-entry review status and source
attribution. Validate its output with the existing pipeline before release.
