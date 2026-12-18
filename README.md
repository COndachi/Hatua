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

## The walking landscape

`landscape.js` draws the scene at the top of Today. The walker's place comes only
from today's step total and the step aim: home at zero, the hilltop at the aim,
the lake at twice the aim. It walks forward once when the number goes up, then
stands still. With reduced motion on, it just shows the right place.

Tests (Node 20 or newer): `node --test tests/*.test.js`. The page tests also need
`playwright-core` and Chrome; set `PLAYWRIGHT_CORE` if it lives elsewhere, or
they are skipped. Screenshots with invented numbers: `node preview/shoot.js`.
