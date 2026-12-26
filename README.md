# Know Your Bible

A Bible quiz app for Sunday school teachers. It has 504 questions, team games, homework, WhatsApp and printed quizzes, and it works without internet. Children's names and scores stay on the phone.

- **Web app (Android, iPhone, computers):** https://pachemwi.github.io/bible-quiz/. Open it once, then install it from the browser menu.
- **Android app (APK and Play Store bundle):** the repository's Releases page.
- **Teacher guide:** inside the app, under Settings → How to use this app.
- **Acceptance test record and pilot plan:** [docs/ACCEPTANCE.md](docs/ACCEPTANCE.md)

## For developers

Stack: Preact and TypeScript with Vite, an offline PWA (vite-plugin-pwa), IndexedDB through Dexie, and Capacitor for Android.

```sh
npm ci
npm run dev          # local development server
npm run bank         # rebuild public/data from data/appendix-a.txt (checks all counts)
npm run build        # type-check, build and size check (limit 5 MB)
npm run test:unit    # logic tests
npm run test:e2e     # browser tests in Chrome at 360 px, including acceptance tests
```

- **Interface text:** all of it is in `src/strings.ts`, so another language can be added there.
- **Question bank:** a versioned JSON file in `public/data`. It is kept separate from the teacher's own data, so app updates never touch the teacher's questions.

## Releasing

- **Web:** every push to `main` builds and publishes to GitHub Pages. Installed apps show "Update now" when they next open, but never during a game.
- **Android:**
  1. Raise `version` in `package.json`.
  2. Commit, then push a tag such as `v0.9.1`.
  3. The **Android app** workflow builds a signed APK and AAB and attaches them to a GitHub Release. Every push to `main` also builds them as a download on the workflow run page.
- **Icons:** after changing `public/icon.svg`, run `node scripts/android-icons.mjs`.

### Signing key (important)

Every Android update must be signed with the same release key.

- **Where the key is:** the key and its password are kept outside the repository, in the product owner's OneDrive folder `Bible Quiz/signing/`. A copy is also held in the GitHub secrets `KYB_KEYSTORE_BASE64`, `KYB_KEYSTORE_PASSWORD`, `KYB_KEY_ALIAS` and `KYB_KEY_PASSWORD`.
- **If it's lost:** installed apps cannot be updated.
- **Keep a second copy** somewhere safe.
- **App ID:** `io.github.pachemwi.knowyourbible`. It must never change.
