# Razorpay runbook

Everything in MandiVista's payment path is built and tested except the half that
needs Razorpay itself: the account, the keys and one real test payment. This is the
order to do that in, what to check at each step, and how to go live afterwards.

Keys are **not** read from the environment. They are typed into the admin panel and
stored encrypted, so rotating them needs no deploy.

## What is already verified

`backend/tests/test_payments_flow.py` runs the whole entitlement path in process
against an in-memory database, with no network:

- a plan is granted only against a callback signature we verify ourselves;
- a callback that names a different subscription is refused;
- the webhook is verified against the raw body, and a signature made with the API
  key secret instead of the webhook secret is refused;
- the same event id twice grants once (one notification, not two);
- `subscription.cancelled` takes the entitlement off the checkout;
- an event for a subscription we never created is acknowledged and grants nothing;
- a coupon is spent when the payment lands, not when the checkout opens.

What cannot be checked here: creating a plan and a subscription at Razorpay, the
hosted checkout page, and the real webhook delivery. Those need the steps below.

## Where each piece goes

Nothing about Razorpay is set up in Emergent, and nothing goes in the code.

| Piece | Where | Why |
| --- | --- | --- |
| Razorpay account, KYC, API keys, webhook | razorpay.com dashboard | Only the account holder can create these. |
| Key ID, Key Secret, Webhook Secret, test/live mode | **MandiVista admin panel → Integrations → Razorpay** | They are read from the database at request time, encrypted at rest. Rotating a key needs no deploy and no restart. |
| `APP_ENCRYPTION_KEY` | Emergent, as a backend environment variable | The master key those secrets are encrypted with. It is the one Razorpay-related thing that lives in the hosting environment. |
| A public HTTPS host for the API | Emergent | Razorpay has to be able to reach `/api/payments/webhook`. |

So Emergent's part is two things — one environment variable and a public URL — and
everything else is typed into the app's own admin panel by you.

`APP_ENCRYPTION_KEY` must be set **before** the keys are saved, or saving them fails
with a 500 and the backend log says `APP_ENCRYPTION_KEY is not configured`. Generate one
once and keep it somewhere safe:

```
python3 -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
```

Changing it later makes every credential already stored unreadable; they would have to be
re-entered. The rest of the backend environment (`MONGO_URL`, `DB_NAME`, `JWT_SECRET`,
`JWT_ALGORITHM`, the token TTLs, the OTP settings, `SMS_PROVIDER`, `AI_PROVIDER`,
`FREE_DAILY_CONTACT_LIMIT`, `PRO_TRIAL_DAYS`) is set in the same place and is required for
the API to boot at all.

## 1. Razorpay account

1. Sign up at razorpay.com and finish KYC. Subscriptions need the **Subscriptions**
   product enabled on the account — ask support if it is not showing.
2. Stay in **Test mode** for everything in this runbook.
3. Dashboard → Account & Settings → API Keys → **Generate Test Key**. Copy the key id
   (`rzp_test_…`) and the key secret. The secret is shown once.

## 2. Put the keys in MandiVista

Admin panel → **Integrations** → Razorpay:

| Field | Value |
| --- | --- |
| Mode | `test` |
| Key ID | `rzp_test_…` |
| Key Secret | the secret from step 1 |
| Webhook Secret | leave empty until step 3 |

Press **Test connection**. It calls `GET /v1/payments?count=1` with the key pair:
it charges nothing and creates nothing. A credential cannot be activated until that
test has passed — that rule is deliberate. Then press **Activate**.

The secrets are encrypted with `APP_ENCRYPTION_KEY` before they are written, and no
API ever returns them: the panel shows the last four characters only.

## 3. Webhook

The backend endpoint is `POST /api/payments/webhook`. It must be reachable from the
internet, so **this step waits for hosting**, which is the one deliberately deferred
piece of work. Once the API has a public host:

