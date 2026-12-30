# SpendWise

Sign-in, onboarding, accounts, categories, transactions, transfers, exchange rates, budgets, savings
goals, analytics, CSV export and in-app notifications. `/demo` is a sample ledger that needs no setup.
It installs to a phone's home screen.

```bash
npm install
npm run dev            # local development
npm test               # money, ledger, planning and Worker tests
npm run build          # type check and production build
npm run build:preview  # single self-contained HTML file in dist-preview/
```

`src/domain` holds money rules with no React or Firebase imports. Screens read one `Store`
interface, served by `sample.tsx` or `firestore.tsx`.

`vercel.json` sets the single-page rewrite and basic security headers. Other hosts need the same rewrite.

## Offline

The app's files are cached, so it opens without a connection. Financial records are kept in memory only:
an open tab can still be read offline, a reload cannot load them, and changes are refused, not queued.

## Run with the local emulators

Needs Java 11 or later (newer emulator versions may need a newer Java).

```bash
cp .env.example .env.local
npm run emulators    # in one terminal
npm run dev          # in another
npm run test:rules   # security rules, including cross-user access
```

## Real Firebase project

Enable email/password sign-in and Firestore, fill `.env.local`, then deploy the rules with
`npx firebase deploy --only firestore:rules --project <id>`. Do this before anyone signs up.

## Exchange rates (Cloudflare Worker)

Rates come from [ExchangeRate-API's open endpoint](https://www.exchangerate-api.com/docs/free): no key,
updated daily, attribution required (the app shows the link), caching allowed, redistribution not.
So `worker/` only answers signed-in users of your Firebase project.

1. In `worker/wrangler.toml`, set `FIREBASE_PROJECT_ID` and `ALLOWED_ORIGIN` (your site address).
2. `cd worker && npx wrangler deploy`
3. Set `VITE_RATES_URL` to the Worker address and rebuild.

The Worker rejects the Auth emulator's unsigned tokens, so local emulator runs show "rate pending".

## Decisions

- Each foreign entry stores its own rate, date and source. Later rate changes never rewrite history.
- There are no historical lookups. A past-dated foreign entry takes a rate you type, or stays pending.
- Budgets are monthly and tied to the base currency they were set in; they are not converted.
- A savings goal earmarks money inside one account and is never added to your balance.
- Notifications are calculated on screen. No email or push.

## Before real users

Run `npm run test:rules` (it has not been run yet; pushing to GitHub runs it too) and write the privacy policy and terms.

## Artwork

`src/assets/hero-art.webp` is an original three.js render; its scene is in `design-source/hero-art.html`.
The phone screens (`shot-*.webp`) are captures of the sample ledger. Retake them when those screens change.

## Advice

`/advice` in the app shows tips computed on the device. "Ask the AI" calls the same Worker (`POST /advice`),
which runs a small model on Cloudflare Workers AI. Cloudflare's free plan includes 10,000 Neurons a day and
then fails instead of charging. The ten-per-hour limit is per Worker instance, so it is not a strict cap.

## Sign-in methods

In the Firebase console, under Authentication:

1. Sign-in method: enable Email/Password, Google and GitHub.
2. GitHub: create an OAuth app at github.com/settings/developers, using the callback URL Firebase shows. Paste its client ID and secret into the Firebase console only, never into this repo or a `VITE_` variable.
3. Settings, Authorized domains: add your Vercel domain.

Social sign-in uses a popup. Test it in the installed app on a real iPhone, where popups can behave differently.
The buttons use single-colour marks from `simple-icons`; Google's brand guidelines ask for its official button assets, so swap those in before launch.

## Recurring entries

Rules live in `users/{uid}/recurring`. Nothing is recorded until the person confirms. Each occurrence has a fixed transaction id, so it cannot be recorded twice. Transfers cannot repeat yet. Deploy the updated `firestore.rules`.

## Deleting an account

Settings, Delete account. The person signs in again, records are erased, then the login. An interrupted deletion is resumed on the next visit. Deploy the updated `firestore.rules` first, or it will fail.

## CSV import

Income and expenses only, up to 2000 rows into one account. Dot decimals only. Ambiguous dates must be chosen. Row ids come from the content, so importing a file twice adds nothing.

## Transfer costs

Cross-currency transfers can carry a market rate (`rate`, from sent to received currency): automatic for today, otherwise typed. Cost = expected at that rate minus received. Fees charged separately as expenses are not included. Deploy the updated `firestore.rules`.
