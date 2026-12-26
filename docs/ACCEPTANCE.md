# Know Your Bible: acceptance test record (Release 1)

Spec section 19 lists 12 acceptance tests. Each one has an automated check that runs in Chrome at 360 pixels wide (`npm run test:e2e`). The spec also asks for each test to be run by hand on a low-cost Android phone and on an iPhone, and for the results to be recorded here (spec 21.4).

**Automated run:** 26 December 2026, version 0.9.0. All tests passed.

| # | Acceptance test | Automated check | Auto | Android phone | iPhone |
|---|---|---|---|---|---|
| 1 | Install, turn off the internet, restart, run every mode from start to finish | `acceptance1.mjs` (all 9 ways to play, take-home outputs, Read the verse, Help, all offline) | Pass | | |
| 2 | Import Appendix A: 504 questions, the same count for each type | `npm run bank` stops if the total, a type count or a topic count differs from the spec. `stage2.mjs` checks that the app loads 504 | Pass | | |
| 3 | In a team game, Wrong passes to the next team; the answer appears after the last team tries | `stage5.mjs`: Team battle passing | Pass | | |
| 4 | Undo returns the score to its earlier value | `stage5.mjs`: Undo | Pass | | |
| 5 | A question asked in one quiz does not appear in the next while "Leave out questions already asked" is on | `stage4.mjs`: test 5 | Pass | | |
| 6 | Add one question of every type except picture, edit it, use it in a quiz, delete it | `stage4.mjs`: test 6 and the edit, quiz and delete checks | Pass | | |
| 7 | Paste 20 lines, two of them faulty: 18 added, 2 left in the box | `stage4.mjs`: test 7 | Pass | | |
| 8 | Printed and WhatsApp quiz: every letter in the answer key matches the question sheet | `stage7.mjs` on three quizzes of 20, plus `takehome.test.ts` on all 504 questions | Pass | | |
| 9 | Finish a Practice with some wrong answers: score, topics to revise and wrong list are correct | `stage6.mjs`: test 9 | Pass | | |
| 10 | Lock the phone during a team game: the scores are still there after unlocking | `stage5.mjs`: closing the app mid-game and resuming | Pass | | |
| 11 | Back up, clear the app data, restore: own questions, quizzes, favourites and results return | `stage2.mjs`: test 11 | Pass | | |
| 12 | No screen scrolls sideways at 360 pixels | `stage8.mjs` on every screen, also with Extra large text | Pass | | |

Also checked automatically:
- accessibility (axe) on every screen and game, in light and dark
- all buttons at least 44 pixels high
- speed with the processor slowed six times
- no requests to any other website
- size under 5 MB (currently 0.58 MB)

## How to run the tests by hand

Write Pass or Fail in the table above, with the phone model and date, for example "Pass: Tecno Spark 10, 3 Jan".

- **Android:** install the APK from the GitHub Releases page, or install from Chrome. For test 10, really lock the screen and take a phone call. For test 11, use Settings → Apps → Know Your Bible → Clear storage, then restore.
- **iPhone:** add to the Home Screen from Safari. For test 11, delete the app from the Home Screen, add it again, then restore. Also check that the data is still there after two weeks without opening the app (spec 17.6).

## Pilot (spec Stage 9)

Two or three teachers use the app for two or three Sundays, including one large hall session.

| Teacher | Phone | Sundays used | Hall session | Problems reported | Fixed in version |
|---|---|---|---|---|---|
| | | | | | |
| | | | | | |
| | | | | | |

Questions to ask each teacher after the pilot:
1. Was anything hard to find or understand?
2. Did any question have a wrong answer or a confusing wording? (Note the question number shown in the Bank.)
3. Which ways to play did the children enjoy most, and which did you not use?
4. Did you use homework, WhatsApp or printing? Did it work on your phone?
5. Did the app ever lose scores, freeze or close by itself?

## Before public release (product owner)

- [ ] All 12 tests pass on the Android phone and on the iPhone.
- [ ] Pilot problems are fixed.
- [ ] Answers are checked against the Bible, and NKJV quotations against a printed NKJV (spec 18).
- [ ] NKJV permission and credit line obtained (spec 12.4).
- [ ] Product owner sign-off: name ______________ date __________
