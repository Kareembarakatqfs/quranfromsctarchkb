# Lesson Player + "Qalqalah (Unrest Letters)" lesson

Nothing existing changes visually: same colours, fonts, branding, light theme only. Lessons without a deck keep today's slides behaviour exactly.

## Files

Add
- `src/components/LessonPlayer.tsx` — the player (stage, navigation, progress, fullscreen, quiz/result logic).
- `src/lib/slideDeck.ts` — deck types, a validator (used by the admin import and the player), the `[..]` red-text parser, and pixel-to-percent layout tables for the 3 backgrounds.
- `src/assets/lesson/` — folder for the 7 uploaded files (names below).
- `src/test/slide-deck.test.ts` — tests for: bracket parsing, rtl cell order, rect-to-percent conversion, validator accepting this deck and rejecting bad JSON, quiz scoring (4/4 shows "Well done").

Change
- `src/routes/_authenticated/learn.$lessonId.tsx` — Slides card: if `slide_deck` exists render `<LessonPlayer deck=… />`, otherwise the current iframe/PDF/link fallback unchanged. Faint fixed `wm-pattern` layer (opacity .05) behind the page only when a deck is shown. "Slides coming soon"/no-resources checks count the deck as slides.
- `src/routes/_authenticated/admin.tsx` — in the existing lesson editor, an "Import slide deck (JSON)" textarea with Save and Clear; validates before saving and shows the error line if invalid. Admin-only (page already admin-gated; RLS also blocks non-admin writes).
- `roadmap.md` — add these tasks.

## Database

Migration (schema only):
- `ALTER TABLE public.lessons ADD COLUMN slide_deck jsonb` (nullable). Existing RLS untouched: students read published lessons, admins manage.
- Recreate `public_lessons()` so `has_slides` is true when `slide_deck IS NOT NULL` as well as the current slide fields. Same return columns, so the visitor lessons list keeps working.

Data (inserted with the data tool, not the migration, per project rules):
- New published lesson "Qalqalah (Unrest Letters)", sort_order after the current highest, short description, 3 objectives, `slide_deck` = the supplied JSON byte-for-byte.
- Published test "Qalqalah Quick Check" on that lesson with the 4 questions (multiple choice, letter shown as Arabic prompt where the deck has `show`, correct_index from the deck). Graded server-side as today.

## How the player works

- 16:9 stage, `container-type: inline-size`; all text sized in `cqw` so it scales as one piece.
- Background chosen by `layout`; banner, cells and side circles positioned absolutely as % of the image from the rectangles you gave. Logo in left circle, calligraphy in right circle, QR card bottom-right (8% width), watermark tiled at .06.
- Cell types big/line/demo/cols/letter/phrase/word/head each get a fixed style; Arabic in Amiri with `dir="rtl"`, UI in Figtree, site tokens for teal/gold/cream/brown. `[..]` segments render in brick #a23f2d with brackets removed. `rtl: true` fills each row of 3 right-to-left.
- Quiz slides: prompt + big Arabic in top box, 2x2 answer buttons in bottom box; lock on click, green/red marking, "Correct." / "Not quite. Answer: X". Result slide: score X / 4, "Well done" if perfect, 2x2 review, "Try again" resets answers and returns to the first quiz slide. Scores stay in the player only.
- Controls: Previous/Next, "Slide X of N", clickable segmented progress bar, arrow keys (when player is focused or fullscreen), swipe, fade/slide transition disabled under reduced motion, fullscreen button, rotate hint in portrait on small screens.
- Each slide is `role="group"` with an aria label; all controls are real buttons with focus rings.
- Missing assets: images are loaded via `import.meta.glob` on `src/assets/lesson/*`, so a missing file just yields no image — plain cream stage, nothing breaks before upload.

## What the owner uploads afterwards

Drag into chat these exact files, which I will place in `src/assets/lesson/`:
`bg-two-wide.jpg`, `bg-six-boxes.jpg`, `bg-grid-3x4.png`, `logo-quran.png`, `calligraphy.png`, `wm-pattern.png`, `qr.png`.

## Risks / notes

- The deck's quiz answers (which option is correct) are visible to the browser. Fine for practice slides; the real test stays server-graded and hidden.
- Answer labels like "Jeem", "Ṭaa" are English letter names from your deck; I will keep them as written (they're answer names, not transliteration of words). Say if you want them changed.
- Rectangles assume the uploaded images are exactly the stated sizes; a different crop would misalign text.
- Cross-origin fullscreen and iOS Safari: iPhone does not support element fullscreen; there the button will fall back to a full-window overlay mode.
- Lesson numbering on other lessons is unchanged because the new lesson goes last.
