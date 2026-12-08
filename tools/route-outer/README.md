# Outer Pelagic content generator

`content/route-outer.js` and `content/route-outer.zh.js` are built from the V3.3 bilingual string catalogue
(`Northlight_D23Bridge_D24_D25_Bilingual_Strings_V3_3.json`, not kept in this repository) and the two templates here.

```sh
python tools/route-outer/gen_outer.py <catalogue.json> . tools/route-outer/route-outer.en.tpl tools/route-outer/route-outer.zh.tpl
```

- Scenes and their flow are written by hand in the templates. Dialogues, `prompts` and `notes` are generated: which
  string id, under which `state:` condition, is listed in `gen_outer.py` (`DLG`, `PROMPTS`, `NOTES`). A dialogue entry is
  a line (`L`), a line said by whoever holds the radio (`LR`: one string, once per operator) or a choice (`CH` / `OPT`,
  which may nest); an option's `do` is the action that commits the player's answer.
- The generator applies the approved corrections (2026-11-24): the game's names, "grey", typographic quotation marks,
  stage directions and developer codes left out. Chinese lines by the Captain and by Northlight Ops carry `as`.
- After generating, run `python tests/run.py day24_loop day24_dynamic route_boundaries`.

## Wording that is NOT in the catalogue (provisional, for the final text review)

| id | where | why |
| --- | --- | --- |
| `outer_d24_res_swell_done` | result card of the swell watch | the catalogue has spoken lines only |
| Day 25 end card (`outer_d25_log` in the templates) | end of this build | a build boundary, not story |
| `outer_d24_arr_sam_passage`, `outer_d24_arr_sam_passage_note` | the Reserve arrangement on the Day 24 board | the arrangement was approved 2026-11-30; its wording was not given |
| headings of the two records in `NOTES`, their section labels in Chinese, `outer_d24_rec_sam_note`, `outer_d25_rec_delayed` | record cards and their links | the catalogue gives the card bodies (NL_D24_05_006–008, NL_D25_06_011) and English section names only |
| `outer_d24_jonas_watch_note` (`EV_D24_JONAS_D24`): title, heading and body | Jonas's watch report (final review R3) | the script asks for the record ("surface watch observation only"); its body is the observation in NL_D24_02_001 without the greeting and the engine remark |
| `outer_d24_results_when`, `outer_d25_results_when`, the results title | the results page | the times are live (`{{dayResultsFrom}}`, `{{dayResultsTo}}`): the first and last result actually shown |
| `EV_D23_H2_CRATE_REFERENCE` card text and title (`content/day23.js`, `.zh.js`; not generated here) | Sam's Day 23 chalk reference | the catalogue has his spoken line only |

Changed against the catalogue by the design amendment of 2026-12-01 (reassignment without a shared quota; `OVR` and
`DLG` in `gen_outer.py`): NL_D24_02_010, NL_D24_06_030 and NL_D24_06_031 (the used-up allowance) are not generated; the
English of NL_D24_06_021 reads "there’s no changing it back today" instead of "we won’t have another switch left
today" (its Chinese is the catalogue's, unchanged). The English sentence is provisional wording.

Taken from inside a catalogue string rather than written: `outer_d24_res_sc_stage1` (the red-ink line in NL_D24_07_001),
`outer_d25_res_h2_done` (NL_D24_UI_CORE_001 without its Day 25 clause).

Approved outside the catalogue (Xi Hu, 2026-11-30), for "passage reviewed, no reliable arrival window": `src:
'XH_1130_ETA_CONSULT'` (Claire, before the call), `src: 'XH_1130_ETA_REQUEST'` (the provisional request, by whoever
holds the radio), and the Passage Log status `outer_d24_res_eta_logged`. Not provisional.

The Journal's texts for Days 24–25 are the prompts `outer_jr_*` (same sources as the cards; the 11:30 call and the
commitments use the Captain's log lines NL_D25_08_003–009) and the `evidence` / `title` of each note. The Journal's
own labels ("Today's work confirmed", "Done by", the noon decision lines, provenance phrases) are shared UI text in
`src/gameplay/dayflow.js` (`TXT`, both languages) and are provisional wording too.

Photography (shared, Schema 5): this route declares its three approved spots under `photos` in the English template
(`outer_photo_d24_fulmars`, `outer_photo_d24_sunset`, `outer_photo_d25_mist`). The buttons and Sam's film lines are the
catalogue's (`{{sharedFilmRemaining}}` stays a token; the engine fills in the live count). PROVISIONAL: the three print
captions (`outer_photo_outer_photo_*`), the "Photo wall" hotspot label, and the look of a print (a framed caption: no
photo illustrations exist). `outer_wall_empty` is the second half of NL_D24_03_015.
