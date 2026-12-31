# Red to Green

**Secret Santa for code.** Drop in a repo and one bug you wish was gone. Santa has to prove the fix: a test that was red must turn green. No proof, no gift. You get coal.

**Live: https://red-to-green-liard.vercel.app**

![A gift being unwrapped: the failing test, a plain explanation and the fix, then the same test passing](docs/unwrap.gif)

## Try it in 30 seconds

1. Open the [live site](https://red-to-green-liard.vercel.app) and press **Open a gift**. You'll see a real recorded run: the failing test, the fix, then the same test passing.
2. Under **Make your own wish**, pick a demo repo and send it.
3. Watch the steps. A demo run usually takes under a minute and ends in a gift or a lump of coal.
4. Got a gift? Copy the command for Bash or PowerShell, or download the patch. Santa never touches your repo.

## The gate

A model writes the test and the fix. It doesn't get to say whether they worked. Plain code in [`lib/santa/gate.ts`](lib/santa/gate.ts) decides, and every rule has to pass:

| Rule | Why |
|---|---|
| The new test failed twice before the fix | The bug is real, not a fluke |
| It failed because of the bug, not because the test was broken | Import, name, syntax and fixture errors prove nothing |
| The test file is identical before and after the fix | Nobody moved the goalposts |
| The fix touched no tests, test settings or dependencies | No cheating |
| The new test passed twice after the fix | The bug is gone |
| Every test that passed before still passes | Nothing else broke |
| The fix is small: at most 3 files and 80 lines | You can read it before you take it |
| Nearby behaviour gave the same answers before and after the fix | The old tests don't cover everything |

The new test file can also hold guard tests, named `test_still_...`, for nearby behaviour that already works. They must pass before the fix and after it.

For the last rule, the model reads the finished fix and writes up to five small checks of things the wish didn't ask to change. It never says what the answers should be. Our code runs each check on the original code and on the fixed code, and compares. If an answer changed, the fix is thrown out and Santa gets one more try. After that, it's coal.

## Real results

All runs are from 31 December 2026, using `gpt-5.5`.

**Eight bugs it had never seen: 4 gifts, 4 coal.** This is the fairest number here. I froze the loop, committed a list of eight open bug reports from repos I had never used, and tried each one once. I chose reports with an exact input and a clear expected result.

| Bug | Result | Checked by hand |
|---|---|---|
| [cerberus#681](https://github.com/pyeve/cerberus/issues/681) | Gift | Fixes it |
| [python-dotenv#715](https://github.com/theskumar/python-dotenv/issues/715) | Gift | Fixes it |
| [pydash#627](https://github.com/dgilland/pydash/issues/627) | Gift | Fixes it |
| [validators#601](https://github.com/python-validators/validators/issues/601) | Gift | Fixes it, but clumsily. A maintainer would probably want it done another way |
| [python-stdnum#516](https://github.com/arthurdejong/python-stdnum/issues/516) | Coal | Right: the bug is already gone on the main branch |
| [tomlkit#571](https://github.com/python-poetry/tomlkit/issues/571) | Coal | Stopped by my spending cap. Its first test found no bug on the main branch |
| [prettytable#621](https://github.com/prettytable/prettytable/issues/621) | Coal | Stopped by my spending cap, after the last rule sent a fix back |
| [markdown2#688](https://github.com/trentm/python-markdown2/issues/688) | Coal | Stopped by my spending cap, after one refused fix |

The four gifts took 68 to 142 seconds and cost $0.14 to $0.28 in model use. Eight bugs is a small sample, so don't read it as a success rate.

**Ten bugs used to build it.** I picked and committed the list before running anything.

| Round | Gifts | Coal | Never started |
|---|---|---|---|
| One | 2 | 6 | 2 |
| Two, after fixing general weaknesses in the loop | 9 | 1 | 0 |

The loop was improved using these same ten bugs, so round two flatters it. The last rule in the table above didn't exist yet.

**A gift isn't always a good fix.** After round two, a closer check found that four of the nine gifts broke something the projects' own tests don't cover. The loop now also writes guard tests, and those four were run again. Of the nine latest gifts:

- **6** fix the issue cleanly.
- **2** fix it with a gap or a side effect.
- **1** is flawed: it fixes the issue's example but breaks a Greek keyword. That failure is why the last rule exists. With the new rule, the same fix was caught.

The one coal was right: that bug no longer happens on the project's main branch.

**Four fresh bugs**, picked before the last rule existed: 1 gift, which fixes its issue, and 3 coal. Two of the three were stopped by my spending cap, and one because the project's tests wouldn't start.

In round two, a gift took 36 to 122 seconds and cost $0.05 to $0.13 in model use.

Every test, diff and verdict is in [`data/real-bugs/`](data/real-bugs/JUDGEMENTS.md). "Checked by hand" means the AI coding agent that helped build this read each test and diff and tried extra inputs. The verdicts are its own, not from the projects' maintainers. Nobody was contacted and no pull requests were opened.

**Three demo repos.** The first two have planted bugs, and their READMEs say so.

| Repo | Wish | Result | Time | Model cost |
|---|---|---|---|---|
| [demo-bill-splitter](https://github.com/h4ck3rx99-stack/demo-bill-splitter) | Shares should add up to the total | Gift | 34 s | $0.041 |
| [demo-reminder-parser](https://github.com/h4ck3rx99-stack/demo-reminder-parser) | "Tomorrow" on the last day of the month | Gift | 33 s | $0.035 |
| [demo-recipe-box](https://github.com/h4ck3rx99-stack/demo-recipe-box) | "It feels slow sometimes." | Coal | 16 s | $0.013 |

## How it fits together

```mermaid
flowchart LR
  B[Browser] -->|wish| A[Next.js API]
  A -->|steps and results| D[(Supabase Postgres)]
  B -->|asks every 1.5 s| A
  A -->|files and test output as text| M[OpenAI model]
  M -->|a test, small edits, nearby checks| A
  A -->|clone, install, run tests| S[Vercel Sandbox]
  S -->|what each test did| G{The gate}
  G -->|all 8 rules pass| Gift
  G -->|anything else| Coal
```

Strangers' code runs only in a throwaway Vercel Sandbox that holds no keys, loses its network after installing, and is always stopped. The model has no tools. It returns JSON, and our code checks every path and edit.

## Limits

- **A passing test proves that one test.** It doesn't prove the whole bug is gone or that nothing else changed. Read the diff before you take it.
- **The nearby checks can miss things.** They're at most five guesses per fix. They can also be too strict and throw away a good fix.
- Public GitHub repos, Python only, tests run with pytest on Python 3.12, repos up to 50 MB.
- One wish per run, 240 seconds at most, 3 runs a day per visitor, 2 at a time, and a hard cap on total model spend.
- The network is off while tests run. Projects whose tests need the internet or a database will struggle.
- Wishes about speed, looks or "it feels odd" usually end in coal, because there's nothing exact to test.

## Run it locally

You need Node 24 or newer, a Postgres database (Supabase works), an OpenAI key and a Vercel project for the sandbox login.

```bash
npm install
cp .env.example .env.local   # then fill it in
vercel link && vercel env pull .env.development.local   # sandbox login, lasts 12 hours
npm run db:setup
npm test
npm run dev
```

If your database isn't on Supabase, change the certificate in `lib/db.ts`.

Run the loop in the terminal:

```bash
npm run santa -- https://github.com/h4ck3rx99-stack/demo-bill-splitter "Shares should add up to the total."
```

Add `--sample tests/samples/demo-bill-splitter.json` to use saved model answers and spend nothing.
