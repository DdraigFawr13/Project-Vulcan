# UI style: Firelit cloth

Morgan picked this look on 2026-12-22 (V-397, V-400), replacing V-037. Pictures: https://claude.ai/artifact/PQYyxebjRDhCWDMp4PSG13. Every screen and every screen mock-up follows this file. `docs/FIRELIT_CLOTH.md` holds the coming layout, which replaces "Sizes and layout" slice by slice.

## The idea

Dark woven cloth by firelight, over a valley that keeps its own light.

- **The page is plum cloth.** The bar, sheets, trays, cards and full pages are one weave, ended by a woven band.
- **What you press is a patch sewn on.** Brown on the bar and the map, slate on a page, always with a stitched edge.
- **What is on glows ember.** The open tab, the pressed speed, a page's main button.
- **What you read is cream on the cloth**, in a book face. Seams divide; no boxes inside boxes.

Ornament never costs readability.

## Tokens

`src/ui/tokens.css` holds every value; no other sheet writes a colour or a font name (`tools/tests/cloth.test.ts`).

| Token | Use |
| --- | --- |
| `plum`, `plum-deep` | the ground of every page; what lies behind it |
| `dye-1` to `dye-7` | cloths that tell people, homes or laws apart, never with a meaning of their own |
| `button`, `button-page` | a patch on the bar or map; a patch on a page |
| `on`, `main` | ember fills: what is on; the page's one main button |
| `cream`, `cream-soft`, `cream-on` | text; asides, labels and times; text on a patch |
| `ember-text` | what a tap explains or sets: "why?", links, the present setting, an entry's number |
| `bad-text` | a warning in words |
| `seam`, `hair`, `track`, `night`, `shade` | stitches; hairlines; a bar's empty part; outlines; a veil over the map |
| `plain-thread`, `sleep` | an amount with no mood; sleep on the day strip |
| `bang`, `bang-ground` | "needs an answer": red on white in a red ring, always with a mark or count |
| `mood-ok`, `mood-low`, `mood-bad` | moss, amber and red threads: mood, need, memory, health and progress |
| `gilt`, `gilt-leaf` | magic's school marks only, never text (V-338) |
| `map-*`, `blood` | marks drawn on the map, which keep their own look |

Text is at least 4.5 to 1 on every cloth it can lie on, measured under the weave's lightest thread; seams and mood threads are at least 3 to 1 on plum. The test measures both, so a new colour or cloth goes in its lists.

## Type

| Role | Face | Sizes |
| --- | --- | --- |
| Reading text, the clock | Gentium Book Plus | 16 px body, 14 px asides (italic) |
| Names, headings, buttons, tabs | Almendra 700 | 22 px sheet title, 16 px buttons, 14 px portrait names |
| Digits inside those | Gentium Plus | Almendra's 1 reads as an I, so its ten digits are not used |

- No text under 11 px anywhere. Almendra is for a few words, never a sentence.
- Faces come from Google Fonts (Open Font License), with Georgia behind them.

## The sewn pieces

Drawn by `tools/draw-ui.mjs` at 2 art pixels to 1 CSS pixel, baked to small images that tile, 150 KB at most in all (the test checks).

- `ui.weave`: the threads, see-through, laid over any dye (`--woven`).
- `ui.stitch`, `ui.stitch.on`: a patch's sewn edge as a 9-slice border, plain and lit.
- `ui.band`: the woven band that ends the bar and tops a sheet.
- `ui.knot`: the marker on a thread (a bar's "potential" or tick).
- `ui.book`, `ui.bell`, `ui.map`: the pictures on the map's round buttons.

## Sizes and layout on a phone (390 px)

- **Tap targets are at least 44 px** in both directions, including a sheet's round ✕ and the speed buttons (V-077). The browser smoke checks it at 390 px.
- The top line lies on the map: name, date, one line of weather and mood, and under it an ember patch while a danger lasts (brown, "Over: ...", until its end is read); then ❚❚ (lit, it plays on), the speed (a list) and » (Jump ahead), round. The foot has five words: Valley, People, Laws, Stores, Moot. On the map: the book, the bell, the map.
- Under the map: the band (four sewn figures and "N more"; nine from 641 px), then the news, two lines at most. Marks keep their corners: "!", pin or "†" top right, dark path top left, "+" bottom left, gift bottom right; mood is the thread under the name. Under 740 px high the figures show to the waist, so the map keeps 40%.
- A word's page is tall, top line to menu (sideways, all but the menu). A tapped thing (tile, item, animal, hall, market) is a low sheet, 40% at most: picture, name, a soft line, rows. Title, ✕ pinned.
- The selected tile gets a pale gold outline with a dark edge, visible on every ground.
- From 641 px the page docks on the right; from 1000 px all else moves over for it.

## Ledger lines and "why?"

- Ledger lines hang on a cord under their day: a face or a bead, the hour, the sentence. In a chain a line has its entry number in ember text at the left and its time in italic `cream-soft` above.
- An open "why?" chain steps each cause in one notch under the line it explains, joined by a thin thread. It ends in an italic "older record" when the cause has been archived.
- "why?" is offered only where the chain says more than the world's beginning (LESSONS 2026-10-17). Players never see raw type ids.

## What a new screen must do

1. Read colours and faces from the tokens; no literal colours or fonts.
2. Put pressing on a stitched patch and reading straight on the cloth; one main button to a page.
3. Keep every tap target at 44 px or more, every text at 11 px or more and 4.5 to 1.
4. Never let colour be the only signal: a mark, a word or a count goes with it.
5. Fit 390 px without horizontal overflow; a new page goes under a menu word or in the book.
6. Keep a tapped thing's sheet within 40% of a phone's screen.
7. Offer no tool that orders one colonist or marks tiles (V-015): levers are priorities, standing orders and laws.
8. Show its mock-up at 390 px with a screenshot before it is built (VR-57).
9. Answer every tap: a pressed patch lights and sinks, and a button that starts something slow (Settle here) says so and takes no second tap.
10. Take levers while paused; they apply at once, so nothing reads "waits for time".
