# Selling Pro inside the Android app

Google requires an app distributed through the Play Store to charge for a
subscription through Google Play's own billing. Razorpay may not be used for it,
and offering a trader another way to pay from inside the Android app — a link, a
QR code, a WhatsApp number — is the same breach. Razorpay stays for the website.

So MandiVista has two payment paths, and each is the only one allowed where it
runs:

| Where | Pays through | Code |
| --- | --- | --- |
| Android app, from the Play Store | Google Play billing | `app/api/payments_google.py` |
| The website | Razorpay | `app/api/payments.py` |
| iPhone | nothing yet | — |

The Plans screen decides this by itself. On Android it offers a purchase **only**
when Google Play is connected in Admin → Integrations and the app was built with
the billing module. Until then the Android app shows no price and no buy button,
which is what Google expects of an app that does not sell anything. Nothing needs
changing to launch that way.

## What the money costs

Google keeps a service fee on each subscription — 15% for auto-renewing
subscriptions on [Google's fee page](https://support.google.com/googleplay/android-developer/answer/112622)
at the time of writing. On ₹59 that is about ₹8.85, leaving about ₹50.15. Google
collects the money, handles renewals and refunds, and pays out monthly.

Confirm the current rate in Play Console before relying on the figure: Google has
changed it before, and an India-specific rate may apply.

## Setting it up, once

1. **Create the two subscriptions.** Play Console → Monetise → Subscriptions. Make
   one monthly at ₹59 and one yearly at ₹599, each with a base plan. Note the
   product IDs exactly, e.g. `pro_monthly` and `pro_yearly`.

   Play Console will not let subscriptions be created until a build that contains
   the billing module has been uploaded, so upload a build first. (Confirm this in
   the Console; it is the behaviour we expect, not a documented promise.)

2. **Make a service account.** Google Cloud → IAM & Admin → Service Accounts →
   create one → Keys → Add key → JSON. Keep the downloaded file private: it can
   read this app's purchases.

3. **Let it see the app.** Play Console → Users and permissions → invite the
   service account's email address, and give it access to this app with the
   permission to view financial data and manage orders.

4. **Enter it in MandiVista.** Admin → Integrations → Google Play: the package
   name (`com.mandivista.app`), the whole JSON key file, and the two product IDs.
   Press Test, which asks Google to list this app's subscriptions and changes
   nothing. Activate it only once the test passes.

5. **Try a real purchase.** Play Console → Setup → License testing: add the Google
   accounts that may buy without being charged. Install the app from the closed
   test track on one of those accounts and buy Pro. The account should become Pro
   within a second or two.

## How a purchase is honoured

1. The app asks Google for the payment sheet, carrying an obfuscated account id —
   a one-way hash of the MandiVista account, holding nothing personal.
2. Google takes the payment and hands the app a purchase token.
3. The app sends that token to `POST /api/payments/google/verify`.
4. The server asks Google what the token really is. Pro is granted only if Google
   reports the subscription as active or in its grace period, if the product is one
   of ours, and if the account id Google carries matches this account.
5. The expiry written on the account is **Google's own `expiryTime`**, never a
   cycle length worked out here.
6. The server acknowledges the purchase with Google. This must happen within three
   days or Google refunds it automatically, so the server does it rather than
   leaving it to an app that may never be opened again.

A purchase token is bound to the first account that redeems it, so one
subscription can never unlock two accounts.

## Renewals

Google renews a subscription without telling us. MandiVista has no Pub/Sub feed
yet, so instead: whenever a trader whose plan came from Play opens the Plans
screen and the stored expiry has run out, the server asks Google again before
showing them as Free. If Google cannot be reached, the trader keeps what they
have.

This is enough at launch but it is not ideal: a renewal is only noticed when the
trader next opens that screen. Real-time developer notifications through Google
Cloud Pub/Sub are the proper fix, and are worth adding once there are paying
traders.

## Restoring a plan

A trader who reinstalls, or changes phone, taps **Restore a purchase** on the
Plans screen. The app asks Google what subscriptions that Google account holds
and has the server verify each one. Google expects a subscription app to offer
this.

## If the first build fails

The billing module is `expo-iap`, which pulls in Google's Play Billing Library
9.1.0 — comfortably above the version 8 Google now requires for a new upload.
What could not be proved without actually running a Gradle build:

- `openiap-google` 4.4.2, which `expo-iap` wraps, is compiled with Kotlin 2.2,
  while Expo SDK 54 builds with Kotlin 2.1.20. Kotlin's usual rule is that a
  compiler reads metadata up to one minor version ahead of itself, so 2.1.20
  should read it, and the library's own documentation claims SDK 54 support. It
  was not possible to confirm this here.

If a build fails with "was compiled with an incompatible version of Kotlin … the
binary version of its metadata is 2.2.0", that is this and nothing else. The fix
is to build with Kotlin 2.2, by adding `expo-build-properties` to the app config
with `android.kotlinVersion` set to a 2.2 release. The alternative is to pin an
older `expo-iap` whose Play Billing version is still 8 or above.

Everything else was checked here: the module is picked up by Expo's autolinking,
the store is pinned to Play, `com.android.vending.BILLING` comes from the
library's own manifest, and the library declares no minimum compile SDK or
Gradle plugin version.

## If the app is rejected over payments

Check that the Android app is not showing any other way to pay. It must not name
Razorpay, show a price for the website, link out to it, or mention a UPI number.
The Plans screen keeps to this on its own; the risk is wording added elsewhere,
such as a notification, a help page or the store listing itself.

## India's user choice billing

India allows an alternative payment system alongside Google's, under Google's
user choice billing programme, which reduces Google's fee by 4%. It requires
enrolling the app and reporting every India transaction to Google within 24
hours through Google's alternative-billing APIs. MandiVista does **not** implement
that reporting, so the programme must not be used as things stand: using Razorpay
in the Android app without it would breach the policy.
