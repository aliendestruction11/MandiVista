# Google Play listing — MandiVista

Everything here is ready to paste into the Play Console except the two URLs that need
hosting (marked **blocked**). Assets sit next to this file.

| Asset | File | Spec |
| --- | --- | --- |
| App icon | `icon-512.png` | 512×512, 32-bit PNG, no alpha |
| Feature graphic | `feature-graphic-1024x500.png` | 1024×500 PNG |
| Phone screenshots | `screenshots-phone/01…08.png` | 1080×1920, 24-bit PNG, no alpha |

The screenshots are real captures of the app running against the development API, not
mock-ups: sign-in, onboarding and eight screens, taken at 360×640 CSS pixels at 3× so
they land exactly on Play's recommended 1080×1920. Re-take them against production data
before the public launch — the figures in them are development figures.

Play's current limits, worth re-checking in the Console before upload: each side between
320 and 3840 px, the long side at most twice the short side, JPEG or 24-bit PNG with no
alpha channel, 2 to 8 screenshots per form factor.

## App details

- **App name (30 max):** `MandiVista`
- **Short description (80 max):**
  `Live mandi prices, market intelligence and verified trade contacts.`
- **Category:** Business
- **Tags:** Commodities, Agriculture, B2B
- **Contact email:** support@mandivista.in
- **Website / Privacy policy URL:** **blocked on hosting** — once the API is deployed,
  these are `https://<host>/api/legal/privacy.html` and `.../terms.html`, which the
  backend already serves as public HTML from the same text the app shows.

## Full description (4000 max)

```
MandiVista is a market-intelligence and trade-directory app for Indian commodity businesses — traders, exporters, importers, brokers, processors and warehouses.

WHAT YOU GET

Mandi prices that are reviewed before you see them
Prices arrive from mandi WhatsApp groups and trade sources, are parsed, and are checked against nearby prices before they are published. A figure that looks wrong is held back for a human. Every price carries its mandi, its date and its arrivals.

Price history and movement
Seven days to the full series for every commodity, with the day's gainers and losers, mandi-by-mandi comparison and the spread between markets.

A commodity guide worth keeping
For each commodity: trade grades and what the names mean, seed varieties, quality specifications as proper tables, the crop calendar from sowing to arrivals, growing regions, HS codes and the futures contract where one is traded.

Connect — a directory of real businesses
Search traders, exporters, importers, brokers, processors and warehouses by commodity, city and state. Listings are reviewed before they appear.

Mutual contacts
See how many contacts you already share with a business before you call. Your phone book is never uploaded: numbers are turned into one-way hashes on your phone, and only the hashes are compared. It is off until you turn it on, and you can withdraw it in one tap, which deletes every hash we hold for you.

Your market, your watchlist
Follow the commodities and mandis you actually trade. Set a price alert and get told when it is hit.

Market news
Short daily notes on what moved and why, written for people who trade, not for readers.

FREE AND PRO

Free forever: your business profile, the directory, commodity prices, and the guide.
Pro, ₹59 a month or ₹599 a year: full contact details for every business, the names behind your mutual contacts, price forecasts, full market reports, AI market intelligence and better visibility for your own listing.

HONEST ABOUT THE DATA

Prices are indicative and are meant to inform a decision, not to settle a contract. We show where a price came from and when it was recorded. Where we do not have a benchmark mandi for a commodity, we say so instead of inventing one.

PRIVACY

We follow the Digital Personal Data Protection Act, 2023. We ask for consent before contact matching, in plain language, and record the version of the notice you agreed to. You can delete your account from inside the app, which removes your profile, your contact hashes, your watchlist and your alerts. Payment records are kept because invoices must be.

Questions: support@mandivista.in
```

## Data safety form

