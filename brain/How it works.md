# How it works

Think of Santa as a careful repair person with a rented workshop.

1. **Check the wish** (`wish.ts`). Only a plain GitHub link gets in.
2. **Open the workshop** (`workshop.ts`). Rent an empty computer, copy the repo there, note the exact version.
3. **Install** (`install.ts`). Set the project up, then unplug the internet.
4. **Baseline** (`pytest.ts`). Run the project's own tests and remember which pass.
5. **Find the spot** (`spot.ts`). Pick the files whose words match the wish.
6. **Write the red test** (`redtest.ts`). The model writes one new test that should fail because of the bug.
7. **Prove red**. Run it twice. It must fail both times, for an honest reason.
8. **Write the fix** (`fix.ts`). The model suggests small text swaps. Our code checks and applies them.
9. **Prove green**. Run the same test twice, then the project's old tests again.
10. **Decide** (`gate.ts`). Seven yes/no rules. All yes means a gift. Anything else means coal.
11. **Close the workshop**. Always, even after a crash.

`run.ts` connects the steps. `model.ts` is the only file that talks to OpenAI, and it writes down the cost of every call.

There are two second chances: one for a test that proves nothing, one for a fix that doesn't work.

See [[Decisions]] and [[Explain it]].
