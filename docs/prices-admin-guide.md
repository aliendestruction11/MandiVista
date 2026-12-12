# Getting prices right: import, correct, add

Three ways a price gets into MandiVista, and what happens to it.

## 1. A WhatsApp chat export (the bulk of your history)

**Admin → Import WhatsApp Chats.** Export a group from WhatsApp ("Export chat",
without media), then upload the `.zip` or `.txt`. Every price line is read, dated
with the day it was posted, checked against nearby prices, and published.

You can re-upload the same export every day. Messages already stored are skipped,
so only the new days are added.

## 2. The live WhatsApp connection (once Meta approves the account)

**Admin → WhatsApp Connection** shows whether it is receiving. Messages arrive on
their own and go through the same reading and checking as an import.

Every delivery must be signed by Meta. WhatsApp attaches a fingerprint made with
your App Secret, which you paste into **Admin → Integrations → WhatsApp / Meta**;
the app recomputes it and refuses anything that does not match. Without that
secret the connection refuses every message, which is deliberate: otherwise anyone
who learned the address could push invented prices into the app, and a price close
to the real one would publish itself.

## 3. By hand

**Admin → Fix or Add a Price → Add a price.** Choose the commodity, name the mandi,
the date and the price. Lowest, highest and arrivals are optional. It publishes
straight away, under its own source, "MandiVista desk (entered by admin)", so it is
never confused with a chat price.

Use this for a price you got on the phone, or for a mandi no group covers.

## Correcting a price

Your figure replaces the one price it corrects. It does not replace a mandi's other
grades for that day.

Two places, same effect:

- **Admin → Fix or Add a Price.** Choose the commodity (and a mandi, to narrow it),
  find the wrong row, press **Edit**. The form shows what the message said.
- **Admin → Price Review Queue**, for a price waiting for you: open it and press
  **Correct a figure first**. Useful when the parser could not read the mandi name,
  which otherwise can only be rejected.

What a correction does:

- your figure is published immediately;
- any other reading of **the same** commodity, mandi, day and grade steps aside (it
  stays in the database, marked superseded, so the history can be checked, but no
  trader sees it). Other grades quoted by that mandi that day are a different quote
  and are left alone — correcting Eagle does not touch Badami;
- the original reading is kept on the row, so the screen can show "message said
  ₹7,510" beside your ₹7,150;
- a later import of the same chat export **will not** undo it. The import reports
  how many rows it left alone as `admin_corrected_kept`;
- the change is recorded in **Admin → Logs & Activity** with the old and new values.

If you correct only the price and the old lowest/highest no longer make sense (the
message was misread, so the range was wrong too), that bound is cleared rather than
left contradicting your figure. Enter the real range if you know it.

## Removing prices

- **One wrong price:** correct it, or open it in the review queue and reject it.
- **A batch:** **Admin → Price Review Queue → Pull published prices back** removes by
  commodity, mandi and date range. Super admin only.

## Not editable yet

- **Grade-level quotes** (the "Eagle 7,100 · Badami 6,800" rows under a mandi) come
  from Khoj-style messages and live separately. Correcting a mandi's price does not
  change them.
- **Futures (NCDEX) quotes** are imported and shown as read.

Tell me if you need either of those editable and I will add it.

## One thing to know

A correction to today's price can set off traders' price alerts the next time alerts
are checked, the same as any new price. Correcting an old date does not.
