# How it works

Think of Santa as a careful repair person with a rented workshop.

1. **Check the wish** (`wish.ts`). Only a plain GitHub link gets in.
2. **Open the workshop** (`workshop.ts`). Rent an empty computer, copy the repo there, note the exact version.
3. **Install** (`install.ts`). Set the project up, add any test package it forgot to list, then unplug the internet.
4. **Baseline** (`pytest.ts`). Run the project's own tests and remember which pass.
5. **Find the spot** (`spot.ts`). Pick the functions whose words match the wish, and show them whole.
6. **Write the red test** (`redtest.ts`). The model writes one new test that should fail because of the bug. It also writes guard tests, named `test_still_...`, for nearby things that work today.
7. **Prove red**. Run it twice. It must fail both times, for an honest reason. The guards must pass.
   Then run it once more, only to see which functions it goes through.
8. **Write the fix** (`fix.ts`). The model sees the code the failing test really ran, and suggests small text swaps. Our code checks and applies them.
9. **Prove green**. Run the same test twice, then the project's old tests again.
10. **Look for side effects** (`nearby.ts`). The model reads the fix and writes up to five small checks of things that should stay the same. It doesn't say the answers. We run them on the old code and the new code, and compare. A changed answer means one more try, then coal.
11. **Decide** (`gate.ts`). Eight yes/no rules. All yes means a gift. Anything else means coal.
12. **Close the workshop**. Always, even after a crash.

`run.ts` connects the steps. `model.ts` is the only file that talks to OpenAI, and it writes down the cost of every call.

There are three second chances: one for a test that proves nothing, one for a fix that doesn't work, and one for a fix that changed something else.

See [[Decisions]] and [[Explain it]].
