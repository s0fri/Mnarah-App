
# Mnarah | منارة

**A complete digital companion for daily adhkar, prayer times, and mosque displays.**

Mnarah provides morning and evening adhkar, after-prayer remembrance, offline prayer-time calculations, Adhan notifications, and a dedicated mosque display mode.

The canonical adhkar source is currently empty pending source-rights checks and
qualified review; the app displays an explicit unavailable state rather than
unreviewed placeholder text.

Available as a Web App / PWA, with Capacitor support for iOS and Android.

## Features

- Morning and evening adhkar.
- After-prayer adhkar.
- Arabic, English, and French interfaces.
- Adhkar audio playback controls; offline downloads require explicit
  redistribution permission.
- Offline prayer-time calculations.
- Adhan notifications and prayer scheduling.
- Dedicated mosque display mode.
- Local data storage and progress tracking.
- Progressive Web App support.
- Capacitor integration for iOS and Android.

## Requirements

- Node.js 20 or later.
- npm.
- Firebase CLI for deployment.
- Capacitor tooling for native application builds.

## Getting Started

Clone the repository and install dependencies:

```bash
npm install
```

Run the application locally:

```bash
npx serve .
```

Open the application using the local URL provided by the server.

- `index.html` — Main application.
- `display.html` — Mosque display mode.

## Development Commands

### Run Tests

```bash
npm test
```

Runs the automated Node.js test suite.

### Development Data Build

```bash
npm run build:data:dev
```

Builds application data without requiring verification.

Useful during development. Empty source data is permitted.

### Production Data Build

```bash
npm run build:data
```

Builds release-ready application data.

The release build:
- Rejects unverified entries.
- Rejects content or attribution modified after verification.
- Validates source and translation metadata.
- Generates application data under `data/`.
- Generates versioned API files under `api/v1/`.

**Never use the development build as a substitute for production verification.**
The app loads the same-origin API through a validating client and retains the
last valid non-empty content snapshot per language for offline use. Provider
evaluation, schemas, attribution and the human-review workflow are documented
in [`docs/API.md`](docs/API.md).

Hisn al-Muslim is supported as a candidate-import source only. Its text,
translation and recording rights must be verified before content can be
published; see the provider-specific limits and import instructions in
[`docs/API.md`](docs/API.md).

### Deployment

```bash
npm run deploy
```

Runs the configured deployment workflow, including tests, data generation, and Firebase deployment.

Ensure Firebase is configured and authenticated before deployment.

## Data Verification

Mnarah uses a verification process to protect the integrity of its religious content.

Only content that has been genuinely reviewed should be marked as verified.

Example:

```bash
node tools/verify.js --by "Reviewer Name" --ids morning-001,morning-002
```

Or verify an entire section:

```bash
node tools/verify.js --by "Reviewer Name" --section morning
```

Verification records include:
- Reviewer identity.
- Verification date.
- Content hash.

Changing approved text invalidates its verification hash. Modified content must be reviewed again.

## Project Documentation

Start with the project status document:

| Document | Purpose |
|---|---|
| `docs/STATUS.md` | Current project status, completed work, and remaining tasks |
| `MOSQUE.md` | Mosque display mode documentation |
| `API.md` | API structure and usage |
| `NATIVE.md` | Capacitor and native application setup |
| `PRIVACY.md` | Privacy and data handling |
| `STORE.md` | App store preparation and release requirements |

## Project Principles

Mnarah is developed around the following principles:

1. **Content integrity** — Religious content must be reviewed and traceable.
2. **Offline-first** — Essential functionality should remain available without an internet connection.
3. **Privacy** — Minimize unnecessary collection and transmission of personal data.
4. **Accessibility** — Support Arabic, English, and French interfaces.
5. **Reliability** — Automated tests protect existing functionality against regressions.
6. **Maintainability** — Keep application, data, API, and native components organized.

## Technology

- HTML, CSS, and JavaScript.
- Node.js build and verification tools.
- Progressive Web App technologies.
- Firebase deployment.
- Capacitor for iOS and Android.

## Development Status

Mnarah is an actively developed project.

Passing automated tests does not automatically mean every feature is production-ready. Consult `docs/STATUS.md` before deploying or preparing a public release.

## License

See the repository's license file for the applicable terms.
