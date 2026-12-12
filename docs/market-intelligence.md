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
and left 28 of 53 commodities reading "bullish" at once.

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
- A figure posted with no measure at all is kept but never compared, and the factor
  says "posted without saying whether they were sacks, quintals or tonnes".
- Arrivals are posted far less often than prices. Where there are fewer than 2
  readings in the last week or 5 in the month before it, the factor reads
  **unavailable** rather than voting on two readings months apart.

On the WhatsApp data as imported, roughly 7 of 53 commodities have arrivals often
enough for this factor to vote. For the rest the outlook rests on price momentum
alone, and the card says so.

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
