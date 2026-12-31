# Did each gift fix what the issue describes?

The gate decides gift or coal. This page is a second look: the AI coding agent that built this project read each test and diff against its issue, and ran extra inputs before and after the fix. No project maintainer has reviewed these fixes.

## The ten bugs

They were chosen and committed before any run. Every round is kept.

- **Round one** (`first/`): 2 gifts, 6 coal, 2 never started (too many database connections).
- **Round two** (`second/`), after fixing general weaknesses in the loop: 9 gifts, 1 coal.
- **Round three** (`third/`): the four round-two gifts that broke something nearby, run again after the loop began asking for guard tests.

The loop was improved using these same ten bugs, so the later rounds are not a fair measure of how it does on new ones. The fresh bugs below are.

| Issue | Latest result | Verdict | What I saw |
| --- | --- | --- | --- |
| mewwts/addict#155 | Gift | Fixes it | Dicts inside nested lists and tuples become plain dicts at any depth. |
| gweis/isodate#125 | Gift | Fixes it | Month 00 is refused. Years, centuries, weeks and day numbers still parse. |
| r1chardj0n3s/parse#318 | Gift | Fixes it | `1e5` now matches `{:e}`. Plain `5` and `1.5` still don't. |
| savoirfairelinux/num2words#719 | Gift | Fixes it | Catalan 30, 40 and 90 no longer crash. 21, 31, 42 and 99 give sensible words. |
| jmespath/jmespath.py#318 | Gift | Fixes it | Each search gets its own copy of a literal. The import sits inside the function, which a maintainer might move. |
| keleshev/schema#312 | Gift (round three) | Fixes it | The issue's schema validates. Round two's fix broke keys like `(str, int)`; this one doesn't. |
| Alir3z4/html2text#468 | Gift (round three) | Fixes it, with a side effect | Pipes in cells are escaped. If the HTML never closes its last cell, a pipe in the text after the table is escaped too. |
| jaraco/inflect#332 | Gift (round three) | Fixes the examples, not every number | "an 8GB drive", "an 11th hour" and "an 18 holes" work. "800" and "8000" still get "a". Round two's fix wrongly gave "an 180 degree turn"; this one doesn't. |
| vi3k6i5/flashtext#119 | Gift (round three) | **Flawed** | The issue's example is fixed, but the Greek keyword "ΟΔΟΣ" is no longer found. If the match ends the text, its end position is one too high. |
| andialbrecht/sqlparse#885 | Coal | Coal is right | The bug no longer happens on the main branch, so there was nothing to prove. |

So: 9 gifts, of which 6 fix the issue cleanly, 2 fix it with a gap or side effect, and 1 is flawed.

## Four fresh bugs

These were also committed before running, after the loop changes above.

| Issue | Result | What happened |
| --- | --- | --- |
| pytoolz/toolz#626 | Gift | Fixes it. `tail(0, ...)` is empty for lists, tuples, strings, ranges and iterators, and `tail(2, ...)` is unchanged. |
| SethMMorton/natsort#225 | Coal | Its tests need a package it doesn't list, so nothing could run. The loop now installs such packages, and the project's 286 tests run. It was not tried again with the model, to stay inside the budget. |
| astanin/python-tabulate#599 | Coal | The spending cap stopped it before its second fix. The test it wrote expected the wrong column widths, so the first fix failed it. |
| mahmoud/boltons#800 | Coal | The bug was proved, then the spending cap stopped it before a fix. |

`astanin/python-tabulate` and `mahmoud/boltons` were each started once before that and stopped by the spending cap before any model call. Those two empty results were replaced by the ones above.

## Eight unseen bugs, with the loop frozen

This is the fairest measure here. The loop, now with the side-effect check, was frozen at commit `ba84efa`. Eight bugs from repos never used before were chosen and committed, then each was tried once. I picked reports that gave an exact input and one clear expected result. Nothing was changed or run again afterwards.

**Score: 4 gifts, 4 coal.**

| Issue | Result | Verdict | What I saw |
| --- | --- | --- | --- |
| pyeve/cerberus#681 | Gift | Fixes it | None, text, numbers and lists in the path now count as a missing field. Real mappings behave as before. |
| theskumar/python-dotenv#715 | Gift | Fixes it | Empty and unset names use the default. `0`, a space and plain `${b}` are unchanged. |
| dgilland/pydash#627 | Gift | Fixes it | `"age"`, `"-age"` and `"x.y"` sort properly. The issue also suggests accepting `"desc"` on its own, which wasn't in the wish and still raises an error. |
| python-validators/validators#601 | Gift | Fixes it, clumsily | All four functions return a ValidationError. But the fix lists those four names inside a shared wrapper, which a maintainer would probably reject. Its first fix was sent back by the side-effect check. |
| arthurdejong/python-stdnum#516 | Coal | Coal is right | The issue's numbers already validate on the main branch. |
| python-poetry/tomlkit#571 | Coal | Unfinished | The issue's document already loads on the main branch, so the first test passed. The spending cap stopped the second try. |
| prettytable/prettytable#621 | Coal | Unfinished | Its second fix changed something nearby and was sent back. The spending cap stopped the last try. |
| trentm/python-markdown2#688 | Coal | Unfinished | The bug was proved and the first fix was refused. The spending cap stopped the second. |

The cap was reached partly because of a mistake while building the check: six calls timed out, and each is counted at the most it could have cost, $1.09 in all.

## Does the side-effect check work?

`data/side-effect-trials/` holds every trial on fixes already judged above.

- **Flashtext, with the checks written by hand:** the flawed fix was sent back, a correct fix passed, and the flawed fix twice in a row ended in coal.
- **Flashtext, with the model writing the checks:** two earlier versions of the instructions missed the Greek bug. The final version found it, in one try out of one.
- **False alarms:** the first version flagged good fixes for changes the wish had asked for. The second flagged 2 of 8 good fixes, both for real but tiny changes. The final version was tried on one good fix and passed it.
