# Red to Green

**Secret Santa for code.** Drop in a repo and one bug you wish was gone. Santa has to prove the fix: a test that was red must turn green. No proof, no gift. You get coal.

**Live: https://red-to-green-liard.vercel.app**

![A gift being unwrapped: the failing test, a plain explanation and the fix, then the same test passing](docs/unwrap.gif)

## Try it in 30 seconds

1. Open the [live site](https://red-to-green-liard.vercel.app) and press **Open a gift**. You'll see a real recorded run: the failing test, the fix, then the same test passing.
2. Under **Make your own wish**, pick a demo repo and send it.
3. Watch the steps. A demo run usually takes about half a minute and ends in a gift or a lump of coal.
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

The new test file can also hold guard tests, named `test_still_...`, for nearby behaviour that already works. They must pass before the fix and after it.

## Real results

All runs are from 31 December 2026, using `gpt-5.5`.

**Ten open bug reports from public Python projects.** I picked and committed the list before running anything.

| Round | Gifts | Coal | Never started |
|---|---|---|---|
| One | 2 | 6 | 2 |
| Two, after fixing general weaknesses in the loop | 9 | 1 | 0 |

The loop was improved using these same ten bugs, so round two flatters it.

**A gift isn't always a good fix.** After round two, a closer check found that four of the nine gifts broke something the projects' own tests don't cover. The loop now also writes guard tests, and those four were run again. Of the nine latest gifts:

- **6** fix the issue cleanly.
- **2** fix it with a gap or a side effect.
- **1** is flawed: it fixes the issue's example but breaks a Greek keyword.

The one coal was right: that bug no longer happens on the project's main branch.

**Four fresh bugs**, picked after those changes: 1 gift, which fixes its issue, and 3 coal. Two of the three were stopped by my spending cap, and one because the project's tests wouldn't start.

In round two, a gift took 36 to 122 seconds and cost $0.05 to $0.13 in model use.

Every test, diff and verdict is in [`data/real-bugs/`](data/real-bugs/JUDGEMENTS.md). The verdicts come from the AI coding agent that helped build this, not from the projects' maintainers. Nobody was contacted and no pull requests were opened.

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
  M -->|a test, then small edits| A
  A -->|clone, install, run tests| S[Vercel Sandbox]
  S -->|what each test did| G{The gate}
  G -->|all 7 rules pass| Gift
  G -->|anything else| Coal
```

Strangers' code runs only in a throwaway Vercel Sandbox that holds no keys, loses its network after installing, and is always stopped. The model has no tools. It returns JSON, and our code checks every path and edit.

## Limits

- **A passing test proves that one test.** It doesn't prove the whole bug is gone or that nothing else changed. Read the diff before you take it.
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
