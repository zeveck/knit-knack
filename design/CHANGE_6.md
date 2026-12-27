# Change 6: hats for Gus and Dove (knit-knack #9, central-park-pigeon #71)

From Central Park Pigeon's seasons: "we could have a knit version of each hat become available in Knit Knack that a user could knit
and gain automatically. This will require us to make the coordinating changes and ensure Knit Knack is in good shape."

## What it is
- Four free patterns beside the scarf in the ★ For Gus/Dove tab, all in the round: `gus-hat-daisy` (a band of stranded daisies),
  `gus-hat-straw` (a sun hat with a garter brim), `gus-hat-acorn` (a ribbed beanie, acorn on top), `gus-hat-santa` (a tall crown).
  Like the scarf they're outside the book's 47 (patterns.js EXTRAS).
- Finishing one writes its cookie, renewed at every boot; a save without that hat clears it. The pigeon game puts it on.

## The cookies
`kk_gus_hat_<daisy|straw|acorn|santa>` = `2.<W>.<H>.<yarns>.<trim>.<rows>`, on the same domain and terms as `kk_gus_scarf` (CHANGE_5.md).
The fields are described at the top of src/gus.js. Rows are run-length coded and kept under 900 characters each, since every request
to the domain carries them; a hat with more colour changes than that sends each round in its commonest yarn.

## Checks
tools/check-patterns.mjs covers the extras (chart, cookie limits, yarns, written pattern reads back).
