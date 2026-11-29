# Quiz design system

Chosen Nov 28, 2026: **Direction A (Field guide) with the floor plan from Direction C**. The mockups of all three directions are in `directions.html` in this folder.

## Idea in one line

A well-made library pamphlet that happens to be interactive. Warm paper, black ink, one red that only ever means "a company turned this on for you." The floor plan of a home appears twice, when you pick your devices and at the top of your checklist, and it goes quiet as you fix things.

## Who it has to work for

Older adults at a library workshop, a parent on a cracked Android phone, someone reading in Spanish or Arabic, a classmate scanning a QR code during the pitch. Every decision below comes back to those four people.

## Color

| Token | Hex | Use |
|---|---|---|
| `--paper` | `#F4EFE4` | Page background |
| `--card` | `#FBF8F1` | Raised surfaces, answer buttons |
| `--ink` | `#1D1B17` | Text, borders, primary buttons, selected states |
| `--ink-soft` | `#3B372F` | Body copy under headings |
| `--mute` | `#6B655A` | Labels and metadata (5.3:1 on paper) |
| `--rule` | `#D9D1C1` | Hairlines and empty progress segments |
| `--stamp` | `#C8401E` | Only for "On by default" stamps and devices that still need attention on the floor plan |

One accent, used for one meaning. No gradients, no shadows except the soft drop under the floor plan card. No dark mode in v1, because the paper look is the identity and printing needs it.

## Type

| Role | Font | Notes |
|---|---|---|
| Headlines | Newsreader 500 | Editorial serif with optical sizes. Questions and screen titles only. |
| Everything else | Atkinson Hyperlegible Next 400/700 | Designed by the Braille Institute for low-vision readers. |
| Arabic | Noto Naskh Arabic 400/600 | Sits after the Latin fonts in every stack, so Arabic letters use it and English words inside Arabic text keep the quiz's fonts. Letter spacing is turned off in Arabic because it breaks how letters join. |

Base size is 17px. A large text button in the header raises it to 20px. Headlines use `clamp()` so they stay big on phones without overflowing. Labels in small caps style (uppercase, 0.08em tracking) are used sparingly for kickers like "Alexa, question 3 of 5."

Fonts are stored with the site. The live quiz never calls Google Fonts or any other outside server, because the quiz promises that nothing about a visitor leaves their phone.

## Layout

- Phone first. Content column is 34rem max, centered, with 24px side padding.
- One question per screen. Back and Next sit at the bottom where thumbs reach.
- Tap targets are at least 48px tall. Answer buttons are full width.
- All spacing and alignment use CSS logical properties (`margin-inline-start`, `padding-inline`), so Arabic flips right to left with no separate layout. Arrows and chevrons mirror in RTL.

## Components

**Progress meter.** Thin segmented bar under the header, one segment per screen in the current device's questions. Filled segments are ink, empty ones are rule color.

**Answer button.** Full width, 1.5px ink border, 4px radius, card background, radio circle on the leading edge. Selected state inverts to ink background with paper text.

**Stamp.** Uppercase, 1.5px stamp-red border, rotated -1.5 degrees, reads "On by default." It appears only on settings a company enabled without asking. Never used for decoration.

**Checklist item.** A square checkbox, a bold title, an optional stamp, the menu path written as `More › Settings › Voice Purchasing` with red separators, and one plain sentence on why it matters. A "Source" link sits under it. Checking an item strikes through the title and fades it.

**Floor plan.** An architectural drawing, not clip art, drawn to one scale: solid black walls (thicker outside), window symbols set into the walls, door leaves with their swing arcs, faint tile in the kitchen, entry, and bath, faint boards in the living room and bedroom, and furniture sized like the real thing (L-shaped counter with sink and range, table for four, sofa, armchair, rug, tub, toilet, queen bed). Room labels are small caps on open floor, each with a paper halo so no line ever runs through a word. Each device sits in a likely room as a small marker, and a caption says it's an example home, since people keep devices in different places. On the device picker, tapping a marker or the list below selects it. On the checklist, a device with unchecked steps has a red halo, and the halo disappears when all its steps are done.

**Roomba route.** The Roomba has no fixed room. A faint dotted route runs from its dock in the bedroom, around the living room, in a loop around the kitchen table, and back across the rug. It stays on open floor, clear of furniture and labels, and its corners are rounded. Tapping the Roomba drives it along the route for 10 seconds, turning at corners and leaving a gray trail that fades when it docks. It shows, without words, that a robot vacuum maps the whole home.

**"What it collects" panel.** A short two-column panel shown once per device after its questions: what the device collects, and where that data goes. Plain sentences, each one traceable to the Device Matrix.

## Motion

Screens fade in and rise 8px over 220ms. Checking an item draws the check mark. The Roomba drives its route only when someone taps it. That's all. For people who set "reduce motion" on their phones, screens and checks don't animate and the Roomba's route simply appears, without the vacuum moving.

## Print

The checklist prints in black on white: no header, no buttons, no floor plan. Each device starts with its name, items keep their checkboxes and menu paths, and source links print as short URLs. Target is one or two pages per device.

## Writing rules

- Plain, specific sentences. Say what the setting does and what happens if you leave it alone.
- Every factual claim comes from the Device Matrix and carries its source and the date it was checked. If a step can't be verified, it stays out.
- Menu labels change. Each checklist says that labels may differ slightly in your app.
- No em dashes, no exclamation points, no "unlock," "journey," "empower," or "simply." Run `python tools/slop_lint.py` on every content file.

## Not allowed

Gradients, glows, emoji, stock or 3D illustrations, purple anything, cards inside cards, tracking scripts, analytics, cookie banners, outside fonts or CDNs.

## Files

- `index.html`, `css/quiz.css`, `js/app.js`: the quiz
- `content/devices.json`: device list and floor plan positions
- `content/<device>.json`: questions, "what it collects," and checklist steps for one device, in the Device Matrix format
- `content/ui.json`: interface text, keyed by language

Text fields are objects keyed by language (`{"en": "...", "es": "..."}`). A missing translation falls back to English, so Spanish and Arabic can be filled in one field at a time.
