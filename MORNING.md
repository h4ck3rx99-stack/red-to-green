# Good morning

## Newest: the side-effect check, and eight unseen bugs

- **New rule.** After a fix works, Santa runs small checks on the old code and the new code. If something you didn't ask for changed, he tries once more, then gives coal. It catches the flashtext Greek bug.
- **Eight unseen bugs, loop frozen, one try each: 4 gifts, 4 coal.** Three gifts are clean and one is clumsy. One coal was right, because the bug is already fixed. The other three were stopped by the $4 spending cap.
- **Part of that is my fault.** One experiment made six calls time out. Each counts at its highest possible price, $1.09 together. Without that, those three bugs might have finished.
- **Spent on this part:** $3.84 of $4. All together: $6.92.
- **Check `TOTAL_BUDGET_USD` in Vercel.** It counts that $6.92, so the live site needs a higher number than that.

Everything below was written before this.

It's live, and a wish works there: **https://red-to-green-liard.vercel.app**. I tried ten real bugs, polished the gift page and finished the README.

## What you must do

1. **Read `data/real-bugs/JUDGEMENTS.md`.** I judged the fixes, and I'm not a maintainer of those projects. Judges may ask about them.
2. **Check `TOTAL_BUDGET_USD` in Vercel.** It counts everything ever spent, which is now $3.08. Your laptop has 20. The live site accepted a wish at $3.04, so its limit is above that, but I didn't look at the value.
3. **Set a spending cap** in the OpenAI dashboard as a second safety net.
4. **Refresh the sandbox login** if you want to run wishes from your laptop. It expires at about 14:13 today (31 December). Run `vercel env pull .env.development.local`. The live site renews its own.
5. **Practise the ten questions** in `brain/Explain it.md`.
6. **Check the real deadline** on the event page. The spec only estimated it.

## Ten real bugs

I committed the list before running anything, and kept every round.

| Round | Gifts | Coal | Never started |
|---|---|---|---|
| One | 2 | 6 | 2 |
| Two, after fixing the loop | 9 | 1 | 0 |

Then I read every test and diff and tried extra inputs. Four of the nine round-two gifts broke something nearby, so I added guard tests and ran those four again. Of the nine latest gifts:

- **6 are clean:** addict, isodate, parse, num2words, jmespath and schema.
- **2 have a gap or side effect:** inflect still says "a 800", and html2text can escape a pipe after a table with unclosed cells.
- **1 is flawed:** flashtext fixes the issue's example but no longer finds the Greek keyword "ΟΔΟΣ".

The coal, sqlparse, was right: the bug is already gone on its main branch.

**Don't quote 9 out of 10 on its own.** I improved the loop using these same bugs. On four fresh ones it got 1 good gift and 3 coal. Two of those coals were the spending cap, and one was a project whose tests wouldn't start.

I didn't contact anyone, comment, fork or open a pull request.

## What I fixed in the loop

- It reads only the model's final answer. Drafts mixed in with it had caused four coals.
- It shows the model whole functions, and follows the failing test to the code it really runs.
- It asks for guard tests, and the gate checks them. The gate got stricter, never looser.
- It installs test packages a project forgot to list.
- It uses Supabase's transaction pooler, because the other one ran out of connections.

## What works

| Check | Result |
|---|---|
| Build, typecheck and 53 tests | Pass |
| Live wish typed into the live site | Gift, 24 s, $0.046 |
| Vague wish on the live site | Coal, 9 s, as it should be |
| Bad links on the live site | Refused with a clear message |
| Gift page on the live site | Explanation first, the diff once |
| Copied commands on fresh clones | Work in Git Bash, PowerShell 7 and Windows PowerShell 5 |
| Secrets in Git history | None found |

## The real red to green

Before the fix:

```
tests/test_red_to_green.py::test_split_evenly_shares_add_up_to_total_with_remainder FAILED [100%]
E   AssertionError: assert 9999 == 10000
============================== 1 failed in 0.02s ===============================
```

The fix:

```diff
-    share = total // len(people)
-    return {person: share for person in people}
+    share, remainder = divmod(total, len(people))
+    return {
+        person: share + (1 if index < remainder else 0)
+        for index, person in enumerate(people)
+    }
```

After the fix, same test file:

```
tests/test_red_to_green.py::test_split_evenly_shares_add_up_to_total_with_remainder PASSED [100%]
============================== 1 passed in 0.01s ===============================
```

## What is broken or unproven

- **A gift can still be wrong.** flashtext shows it. The gate only knows what the tests check.
- **Not enough fresh bugs to claim a success rate.** Two of the four were cut short by the spending cap.
- **natsort wasn't retried with the model.** Its 286 tests now run, but I stopped the retry to save money for the live check.
- **Only tested in Chrome.** No real phone, Safari or screen reader.
- **Projects that need a database, the internet or Python older than 3.12** for their tests will probably end in coal.
- **Anyone with a gift's link can put it on the wall or take it off**, because there's no login.
- **The wall's counts** include my test runs. They're real, but you may want to clear them before launch.

## Money

- **Spent on OpenAI for this goal: $2.90** of the $3. The total since the project began is $3.08, over 71 calls to `gpt-5.5`.
- **Per run:** about 4 cents for a demo gift. In round two on real projects, 5 to 13 cents for a gift.

Every call is a row in the `model_calls` table, with its tokens and cost.

## How the loop works, in simple words

1. Santa checks your link and rents an empty computer.
2. He copies the repo there, installs it, then unplugs the internet.
3. He runs the project's own tests and remembers which pass.
4. The AI reads the closest code and writes a test for your bug, plus guards for nearby things that work.
5. The test runs twice. It has to **fail** both times, because of the bug and not a typo. The guards must pass.
6. Santa follows the failing test to see which code it runs, and shows that code to the AI.
7. The AI suggests a small fix. Our code checks it and applies it.
8. The same test runs twice more. Now it has to **pass**, and so do all the old tests.
9. Santa runs small checks of nearby things on the old and new code. The answers must match.
10. Eight yes/no rules in `lib/santa/gate.ts` decide. All yes is a gift. Anything else is coal.
11. The computer is always switched off.

The AI never decides whether it succeeded. That's the whole idea.
