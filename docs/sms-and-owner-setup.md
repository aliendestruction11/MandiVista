# SMS login codes and the owner account

## The owner account

Set `ADMIN_MOBILE` (10 digits, no +91) in the backend environment on the host. That number
becomes the super admin on every start. The development placeholder `9999000001` is demoted
to an ordinary user.

While `ADMIN_MOBILE` is set, the owner's login code is **never** shown on screen, even before
SMS is connected. Anyone else's code still is, until SMS is active.

## Connecting SMS, in order

SMS credentials are typed into the admin panel, not the environment, so you need to be able
to sign in first. That is the one awkward moment, and it works like this:

1. Deploy with `ADMIN_MOBILE` set to your number.
2. Open the app and ask for a code for your number. Nothing is shown on screen.
3. Read the code from the backend log on the host: the line is
   `[SMS:console] OTP for <your number> is <code>`. Enter it.
4. Profile → Admin Panel → Integrations → SMS / OTP.
5. Pick a provider, enter its credentials, press **Test connection**, then **Activate**.
6. Sign out and back in. The code now arrives by SMS and the log line stops.

## Which provider

For Indian numbers use **MSG91**: Indian carriers require a DLT-registered sender and an
approved OTP template, and MSG91 is built around that. Twilio works but sends from an
international number, which Indian carriers filter more often.

For MSG91 you need three things, and the DLT part takes days, so start it early:

| Field | Where it comes from |
| --- | --- |
| Auth Key | MSG91 dashboard → Authkey |
| OTP Template ID | MSG91 → OTP / SMS templates, after the template is approved |
| Sender ID | The 6-character DLT header, registered on a DLT portal (Jio, Airtel, Vi, BSNL) |

DLT in short: register the business as an entity on one of the telecom DLT portals, register
a 6-character header, then register the OTP message template. MSG91's support walks
through it; the template must match what the backend sends.
