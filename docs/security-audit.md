# MandiVista security audit — 12 Dec 2026

This audit covers the backend API, its configuration and the dependencies of both
apps. It was done by reading the code and running checks and automated tests. It is
not a penetration test of a hosted deployment, because no hosted deployment exists
yet. Once the app is on Emergent, repeat the checks under "After hosting" there.

## Fixed in this audit

| # | Finding | Severity | Fix |
|---|---------|----------|-----|
| 1 | **Anyone could post prices through the WhatsApp webhook.** `POST /api/admin/webhook/whatsapp` accepted any JSON with no signature. Prices that matched recent prices were auto-published. | Critical | Every delivery must carry Meta's `X-Hub-Signature-256` over the raw body. With no app secret configured, everything is refused (503). |
| 2 | **Login codes could appear on screen in production.** If `SMS_PROVIDER` named a real provider but its credentials weren't activated, the app fell back to the console provider. That provider returns the code to whoever asked, so anyone could sign in as any number. | Critical | The code is shown on screen only when `SMS_PROVIDER=console` is set explicitly. A fallback writes the code to the server log and never shows it. |
| 3 | Parallel wrong guesses could get past the 5-attempt limit on a login code. The counter was read, then written in a separate step. A used code could also be used twice by two requests at the same moment. | Medium | Each attempt is claimed with a single atomic database update before the code is checked. A code is marked used in one conditional update. |
| 4 | User search text went straight into database regular expressions, in news search and admin business search. A crafted pattern could make the database do heavy work. | Medium | The text is escaped (and news search is capped at 80 characters). |
| 5 | `/api/media/...` checked paths only by their prefix. An encoded `?` or `#` could change the storage URL it fetched. It also refused variety photos, which was a bug. | Low | Paths must match a strict pattern under `commodities/` or `varieties/`. |
| 6 | A crafted chat-import zip could expand to an unlimited size in memory. Only the owner can reach this endpoint. | Low | Text inside a zip is capped at 200 MB (real exports are a few MB). |
| 7 | CORS allowed every origin *with credentials*. The app signs in with a bearer header, never a cookie, so credentialed CORS isn't needed. | Low | Credentials are off. `CORS_ORIGINS` (comma-separated) narrows which origins can call the API. |
| 8 | Backend libraries had published vulnerabilities: Starlette/FastAPI, PyJWT, pymongo/motor, pypdf (used to read PDFs downloaded from the Sea of India site), Pillow, aiohttp, urllib3 and others. | Medium | Upgraded to patched versions. The full test suite passes on them. `python-jose` and `ecdsa` were removed because nothing used them. |
| 9 | The commodity market screen crashed (error 500) for any mandi with grade-level quotes, such as Khoj dal and chana prices. Found when the real chat exports were imported. | Bug (availability) | Fixed a variable-name clash. A regression test was added. |

## Checked and found sound

- **Admin access.** A test walks every API route (`tests/test_security.py`). Every
  route except a short, explicit public list needs a signed-in user. All 59 admin
  routes need an admin or super-admin role. Roles are re-read from the database on
  every request, so demoting someone takes effect immediately.
- **One trader can't reach another trader's data.** Alerts, notifications,
  payments, saved items and the watchlist all filter by the signed-in user's id.
  Business profiles show only published businesses, and contact details depend on
  the viewer's plan.
- **Mass assignment.** Request bodies are typed models, so extra fields such as
  `role`, `verification_status` or `featured` are dropped. No user-facing route
  takes a raw dictionary.
- **Razorpay.** The webhook verifies its HMAC over the raw body and ignores
  repeated events. The checkout callback verifies Razorpay's signature and checks
  that the payment belongs to the caller.
- **Login codes.** Codes come from a secure random generator and are stored hashed
  with bcrypt. A code lasts 5 minutes and allows 5 attempts. A number can request
  10 codes an hour, with a 30-second wait between requests.
- **Integration secrets** (SMS, Razorpay, WhatsApp keys) are encrypted with
  `APP_ENCRYPTION_KEY` and never returned to the app.
- **Secrets in git.** The whole history was searched. No real keys, tokens or
  `.env` files were found; only obviously fake test values. The owner's mobile
  number is not in the repository either (it comes from `ADMIN_MOBILE`).

## Needs your decision

1. **SMS before launch (still the launch blocker).** Until MSG91 is active,
   sign-in codes go only to the server log. Leave `SMS_PROVIDER` unset or set it to
   `msg91` on Emergent. **Never set `SMS_PROVIDER=console` on a public server.**
   That setting puts every code on screen.
2. **Limit on code requests per network address.** The current limits are per
   mobile number. Someone could still request codes for many different numbers,
   which costs SMS credits. MSG91 has its own limits. An extra per-address limit
   can be added once we know how Emergent passes the client's address. Recommended.
3. **`CORS_ORIGINS`.** The mobile app doesn't need CORS. Set it on Emergent only if
   a web version will be used, and set it to that web address.
4. **`JWT_SECRET` length.** Use a random value of at least 32 characters on
   Emergent, for example from `python -c "import secrets;print(secrets.token_urlsafe(48))"`.
5. **Frontend dependency warnings.** `yarn audit` reports 89 issues (1 critical,
   48 high), all in build tools pulled in by Expo and React Native: tar, postcss,
   undici, shell-quote, js-yaml, image-size. They run on the build machine and are
   not shipped in the app. They are fixed by the next Expo SDK upgrade, which is a
   separate piece of work to schedule after launch.
6. **The Emergent-hosted packages** (`emergentintegrations`, `litellm`) can't be
   downloaded from outside Emergent, so they weren't audited. The app code imports
   neither. If installing on Emergent reports a version conflict with the upgraded
   libraries, tell me which package and I'll adjust that pin.

## After hosting (repeat on the live server)

- Confirm `/api/health` shows the expected SMS provider. Confirm a login request
  for any number returns no `dev_code`.
- Confirm HTTPS is enforced and the API isn't reachable on plain HTTP.
- Post an unsigned request to the WhatsApp webhook and confirm it is refused.
- Check that `ADMIN_MOBILE`, `APP_ENCRYPTION_KEY` and `JWT_SECRET` are set, and that
  `SEED_DEMO_DATA` is **not** set.

## Added later: the business directory data (12 December)

The legal check recorded above covers **prices only**. Three directory exports of
businesses (about 13,900 rows: names, phone numbers, addresses, email addresses) were
read by Admin → Businesses → Import to prove the importer handles them. That was done
only against a throwaway in-memory test database, which is discarded when the dev
server restarts; the rows have never been written to a real database. That is other
people's personal data compiled by another service, and two things sit outside
whether the import works:

1. **Licence.** Whether the terms on that export allow republishing those listings
   inside this app, to paying traders. Unchecked.
2. **Removal.** Under the DPDP Act a listed business can ask to be taken down. Each
   listing is unclaimed and unpublished until an admin publishes it, so nothing is
   public yet — but a visible route to "remove my listing" is needed before the
   directory is published.

Neither blocks working with the data privately. Both are open before traders see it.

The files themselves are kept out of the repository, which still holds no personal
data.
