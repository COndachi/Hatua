# Project 95 — web app

Static front-end for Collo's Project 95 tracker, served by GitHub Pages so it
runs without Google's "created by a Google Apps Script user" banner.

**This repo is the source of truth for the UI.** Edit `index.html` here and push
to `main`; GitHub Pages rebuilds in about a minute. The older flow (editing
`Index.html` in the private `project95` repo and running `build-web.py`) stopped
being used in July 2026 and that copy is stale. Do not regenerate over this file.

The server side (Apps Script `Code.js`) is deployed with clasp from the Mac
folder; the copy in the private repo is behind the live deployment.

It stores no secrets: the access code is typed by the user and kept in
localStorage on their own device. Data lives in the owner's Google Sheet behind a
code-gated API.

## The walking panel

`landscape.js` draws the street at the top of Today. The phone's clock picks one of
four painted Kigali scenes (Kimihurura in the morning, Kigali Heights at midday,
downtown after rain, Kiyovu in the evening); no location is asked for. Today's step
total moves a separate walker along the front pavement, from your gate to the
lookout at the step aim, past the corner café, the bus stop, the market and the
roundabout. The two never mix, so reaching the aim early does not change the sky.
The walker walks forward once when the number goes up, then stands still. With
reduced motion on, it just shows the right place and the street changes without a
fade. The pictures are original AI-made illustrations, not real routes or weather.
Only the scene on show is downloaded (about 100 to 145 KB each).

Under the street, Today shows one summary (steps, food, protein, water, each with a
tick when done) and a quick log. The bars and running totals are on Progress.

Tests (Node 20 or newer): `node --test tests/*.test.js`. The page tests also need
`playwright-core` and Chrome; set `PLAYWRIGHT_CORE` if it lives elsewhere, or
they are skipped. Screenshots with invented numbers: `node preview/shoot.js`.
