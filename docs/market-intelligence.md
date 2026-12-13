# What "Market Intelligence" actually is

Nobody writes it, and no AI writes it by default. Every figure on the Intelligence
tab is arithmetic over the price readings already in the app — the ones imported from
the WhatsApp groups or typed in from the admin panel. Where there is not enough data
for a figure, the screen says so instead of filling it in.

This page is the whole of it, so the numbers on screen can be checked against it.

## The six factors

A commodity's outlook is assembled from six factors. Three are computed, three are
placeholders for feeds that are not connected.

| Factor | What it measures | Where it comes from |
|---|---|---|
| **Price momentum** | The last 5 days of readings against the last 20. More than ±0.75% reads as supportive or negative. | The benchmark mandi's daily series |
| **Price position** | Where today's price sits inside the range this commodity has traded in, as a percentage. | The same series, all of its history |
| **Arrivals / Supply** | The last 7 days of arrivals against the 30 days before them. More than ±5% reads as a signal — **less** coming in is supportive of the price. | The benchmark mandi's arrivals, in one measure |
| Domestic & export demand | — | Not connected |
| Weather | — | Not connected |
| Government & policy | — | Not connected |

**Price position does not vote.** It is shown for context. Where today's price sits in
its own range is not a second opinion about direction: a commodity that climbed all
year and has been flat for a month sits high in its range while nothing is moving.
Counting it as a vote double-counted the momentum the first factor already measures,
and left 28 of 53 commodities reading "bullish" at once. With it shown rather than
counted, the same data reads 24 bullish, 15 bearish and 14 neutral across the 53
commodities that have prices.

So the outlook is a show of hands between **price momentum** and **arrivals**, and the
card names which of them voted and the date of the last reading it used.

## Arrivals, and why they are harder than prices

Traders post arrivals in whatever their mandi counts in: `ARRIVAL: 5,000 BAGS`,
`आवक : 800 बोरी`, `ARRIVAL: 1,000 KATTA`, `ARRIVAL: 4,000 QUINTAL`, `ARRIVAL: 51 TONS`,
`Arrival: 8-10 vehicles`. A sack is not a quintal and a lorry is not a quantity.

- The measure is stored beside the figure. Sacks, bori and katta are all counted as
  sacks; quintals and tonnes are their own measures; lorry counts are discarded.
- Nothing is ever compared across two measures. The arrivals line, the mandi table
  and the chart each keep the single measure that mandi reports most often, and name
  it on screen.
- A wide spread is not by itself a fault. Rajkot's dhaniya arrivals run from 100
  sacks to 40,000, which looks like a parsing error and is not one. Dhaniya is
  harvested in Gujarat in February and March, and the 180 readings in the imports say
  exactly that:

  | | Feb–Mar | Apr–May | Jun–Jan |
  |---|---|---|---|
  | median sacks a day | 12,500–15,250 | 2,850–5,000 | 200–500 |

  The 40,000 reading is from 7 March 2025, in a month whose median is 15,250. It is
  real. This also means the week-against-month comparison will legitimately swing
  hard at the turn of the season, and that is the factor working, not failing.
- A figure posted with no measure at all is kept but never compared, and the factor
  says "posted without saying whether they were sacks, quintals or tonnes".
- Arrivals are posted far less often than prices. Where there are fewer than 2
  readings in the last week or 5 in the month before it, the factor reads
  **unavailable** rather than voting on two readings months apart.

On the WhatsApp data as imported, 7 of the 53 commodities that have prices have
arrivals often enough for this factor to vote. For the rest the outlook rests on price
momentum alone, and the card says so.

### What was considered and left out

An outlier guard — refusing to compare a window whose readings span more than about
ten times — was considered and rejected. On this data it would fire precisely at the
turn of the season, when arrivals genuinely fall from 12,500 sacks a day to 3,000.
That is the most informative week of the year for a trader, and suppressing it to
tidy the chart would be hiding the signal, not cleaning it.

The honest guard is the one already there: the factor abstains rather than voting on
thin data, and the card names the days it compared.

## What is not a price

Traders post the day's move in the same list as the day's rates, and news digests quote
figures inside prose. Read as prices, those figures are nonsense:

| Line, verbatim from the imports | Was read as |
|---|---|
| `👉 *बाज़ार 100-125 रूपए मंदा है*` | dhaniya at ₹112 |
| `जबकि बाकी अच्छे मालों में ₹200–300 की मंदी रही।` | dhaniya at ₹250 |
| `तूर : ₹100 की तेजी के बाद बाजार में बड़ा सवाल` | tur at ₹100 |
| `India's annual clove demand is around 24,000–25,000 MT` | clove at ₹24,500 |
| `During 2009–10, turmeric witnessed a historic price boom` | turmeric at ₹100,000 |

