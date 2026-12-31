# Decisions

| Choice | Reason | Turned down |
|---|---|---|
| Vercel Sandbox | Owner's call. Same login as the app | E2B, as first planned |
| Code decides, not the model | A model can be wrong and sound sure | Asking the model "did it work?" |
| A small pytest plugin reports results | We need to know why a test failed, not guess from text | Reading the terminal output |
| Network off after install | Strangers' tests have no reason to call anyone | Leaving it on |
| Crash inside the project counts as red, crash inside the test doesn't | A test that calls things wrongly proves nothing | Accepting any failure |
| Browser asks for news every 1.5 s | Simple, and survives bad phone signal | WebSockets |
| Reserve the worst-case cost before each call | Two runs at once can't slip past the budget | Adding up afterwards |
| Limits checked under one database lock | Two clicks at once can't both take the last place | Counting in server memory |
| Direct Postgres (`pg`) for everything | One way to reach the data, and it supports locks | Supabase's HTTP client. Its URL and key are not used |
| Recorded gifts also live in `data/recorded.json` | "Open a gift" works even if the database is down | Reading them only from the database |
| Always ignore the project's own pytest flags | They often need extra plugins | Failing on them |
| Python 3.12 for every repo | Most packages have ready-made builds for it | Newest Python |
| Follow the failing test to the code it runs | Long files were cut off, so the model edited code it had never seen | Sending bigger chunks |
| Guard tests, checked by the gate | Four of nine real gifts broke something the projects' tests don't cover | Trusting the old tests alone |
| Keep every round of real bugs, even bad ones | The numbers mean nothing if we hide the misses | Showing only the best round |
| Supabase's transaction pooler | The session pooler ran out of connections at 15 | A paid plan |
| Compare old and new answers | The old code already knows the right nearby answers, so nobody has to guess them | Asking the model "is this fix safe?" |
| Write those checks after seeing the fix | They can aim at what the fix changed. An earlier guard test can't | Only the `test_still_` guards |
| A more specific error of the same kind is not a side effect | Code that caught the old error still catches the new one | Flagging every changed error |

Back to [[Home]].
