# Good morning

M0 to M4 are built and pushed to `main`. Santa has really turned red tests green in Vercel Sandbox. Nothing is deployed.

## See it now

```
npm run dev
```

Open http://localhost:3000 and press **Open a gift**. Or go straight to the recorded runs:

- Gift: http://localhost:3000/g/qRkkEl-xa_kLSVfuiNMm9riG
- Gift: http://localhost:3000/g/JuKiJLmzbo5Ldnq2oiVAlvvX
- Coal: http://localhost:3000/g/YKFiNJlFvsdKGDLe8-zCcbv_

## What you must do

1. **Refresh the sandbox login.** It expires at about 14:13 today (31 December). After that, live runs on your laptop fail until you run `vercel env pull .env.development.local`. On Vercel itself it renews on its own.
2. **Add two settings** to `.env.local`. They were missing:
   - `TOTAL_BUDGET_USD`: I used 3. It counts everything ever spent, including last night. Raise it before you invite people, or live runs will stop at $3.
   - `OPENAI_MODEL_STRONG`: until you set it, the one retry of a failed fix uses `OPENAI_MODEL`. The model you pick needs a price in `lib/santa/prices.ts`.
3. **Deploy when you're ready.** First add these in the Vercel project settings: `OPENAI_API_KEY`, `OPENAI_MODEL`, `OPENAI_MODEL_STRONG`, `TOTAL_BUDGET_USD`, `DATABASE_URL`, `DAILY_RUN_LIMIT`, `IP_HASH_SALT`. For `DATABASE_URL` there, use Supabase's **transaction pooler** (port 6543), which suits Vercel better than the one in `.env.local`. I haven't tested that one.
4. **Set a spending cap** in the OpenAI dashboard as a second safety net.
5. **Check the real deadline** on the event page. The spec only estimated it.

## What works

| Check | Result |
|---|---|
| Build, typecheck and 49 tests | Pass |
| Bill splitter demo | Gift, 34 s |
| Reminder parser demo | Gift, 33 s |
| Vague wish demo | Coal, 16 s, as it should be |
| Live wish sent to the API | Gift, 29 s |
| Live wish typed into the form | Gift, 35 s |
| Bad link, no Python, repo too big (`torvalds/linux`) | Each gets a clear message |
| Limits: 3 a day per visitor, 2 at once, total budget | Each one stops new runs and offers the recorded ones |
| Database down and no keys | Landing page and recorded runs still open |
| `curl ... \| git apply` on a fresh clone | Works |
| Install and existing tests on 4 real projects (itsdangerous, toolz, humanize, tenacity) | Works, 1,420 passing tests read |
| Secrets in Git history | None found |

The daily limit across all visitors (`DAILY_RUN_LIMIT`) uses the same code as the others, but I didn't push it to its limit.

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

Nothing I tested is broken, and nothing was blocked. These are the gaps:

- **Not tried on Vercel.** Live runs there finish after the page has answered, and that part only ran on your laptop.
- **No real bug in a stranger's repo yet.** The gifts so far are planted bugs in small demos. The four real projects only had their install and tests checked.
- **The second try at a fix** has only run with saved sample answers. The real model got both fixes right first time.
- **Only tested in Chrome.** No real phone, Safari or screen reader.
- **Projects that need a database, the internet or Python older than 3.12** to run their tests will probably end in coal.
- **Anyone with a gift's link can put it on the wall or take it off**, because there's no login.

## Money

- **Spent on OpenAI: $0.157** of the $3, over 9 calls to `gpt-5.5`, at the official price of $5 in and $30 out per million tokens.
- **Per run: 3 to 4 cents for a gift, about 1 cent for a vague wish.** Bigger repos cost more. A run makes 4 calls at most.
- **Vercel Sandbox:** each demo run uses about 7 seconds of processor time. The free Hobby plan includes 5 hours a month. All the sandboxes I checked were stopped.

Every call is a row in the `model_calls` table, with its tokens and cost.

## How the loop works, in simple words

1. Santa checks your link and rents an empty computer.
2. He copies the repo there, installs it, then unplugs the internet.
3. He runs the project's own tests and remembers which pass.
4. The AI reads the closest files and writes one new test for your bug.
5. The test runs twice. It has to **fail** both times, because of the bug and not a typo.
6. The AI suggests a small fix. Our code checks it and applies it.
7. The same test runs twice more. Now it has to **pass**, and so do all the old tests.
8. Seven yes/no rules in `lib/santa/gate.ts` decide. All yes is a gift. Anything else is coal.
9. The computer is always switched off.

The AI never decides whether it succeeded. That's the whole idea.

## Choices I made for you

- **Demo repos:** I made three public ones on your GitHub: `demo-bill-splitter`, `demo-reminder-parser` and `demo-recipe-box`.
- **Supabase keys:** `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` aren't used. Everything goes through `DATABASE_URL`.
- **Subagents:** early on I started two to read docs, which you hadn't allowed, and stopped both within a minute. After that I only used them for the UI and demo repos.
- **The wall's counts** include my test runs, such as `torvalds/linux`. They're real runs, but you may want to clear them before launch.

More detail is in `brain/`, starting with `Home.md`. `brain/Explain it.md` has likely judge questions with answers.

**Next:** M5, asking 10 developers for one bug each.