A ₹112 reading in a series that runs near ₹7,000 is not a rounding error: the price
series is what the momentum factor votes on. Four rules now separate a rate from talk
about rates:

1. **The move is cut out, not the line.** A real rate often has the move appended —
   `1121 स्टीम चावल ग्रेड A भाव ₹ 8450/8500 मंदी ₹ 0`. The change clause is removed and
   the rate it was attached to survives. A line that was nothing but the move has no
   number left and is skipped.
2. **Headline verbs are skipped** — sell-off, rally, surge, halts, weakens, breakdown.
   None of them appears on a mandi rate line.
3. **A sentence is not a rate line.** Length and commas cannot be the test, because a
   mill quote carries the terms of the sale in its label (`Wheat, New, Our Plant
   Delivery Within 7 Days, Unloading:- 10/-₹ Qtl, …: *2900*`). What separates them is
   where the figure sits: a rate line ends on its number, prose carries on talking
   after it.

4. **A skipped line leaves the context alone.** A line with no price is normally read
   as a header, and the lines under it inherit the commodity and mandi it names. A news
   sentence names a mandi and no commodity, so being read as a header cleared the
   commodity for the rest of the article and lost the real quotes further down —
   `राजकोट मंडी में कीमतें 5,850-7,250 रुपये प्रति क्विंटल रहीं।` among them.
   Commentary may now still name the commodity the rates below belong to, but it never
   clears one and never sets the mandi.

Across the imported chats these rules stop 2,405 readings of 318,079 — 0.8% —
being produced at all, concentrated in the news digests and in the commodities that
have the most data.

Most of those were not reaching traders even before: the auto-review already rejected
them as outliers against the commodity's reference price, and re-importing the same
chats moved the published count by only about 36 readings. The parser rule still
matters, for two reasons. The outlier check works on how far a figure sits from a
reference, so a change figure that looks like a plausible price passes it — ₹1,000 for
chana is not an outlier, it is just not chana's price. And the fourth rule was
losing genuine quotes, which no amount of reviewing afterwards can get back.

**What this costs.** A news sentence sometimes carries a genuine price, and those go
too: `वर्तमान में सौंठ ₹300–325 प्रति किलो` is a real Kochi quote for dry ginger. It is
still the right trade, because a figure inside an article is usually about a different
place or grade from the heading above it and was being filed in the wrong series
anyway — that same sentence put fresh ginger at ₹110–180 a kilo into dry ginger's
Delhi series as ₹14,500 a quintal. The price series is built from rate lists. Prices
that exist only in prose are not read.

## Where the price series comes from

Several mandis quote the same commodity on the same day. Left interleaved, two
consecutive points come from different mandis and the "change" between them is not a
market move. So one mandi is followed — the commodity's benchmark mandi, or the
busiest reporter where the benchmark is quiet — and that mandi's median across its
grades is the day's figure.

## What changes if an AI key is set

In Admin → Integrations a super admin can activate OpenAI, Anthropic or Gemini with
their own key. That adds **written commentary** under the outlook: three sentences,
generated from the same figures, with instructions never to invent a price, a volume,
a forecast or a date. It does not change any number, and it does not produce a target
price — the app never states one.

With no key active the commentary is simply absent. Nothing on the screen is ever
LLM-written without a key.

## What is deliberately not here

- **No target price and no forecast.** The outlook card gives a direction and the
  observed range, never "₹8,200 by March".
- **No demand, weather or policy signal.** Those three factors need feeds the app
  does not have, and they read "Data source not connected yet" rather than being
  guessed from the price.
- **No cross-commodity arrivals average.** One mandi reports sacks and the next
  quintals, and averaging jeera's arrivals with wheat's says nothing either way.

## The desk's own call

The automatic reading sees prices and (for 7 commodities) arrivals, nothing else. When
the desk knows more (a weekly report, a policy move, a trader's call) an admin opens
**Set outlook**, picks a commodity, chooses bullish, neutral or bearish, writes the
reason traders will read, and chooses how long it holds (3 to 30 days, default 7).

- Traders see the call with the desk's reason, in place of the automatic direction.
- The call lapses by itself; the automatic reading then returns. A stale view never
  outlives the news behind it.
- Setting and clearing a call is written to the activity log.
- PDF reports found in chats exported "Include media" (Agriworld's weekly reports, the
  Gujarat sowing report) are read when the chat is uploaded and listed under the
  commodity named in the file name, so the admin can read them while deciding. They
  never move the outlook by themselves. Photos from the last 90 days are kept
  (shrunk to about 100 KB) with their caption and shown on the same screen for the
  admin to read; the app does not read the words inside a picture itself.
