# Smart home privacy check (SI 332 Group 10 prototype)

A free web quiz. People pick the smart devices they own, answer a few questions, and get a checklist of privacy settings to change with the exact menu path for each. No account, no backend, no tracking. Answers stay in the visitor's browser.

**Live site:** https://homeprivacycheck.github.io

Design decisions and rules: `design/DESIGN.md`. The board of three style directions we compared is kept out of this repo because it loads fonts from Google.

## Run it locally

From this folder, run:

```bash
python3 -m http.server 8332 --bind 127.0.0.1
```

Then open http://localhost:8332. Opening `index.html` directly from Finder won't work, because the quiz loads its content files over HTTP.

## Publishing

The site is GitHub Pages, served from the `main` branch of this repo. Push to `main` and the live site updates in about a minute. GitHub adds no analytics or cookies, and this repo is public so anyone can check that the quiz collects nothing.

To edit without installing anything, open a file on github.com, click the pencil icon, and commit to `main`.

## QR code

`assets/qr-code-labeled.svg` (code with the address underneath) is for flyers and slides. `assets/qr-code.svg` and `assets/qr-code.png` are the code alone. The code holds the site address directly, with no redirect or scan counter, so it never expires and scanning it tracks no one. If the address ever changes, edit `URL` in `assets/make_qr.py` and run it (`pip install segno` first).

## Status (Nov 28, 2026)

| Device | Content file | Status |
|---|---|---|
| Amazon Alexa | `content/alexa.json` | Draft, 5 questions and 14 possible steps from the Device Matrix |
| Ring | none yet | Shows as "Checklist coming soon" |
| iRobot Roomba | none yet | Shows as "Checklist coming soon" |
| Smart fridge | none yet | Shows as "Checklist coming soon" |

Spanish and Arabic are full drafts (Nov 28) and show a "draft translation" notice. They need a fluent speaker to review them before the pitch; when a language is approved, delete `"draft": true` for it in `content/ui.json`. Menu path labels and source titles stay in English on purpose, because they have to match what people see in the app. The Follow Up Mode voice command also stays in English, since Alexa answers in whatever language the Echo is set to.

Fonts are self-hosted in `fonts/` (Latin and extended Latin for Atkinson Hyperlegible Next and Newsreader, Arabic for Noto Naskh Arabic, about 360 KB total). The page makes no requests to any other server. The Arabic file only downloads when Arabic text is on screen. All three families use the SIL Open Font License 1.1, with no reserved font names. Each license sits next to the fonts as `OFL-<font>.txt`.

## Adding a device

1. Copy `content/alexa.json` to `content/<id>.json` (for example `ring.json`) and replace the content with that device's Device Matrix entry.
2. In `content/devices.json`, set that device's `"status"` to `"ready"`.
3. Reload. The device becomes selectable, its questions appear after Alexa's, and its steps join the checklist.

What goes in a device file:

- `sources`: every link you cite, with a short label. Steps refer to these by key.
- `checked`: the date you last checked the steps against the company's help pages.
- `questions`: each has a `prompt`, a one-sentence `context` explaining why we ask, and `options`.
- `collects`: plain sentences for "What it picks up" and "Where it goes."
- `steps`: one per setting. Give each a `title`, a `why`, and one of `path` (menu steps as a list), `where` (a place, when there's no clean menu path), or `say` (a voice command). Add `"defaultOn": true` only if the company turns it on without asking; that adds the red stamp. Add `showIf` to show a step only for certain answers, for example `{"kids": ["yes", "unsure"]}`.
- `notes`: optional warnings that show at the top of the device's checklist when `showIf` matches.

Text fields look like `{"en": "..."}`. To translate, add `"es"` or `"ar"` next to `"en"`. Anything without a translation falls back to English.

## Writing rules

Only include a step if a manufacturer help page or a trusted guide backs it up. Write the reason in one plain sentence. No em dashes, curly quotes, or exclamation points.

## Before it goes live

- Confirm the Alexa steps marked as citing the general FAQ against their specific help pages (voice purchasing, presence detection, Follow Up Mode, chat history).
- Confirm the exact name of the human-review toggle in a real Alexa app.
- Scan the printed QR code with an iPhone camera, Google Lens on Android, and an older phone.