| Question | Answer |
| --- | --- |
| Does your app collect or share user data? | Yes, collects. No data is sold or shared with third parties for their own purposes. |
| Personal info — Name | Collected. Required. Purpose: account management, app functionality (the business card in Connect). |
| Personal info — Phone number | Collected. Required. Purpose: account management (it is the sign-in), app functionality. |
| Personal info — Email address | Collected, optional (a business contact detail the user may add to their listing). |
| Contacts — Contacts | Collected. **Optional**, off until the user turns it on. Purpose: app functionality (mutual-contact counts). Stored as one-way hashes; the phone book itself is never uploaded. Users can withdraw consent, which deletes every hash held for them. |
| App activity — App interactions | Collected. Optional. Purpose: analytics, to fix what is slow or broken. |
| Financial info — Purchase history | Collected. Required for a paid subscription. Purpose: app functionality, and invoices we are required to keep. Card details never reach our servers. In the Android app the payment is taken by Google Play, and all we store is the purchase token Google gives us and what Google says about it; on the website it is taken on Razorpay's hosted page. |
| Location | Not collected. The user types a city and state; no device location is read. |
| Is all data encrypted in transit? | Yes, HTTPS throughout. |
| Can users request data deletion? | Yes, from inside the app: Settings → Privacy → Delete my account, and the policy gives support@mandivista.in as well. |
| Has your data collection been independently verified? | No. |

**Permissions to declare in the listing:** `READ_CONTACTS` (optional, for contact
matching, asked for only after an in-app consent screen that explains it),
`POST_NOTIFICATIONS` (price alerts), `INTERNET`.

Libraries the app depends on ask Android for more than the app itself needs, and a
built bundle carries whatever they declare unless it is blocked. The permissions
below are therefore blocked in `frontend/app.json` (`android.blockedPermissions`),
which strips them when the app is built. Verify any new one against the app's own
behaviour before unblocking it.

| Blocked | Came from | Why the app does not need it |
| --- | --- | --- |
| `CAMERA` | expo-image-picker | Photographs are chosen from the library; the app never opens the camera. |
| `READ_MEDIA_IMAGES` | earlier app config | Android's own photo picker needs no permission. |
| `WRITE_CONTACTS` | expo-contacts | Contacts are only read, never written. |
| `RECORD_AUDIO` | a transitive library | Nothing in the app records sound. |
| `USE_BIOMETRIC`, `USE_FINGERPRINT` | androidx.biometric | Login is by SMS code; no biometric unlock. |
| `SYSTEM_ALERT_WINDOW` | React Native | The app draws nothing over other apps. |
| `DUMP` | a transitive library | A diagnostic permission never granted to ordinary apps. |

`READ_EXTERNAL_STORAGE` and `WRITE_EXTERNAL_STORAGE` are left in place: older
Android versions still want them when a photograph is picked from the library.

## Closed testing track

Play now requires a period of closed testing with real testers before a personal
developer account can go to production; check the Console for the current number of
testers and days, as it has changed more than once.

- **Track name:** `Closed test — trade desk`
- **Testers:** a Google Group of mandi contacts and trade friends, invited by email.
  Collect the Gmail address each tester actually uses on their phone, or the invitation
  will not appear for them.
- **What to tell testers:**

```
Thanks for testing MandiVista.

Sign in with your mobile number — you will get an OTP. Please go through sign-up
properly: your name, business name, city and the commodities you actually trade. The
prices you see are real mandi prices, so tell us when a figure looks wrong for your
mandi: that is the single most useful thing you can report.

Worth trying: the commodity guide (grades, specs, crop calendar), Connect for finding
businesses, and a price alert on something you watch.

Contact matching is optional. If you turn it on, your phone book is never uploaded —
only one-way hashes of the numbers — and you can switch it off in Settings → Privacy,
which deletes them.

Problems or ideas: support@mandivista.in, or the in-app Help form.
```

- **Release notes for the first closed build:**

```
First closed test build.
- Mandi prices with price history and mandi-by-mandi comparison
- Commodity guide: grades, varieties, quality specs and the crop calendar
- Connect: a reviewed directory of traders, exporters, brokers and processors
- Watchlist, price alerts and daily market news
- Hindi and English
```

## Still blocked on hosting

1. Privacy policy and terms URLs (served by the backend at `/api/legal/privacy.html`
   and `/api/legal/terms.html`).
2. The Razorpay webhook, which the payment flow needs — see `docs/razorpay-runbook.md`.
3. Re-taking the screenshots against production data.
