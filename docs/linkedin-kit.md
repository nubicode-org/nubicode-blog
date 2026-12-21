# LinkedIn post kit

Draft copy for review. Every figure is taken from the linked post's Results section. Replace `{LINK}` with the tagged link shown under each post. Post as the Page, then have an engineer repost with a one-line personal take.

---

## Carousels (LinkedIn document posts)
Ready-made swipe carousels are in `docs/linkedin-carousels/<slug>/`: `carousel.pdf` (upload this as a LinkedIn document post) and one PNG per slide (1080x1350). Available for: `finops-audit-737-hosts`, `zero-downtime-datacenter-to-aws-migration`, `gitops-argocd-zero-drift`, `prevent-bad-actors-breaking-cloud-account-application`. Use the matching post's caption above. Regenerate with `node scripts/render-carousels.mjs [slug]` (needs Google Chrome). To add one, add an entry to `scripts/render-carousels.mjs`; every slide must state only what the post states.

---

## 1. FinOps audit (Page, native text post)
Link: `https://blog.nubicode.com/finops-audit-737-hosts?utm_source=linkedin&utm_medium=social&utm_campaign=finops-audit-737-hosts`

737 hosts. Three clouds. A bill that had grown faster than the team.

We did not start with a Savings Plan. We started with a script that inventoried every host in about 20 minutes, then sorted each one: keep, rightsize, decommission, or ask.

What we learned:
- Cleanup beat commitments. Deleting what nobody owned saved more than discounts on what remained.
- The "ask" bucket is where the money hides. After two weeks it was under 5%.
- The deliverable is a job you can re-run, not a PDF.

The script, the buckets and the order we priced them in are in the post. {LINK}

---

## 2. Zero-downtime migration (Page, carousel caption)
Link: `https://blog.nubicode.com/zero-downtime-datacenter-to-aws-migration?utm_source=linkedin&utm_medium=social&utm_campaign=zero-downtime-datacenter-to-aws-migration`

How do you move a ~40-instance .NET fleet out of a datacenter without anyone noticing?

1. Make the servers disposable first (golden AMIs).
2. Keep the databases in sync until lag is near zero.
3. Shift traffic with weighted DNS and short TTLs.
4. Keep the old side read-only as a rollback. Ours went unused.

Result: zero downtime. The support inbox did not notice.

We also list what we would change next time. Carousel in the images, full post here: {LINK}

---

## 3. GitOps drift (Page, link post)
Link: `https://blog.nubicode.com/gitops-argocd-zero-drift?utm_source=linkedin&utm_medium=social&utm_campaign=gitops-argocd-zero-drift`

Zero config drift incidents in nine months, across multi-cloud Kubernetes.

It was not discipline. It was a consequence of having no other path: no human `kubectl apply` in production without a time-boxed break-glass role, every chart versioned, and ArgoCD reverting anything else.

A new cluster comes up in under an hour once the infrastructure exists. {LINK}

---

## 4. Cloud account takeover (Page, text + checklist)
Link: `https://blog.nubicode.com/prevent-bad-actors-breaking-cloud-account-application?utm_source=linkedin&utm_medium=social&utm_campaign=prevent-bad-actors-breaking-cloud-account-application`

Are you applying best practices in your own company?

Ten yes-or-no questions for your cloud account:
1. MFA on root and every admin?
2. Zero long-lived access keys in CI?
3. Any role or agent still holding full admin?
4. Organization policies that protect logging and block root use?
5. Public access to storage blocked account-wide?
6. An alert within minutes if root signs in?
7. Secret scanning with push protection in every repo?
8. Every AI agent on its own limited identity?
9. Backups in another account with deletion locked?
10. A key revocation and a restore timed in the last quarter?

Fewer than eight yes answers means you are relying on nobody making a mistake. Snippets and sources (including IBM's 2026 AI-breach figure, which we read through press coverage): {LINK}

---

## 5. Bedrock cost layers (Page, native text post)
Link: `https://blog.nubicode.com/bedrock-prompt-caching-faq-chatbot-guardrails?utm_source=linkedin&utm_medium=social&utm_campaign=bedrock-prompt-caching-faq-chatbot-guardrails`

A FAQ chatbot answers the same questions all day, so most of its token bill is repetition.

Three layers take it out:
1. Prompt caching for the long, static part of the prompt.
2. A semantic cache that returns a stored answer to a repeat question without calling the model at all.
3. A tight token budget on whatever still reaches the model.

Guardrails sit in front of and behind all three, and only answers that pass get cached. Config snippets and the order we would build them in: {LINK}

---

## 6. Choosing an AI advisor (Page, text post)
Link: `https://blog.nubicode.com/how-to-choose-the-right-ai-advisor?utm_source=linkedin&utm_medium=social&utm_campaign=how-to-choose-the-right-ai-advisor`

Nine questions to ask any AI advisor before you sign, including us:

- Do they choose models by testing on your data, or by brand?
- Can they show a production architecture, not just a demo?
- Is security and cost a design input or an afterthought?
- Do you own the system when they leave?

The full list, and how we would answer it: {LINK}

---

## 7. AI speed-up on a budget (Page, link post)
Link: `https://blog.nubicode.com/ai-speed-up-business-processes-low-cost?utm_source=linkedin&utm_medium=social&utm_campaign=ai-speed-up-business-processes-low-cost`

AI speeds up the repetitive middle of a process: reading, classifying, extracting, drafting. It also makes it easy to spend without noticing.

Our checklist: pick high-volume work a person can check quickly, trim and cache before calling a model, send easy work to a small model, keep a person on the result, and log cost per task from day one. Public case studies and a worked cost example inside: {LINK}

---

## 8. Game servers on Kubernetes (Page, carousel caption)
Link: `https://blog.nubicode.com/kubernetes-game-server-security-low-latency-rocket-league?utm_source=linkedin&utm_medium=social&utm_campaign=kubernetes-game-server-security-low-latency-rocket-league`

A competitive game server is internet-facing, UDP and latency-sensitive. Security and ping are separate jobs.

Security: a dedicated node pool, one open UDP range, restricted pods, and a server that decides the outcome.
Ping: servers near players, hostPort instead of a load balancer, exclusive CPUs, and a warm buffer of ready servers.

Rocket League is the example, using publicly reported figures only. {LINK}

---

## 9. Engineer repost template (personal profile)
> We published how we {did X}. The part I found most useful: {one specific detail from the post}. Full write-up: {LINK}

Rule: one concrete detail, one link, no hashtags beyond two.
