# Log

**31 December 2026**

- **M0** Next.js skeleton, repo, `.env.example`. Not deployed, on purpose.
- **M1** The loop runs from the terminal. First real red to green: demo-bill-splitter, 34 seconds, $0.041.
- **M2** The gate and its tests. Every rule has tests that break it on purpose.
- **M3** API, database, live steps, limits and spend tracking. Checked with a bad link, a repo with no Python, a repo that's too big, and a real run (gift in 29 seconds).
- **M4** Landing page, unwrap, gift page, coal page and live steps. Checked in Chrome at phone and laptop widths with real runs, including one wish typed into the form (gift in 35 seconds).
- **Live site** https://red-to-green-liard.vercel.app. Bad links are refused, a vague wish gets coal in 9 seconds, and a demo wish ended in a gift in 24 seconds.
- **Real bugs** Round one on ten open issues: 2 gifts, 6 coal, 2 never started. Round two, after fixing the loop: 9 gifts, 1 coal. Four of those gifts broke something nearby, so guard tests were added and those four were run again. Final verdict: 6 clean, 2 with a gap or side effect, 1 flawed. Four fresh bugs: 1 gift, 3 coal. Details are in `data/real-bugs/JUDGEMENTS.md`.
- **Gift page** Explanation before the code, the diff once, and a PowerShell command. Both commands were run on fresh clones.
- **Side-effect check** An eighth rule: nearby behaviour must give the same answers before and after the fix. It catches the flashtext Greek bug.
- **Eight unseen bugs** Loop frozen, each tried once: 4 gifts, 4 coal. Three fixes are clean and one is clumsy. Three of the coals were stopped by the spending cap.

Back to [[Home]].
