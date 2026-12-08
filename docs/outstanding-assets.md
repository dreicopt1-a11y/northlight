# Outstanding art, audio and wording (integrated candidate, 2026-11-30)

Exact integration requirements per asset: `docs/asset-handoff.md`.

Temporary stand-ins that are in the build now. Nothing here blocks play; each line names what is shown instead.

## Photographs (the Mess wall shows a framed caption until a picture exists)

| Photo opportunity (id) | Day · place | Caption (EN) | Needed |
|---|---|---|---|
| `photo_d23_morning_watch` | Day 23 · Foredeck, 08:30 (shared, before the routes part) | The Morning Watch (ZH 清晨的甲板; approved) | print illustration |
| `outer_photo_d24_fulmars` | Day 24 · Foredeck, morning (Outer Pelagic) | Fulmars off the foredeck (provisional) | print illustration |
| `outer_photo_d24_sunset` | Day 24 · dusk (Outer Pelagic) | The northern sunset (provisional) | print illustration; dusk scenery |
| `outer_photo_d25_mist` | Day 25 · Foredeck, morning (Outer Pelagic) | Morning mist and open sea (provisional) | print illustration; mist scenery |

Also outstanding for photography: the final print frame; a drawn photo wall in the Mess art (the wall is a hotspot on
the existing bulkhead, in the Day 23 Mess as well); a marker for a photo spot in the scene (it is an ordinary optional
hotspot now). A print shows its picture as soon as its opportunity declares one (`photos.<id>.art`).

## Camera

| Where | Shown now | Needed |
|---|---|---|
| Prologue close-up `camera` (`src/art/art.js` inspect) | the old yellow camera back, tape "SAM — NO MORE SEAGULLS", no number | instant camera close-up |
| Wheelhouse prop (Prologue, Day 23) | the old small yellow camera | instant camera prop |

## Scenery standing in (Outer Pelagic, Days 24–25)

| Scene | Stand-in |
|---|---|
| 10:30 intercom, 14:00 handover, radio close-up, night | Wheelhouse |
| Dusk (Day 24), morning mist (Day 25) | Foredeck (Day 23 light) |
| Engine room (the cassette hotspot is written, shown by no scene) | none |
| Card faces for the chalk reference and for Marek's delayed observation | plain paper record |
| Sam's cargo note | card face supplied 11-30 and in place; the opened note itself has no drawing |

## Audio

No recording exists for any Day 24–25 line, for Sam's Day 23 camera introduction, or for his reworded Prologue line:
all are silent subtitles. No voiced line was reworded in this milestone (the camera lines never had a `voice:` id).

## Wording that is provisional (not from the approved catalogue or an instruction)

- Day 23: the topic labels "About your camera…" / "How much film is left?" and Sam's after-capture line
  ("N of the ten sheets left, Captain. One picture, one sheet."); the second line of `NOTE_CAMERA`; the Prologue
  close-up title "Sam's instant camera" and Sam's line there (his wish: a photograph for the arrival at Northlight
  Research Station, photography spec §2.2); the hotspot label "Photograph · The Morning Watch"; the facilitator label
  "Sam on the shared camera". Chinese mirrors of each.
- The Journal's "Today's Work" page labels for Days 24–25 (`jw_*` in `src/gameplay/dayflow.js`).
- Everything listed in `tools/route-outer/README.md`.