1. Dashboard → Account & Settings → Webhooks → **Add New Webhook**.
2. URL: `https://<your-api-host>/api/payments/webhook`
3. Secret: make one up (a long random string). Put the same string into the admin
   panel's **Webhook Secret** field and save.
4. Subscribe to these events, and only these:
   - `subscription.authenticated`
   - `subscription.activated`
   - `subscription.charged`
   - `subscription.halted`
   - `subscription.cancelled`
   - `subscription.completed`

The first three grant or extend the plan; the last three end it. Anything else is
acknowledged and ignored. Every delivery is verified against the raw body with the
webhook secret, and each `X-Razorpay-Event-Id` is processed once.

The webhook is not optional. The app sends the buyer to Razorpay's **hosted** page
and then polls `GET /api/payments/status/{checkout_id}`, so the webhook is what
actually grants the plan. Without it a payment is taken and nothing happens in the
app. (`POST /api/payments/callback/{checkout_id}` exists for the other integration
shape — Razorpay's in-app checkout handing the signature back to us — and is kept
verified and tested in case the app moves to it.)

## 4. One test payment

Do this after step 3: the hosted-page flow needs the webhook. With test keys active, from the app: Settings → Plan → **Upgrade to Pro**.

1. `POST /api/payments/subscribe` creates the Razorpay plan (once per price) and a
   subscription, writes a `payment_checkouts` row and hands back `checkout_url`.
2. Open that URL. Pay with a Razorpay test instrument — card `4111 1111 1111 1111`,
   any future expiry, any CVV, OTP `1234` on the test bank page. Razorpay's test card
   list is in their docs and changes occasionally; use whatever that page lists.
3. Back in the app, check:
   - `GET /api/plans` shows `current_plan: "pro"` with a `billing_cycle` and an
     `expiry_date` about a month out (31 days monthly, 366 yearly);
   - `GET /api/me` shows the same under `entitlements.plan`, and the Pro features
     turned on;
   - the account has a "Pro plan active" notification;
   - in Mongo, the `payment_checkouts` row is `entitled: true` with a
     `razorpay_payment_id`;
   - Razorpay Dashboard → Subscriptions shows the subscription as active.
4. Then cancel the subscription from the Razorpay dashboard and confirm the
   `payment_checkouts` row flips to `entitled: false`. That proves the webhook
   round trip, not just the callback.

If `/subscribe` returns 502, the message in the backend log carries Razorpay's own
response — usually Subscriptions not enabled on the account, or a plan amount that
does not match an existing plan id.

## 5. Coupons and prices, before going live

Prices and offers are database rows, editable in the admin panel: Free ₹0, Pro ₹59
a month and ₹599 a year are only the defaults. A coupon's use is counted when a
payment lands, so an abandoned checkout no longer eats one of a limited run. Check
any launch coupon's `max_uses` against that before announcing it.

A percentage coupon is rounded to whole rupees on the server and never allowed to
reach ₹0, because Razorpay will not take a zero-rupee plan. The app never sends an
amount; it is worked out here every time.

## 6. Going live

1. Finish KYC and get the account activated for live payments.
2. Generate **live** keys, and a **live** webhook with its own secret (the test
   webhook does not carry over).
3. In the admin panel, switch Mode to `live`, paste the live key id, key secret and
   webhook secret, run **Test connection** again, and activate.
4. Razorpay plan ids are cached per mode, so the live mode creates its own plans on
   the first live subscription. Nothing needs clearing.
5. Make one real payment with your own card for the smallest cycle, confirm the plan
   and the notification, then refund it from the dashboard.
6. Keep the test keys somewhere safe. Switching Mode back to `test` is how a problem
   gets reproduced without touching real money.

## Notes

- A returning browser, a redirect, or the app saying "done" never grants anything.
  Only a verified callback signature or a verified webhook does.
- Deleting an account deliberately keeps its payment records: invoices have to be
  retained. That is stated in the privacy policy.
