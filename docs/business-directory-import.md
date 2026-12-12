# Importing a directory of businesses

Admin → Businesses → Import takes a file of businesses and adds them to the
directory. Each one lands **unclaimed and unpublished**, awaiting verification, until
either an admin publishes it or the owner logs in with the matching mobile and claims
the listing.

## What the file can be

- a CSV (there is a template to download on that screen)
- a real `.xlsx` workbook
- **Excel's own XML format saved under a `.xls` name** — which is what the Khoj
  exports are. They are not binary Excel files, and until this was handled every row
  of a 13,000-row export was refused with "could not read the file".

## Headings it understands

Our own template headings, and the ones other directories use:

| We store | Also accepted |
|---|---|
| Business Name | Company, Company Name, Firm, Name, Trader |
| Contact/Owner Name | Contact person, Contact, Owner, Proprietor |
| Mobile | Contacts (phone & name), Phone, Contact number, WhatsApp |
| State | State/UT |
| City | Town, District, Place |
| Business Type(s) | Type, Types, Category, **Warehouse type** |
| Commodities Dealt | Registered commodities, Commodity, Deals in, Products |
| GSTIN | GST, GSTIN number, GST no |
| Source/Reference | Source, Reference, Description |
| — | Country, Address, Email, Pincode (all read and stored) |

A `Warehouse type` column ("Cold storage", "Warehouse (non-cold)") makes the listing a
warehouse. `Trader, Processor, Importer, Exporter, Broker` all map straight across.

## What it does with awkward data

**Several numbers in one cell.** `+91 99815 00001; +91 94251 00002 (Ramesh)` becomes
one primary mobile, the rest kept as further contacts for the same firm, and Ramesh as
the contact name. The old code kept the last ten digits of the whole cell, which
spliced two numbers into a third belonging to nobody.

**Numbers that are not Indian mobiles.** A `+971` or `+255` number is kept as written
rather than trimmed to ten digits, which would have turned it into somebody else's
Indian mobile.

**A blank state.** A few hundred rows in thirteen thousand leave it out. The state is
taken from the same town's other rows in the same file — evidence from the file, not a
guess — and the preview says how many were filled that way. Where a town appears under
two states (Tiruppur in both Tamil Nadu and Kerala) nothing is assumed and the row is
refused so it can be fixed in the sheet. Pincodes are **not** used for this: two
digits cannot separate Uttar Pradesh from Uttarakhand.

**A business abroad.** The Country column, or the directory's own `foreign togo` tag in
the commodities column, makes the listing a foreign one: it keeps the country and has
no Indian state. The commodity list has those tags taken out, so the "commodities this
app does not know" line is signal rather than the directory's bookkeeping.

**The same firm twice.** Names and towns are matched with invisible marks, emoji and
accents removed, so `Lome ` and `Lomé` are one town and the firm is imported once. A
mobile already used by another row, or by a listing already in the directory, also
counts as the same business.

## Reading the preview

Nothing is written until you press Import. The preview shows every row with one of
three marks — ready, duplicate, or refused with its reason — and the counts at the
top. **The number it says is ready is the number that gets created**; duplicates are
caught in the preview rather than silently dropped at the end.

## What it refuses, and what to do about it

Two reasons account for nearly all of it, and both are missing data in the source:

- **"At least one valid Business Type is required"** — the Type cell is empty. Put
  `Trader` (or whatever is right) in the sheet; the app will not invent a trade.
- **"State is required — this row left it blank and no other row names this town"** —
  usually a business abroad whose export gave no Country column. Add the country or
  the state in the sheet.

On the three Khoj exports (13,934 rows in all) this accepts about 98%, and the refusals
are listed row by row so the sheet can be corrected and re-uploaded. Re-uploading is
safe: anything already in the directory is caught as a duplicate.

## One thing to settle before this goes live

The legal check that was done covers **prices only**. These are other people's names,
phone numbers and addresses compiled by another service, so two questions stand apart
from the import working:

- whether the licence on that export allows republishing it in this app, and
- that a listed business can ask to be removed (DPDP Act), which means a visible route
  to "take my listing down" once the directory is public.

Neither blocks loading the data for your own use; both matter before the directory is
published to traders.
