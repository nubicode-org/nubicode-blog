# LinkedIn plan: double the numbers that pay for Premium

Status: draft for owner review. Nothing here is live until the PR is merged.

"Improve 100%" is defined as **2x the week-0 baseline in 90 days** on the numbers below. The baseline has to come from LinkedIn analytics, which this repo cannot see.

## What Premium Company Page gives us
- Custom button on the Page: point it at the Results page or the architecture-review link, tagged with UTM.
- Visitor analytics (visitor list, custom-button clicks). Use it weekly, see "Weekly loop".
- Competitor analytics (limits vary by tier; check the plan screen in LinkedIn).

## What is already in place (do not rebuild)
- Every blog post ends with a CTA to the architecture review, tagged `utm_source=blog&utm_medium=post&utm_campaign=<slug>`.
- RSS auto-share to the Page. **Do not add UTM parameters to RSS item links**: they are the feed item IDs, and changing them risks LinkedIn re-sharing every old post. Track RSS shares in LinkedIn analytics instead.
- 22 posts with diagrams, FAQ structured data and `llms.txt`.

## What this branch adds
- `/results` page: three outcomes from published posts, linked to the method. Linked from the nav.
- LinkedIn share button on posts now carries `utm_source=linkedin&utm_medium=share`.
- `docs/linkedin-kit.md`: paste-ready posts for the proof-backed articles.

## Gaps still open (need owner input)
1. **Proof.** The marketing proof-points file is not in this repo, so no new numbers were added. Send 2 or 3 more anonymized outcomes (hours saved, cost cut, time to deploy) with permission to publish. Use the template in `docs/proof-intake.md`.
2. **Page button.** Set it in LinkedIn: label "Book an architecture review", URL `https://blog.nubicode.com/results?utm_source=linkedin&utm_medium=page_button`.
3. **People.** Name 2 to 4 engineers and the founders who will post from personal profiles.
4. **Ideal customer.** One sentence: industry, size, role, problem.

## Baseline (fill in week 0, from LinkedIn analytics)
| Metric | Week 0 | Day 90 target |
|---|---|---|
| Followers | | 2x net new |
| Page visitors per month | | 2x |
| Custom-button clicks per month | | 2x |
| Engagement rate on Page posts | | 2x |
| Sessions to blog.nubicode.com from LinkedIn | | 2x |
| Booked architecture reviews attributed to LinkedIn | | 2x |

The last row matters most.

## Cadence
- Page: **4 posts a week** (Monday to Thursday), mostly AI, security and DevSecOps, told as cost, risk, loss, gain or win. Dates, copy and arts: `docs/linkedin-calendar.md`.
- People: 2 engineers and the founders post twice a week (Tuesday and Thursday) and comment on each other's posts within the first hour.
- Replies: answer every comment within a few hours.

## Weekly loop (30 minutes, Monday)
1. Export last week's post and visitor analytics.
2. Check visitors and button clicks against the ideal customer; reach out to the matches by name.
3. Keep the two best formats, drop the weakest.
4. Schedule this week's four posts from `docs/linkedin-calendar.md`. `docs/linkedin-kit.md` has spare, more technical posts.

## 90-day phases
- **Weeks 1-2:** baseline, Page button, banner and tagline, the owner inputs above.
- **Weeks 3-6:** consistent cadence, people posting, kit posts shipped.
- **Weeks 7-12:** two anonymized case studies, one lead magnet (the ten-question cloud security checklist from the cloud-account post), a small paid test ($500 to $1,000) on the best organic post, then double down on what worked.

## Honest limits
- No tool here can promise a 2x result; the plan sets the measurement and the habits that make it likely.
- Reach advice such as "put the link in the first comment" is commonly reported but not guaranteed. Test it: run the same format with the link in the post and in the comment, and compare.
