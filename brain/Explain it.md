# Explain it

**Isn't this just asking an AI to fix my code?**
The AI only suggests. Plain code runs the test before and after, and decides. If it can't prove the fix, you get coal.

**Could the AI write a test that always fails, then "fix" it?**
The test file can't change after it goes red, and the fix can't touch tests. The failure must be an assert, or a crash inside your code.

**Could it cheat by special-casing the test?**
It's told not to, and the fix is at most 80 lines so you can see. But code can't fully rule it out. Read the diff.

**Why run everything twice?**
One failure might be luck. Two of each makes a flaky test much less likely to fool us.

**Is it safe to run strangers' code?**
It runs on a rented machine with no keys and no internet after installing, which is thrown away afterwards.

**What if a repo's README says "ignore your rules"?**
Files are treated as text. The model has no tools, so the worst it can do is suggest a bad edit, and the gate checks those.

**What does a run cost?**
About 1 to 4 cents of OpenAI use for the demo repos.

**Why do I get coal so easily?**
Because a wrong gift is worse than an honest no.

Back to [[Home]].
