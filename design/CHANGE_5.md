# Change 5: A Scarf for Gus (the Central Park Pigeon crossover)

From Central Park Pigeon's issue #58 (the person's own, https://github.com/zeveck/central-park-pigeon/issues/58):

> I'm filing this here but part of working on it probably requires working on Knit Knack as well, and when that happens we should and file a tracking issue there and close it appropriately. The idea is that when playing KK if the game detects a save for Central Park pigeon in the browser then it should include a freely selectable pattern to knit a scarf for Gus. Central Park pigeon should check if there is KK save in which a scarf has been knitted for Gus and if so it should be in Gus's available scarves. The first time it sees it he should probably automatically put it on but once he has switched away it should not automatically come back.

Done from the Central Park Pigeon session (approved in chat), so both halves were tested together. Central Park
Pigeon's half: its design/changes/fix-58-knit-knack.md.

## How the games talk

They're on different sites, so neither can read the other's localStorage. Two cookies on `Domain=synapticnoise.com`
(host-only on localhost, which browsers share across ports; both games must use the same host name), `Path=/`,
`SameSite=Lax`, `Secure` on https, two years:

| Cookie | Written by | Read by | Value |
|---|---|---|---|
| `cpp_player` | Central Park Pigeon (at boot with a save, on every New Game or load) | Knit Knack: offers A Scarf for Gus | `1` |
| `kk_gus_scarf` | Knit Knack, when a Scarf for Gus is finished, and again at every boot (Safari keeps script cookies 7 days) | Central Park Pigeon | `1.<W>.<H>.<yarns>.<cells>` |

- `W`, `H`: the chart's width and height (4..40, 2..200, W×H ≤ 3000). The Gus scarf is 12 × 40.
- `yarns`: the colours actually knit, in order of first use from the cast-on row, 6-digit hex without `#`, joined by
  `-` (1 to 8; a 9th colour or more maps to the nearest of the first 8).
- `cells`: W×H letters, cast-on (bottom) row first, each row left to right as seen from the front: every stitch in the
  yarn it was really knit in (slot changes, freestyle, anything).

## In Knit Knack

- **A Scarf for Gus** (`gus-scarf`): 12 sts × 40 rows of garter stitch with 2-row stripes in two contrasts (orange,
  cream, charcoal to start; any yarns). Wearable at the neck like the other scarves.
- It's not in the book: `patterns.js` EXTRAS, `state.js` setExtras. It never counts toward "N of 47", chapter
  ribbons, "Book complete" or the 47 solutions. Finishing it is still a finished piece, like Knit again: it counts
  toward the pieces that open the next book pattern, it can be your first wearable (Pip), and it hangs in the gallery,
  sits on a doll's neck and so on.
- A save with no finished Gus scarf (new, or after Start over) clears the cookie at boot.
- Shown as an eighth tab after the seven chapters, "★ For Gus" (★ alone on phones), titled "For Gus, from Central Park
  Pigeon" with its card. (It first sat on the book's front under the big buttons; the person found that pushed the
  book down, so it became a tab.) The tab is there only when `cpp_player` is there, or the save already has one started or knit (so it never strands a piece).
- Finishing one writes the cookie; the finish screen says "Gus will be wearing it the next time you play Central Park
  Pigeon in this browser." The latest one finished is the one he gets.
- Debug: `__game.gus()` → `{ player, scarf, offered }`.

## Proof

Both games served side by side on 127.0.0.1 in one browser: a New Game in Central Park Pigeon; the Gus section in
Knit Knack's book; cast on, knit with a freestyle colour change partway, finish; the cookie; Central Park Pigeon
reloaded: Gus wearing it, in those yarns. No cookie: no section, and the cast-on screen refuses it. Phone portrait and
landscape. tools/check-patterns.mjs (47 of 47, plus its check of the Gus chart), the Gus chart's round trip, tools/solutions.mjs.
