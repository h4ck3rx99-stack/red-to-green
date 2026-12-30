# Red to Green

**Secret Santa for code.** Drop in a repo and one bug you wish was gone. Santa has to prove the fix: a test that was red must turn green. No proof, no gift. You get coal.

Live link: not deployed yet.

## Try it in 30 seconds

1. Open the site and press **Open a gift**. You'll see a real recorded run: the failing test, the fix, then the same test passing.
2. Under **Make your own wish**, pick a demo repo and send it.
3. Watch the steps. A run usually takes about half a minute and ends in a gift or a lump of coal.
4. Got a gift? Copy the `git apply` command or download the patch. Santa never touches your repo.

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

## Real results

The first runs, on 31 December 2026, using `gpt-5.5`:

| Repo | Wish | Result | Time | Model cost |
|---|---|---|---|---|
| [demo-bill-splitter](https://github.com/h4ck3rx99-stack/demo-bill-splitter) | Shares should add up to the total | Gift | 34 s | $0.041 |
| [demo-reminder-parser](https://github.com/h4ck3rx99-stack/demo-reminder-parser) | "Tomorrow" on the last day of the month | Gift | 33 s | $0.035 |
| [demo-recipe-box](https://github.com/h4ck3rx99-stack/demo-recipe-box) | "It feels slow sometimes." | Coal | 16 s | $0.013 |

The first two repos have planted bugs, and their READMEs say so. These are small demos, not evidence of how it does on big projects.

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

## Limits

- Public GitHub repos, Python only, tests run with pytest on Python 3.12, repos up to 50 MB.
- One wish per run, 240 seconds at most, 3 runs a day per visitor, 2 at a time, and a hard cap on total model spend.
- A passing test proves that one test. It doesn't prove the whole bug is gone, so read the diff.
- The network is off while tests run. Projects whose tests need the internet or a database will struggle.
- Wishes about speed, looks or "it feels odd" usually end in coal, because there's nothing exact to test.

## Safety

Strangers' code runs only in a throwaway Vercel Sandbox that holds no keys, loses its network after installing, and is always stopped. The model has no tools. It returns JSON, and our code checks every path and edit.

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
