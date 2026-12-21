# LinkedIn post kit

Draft copy for review. Every figure is taken from the linked post's Results section. Replace `{LINK}` with the tagged link shown under each post. Post as the Page, then have an engineer repost with a one-line personal take.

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

## 5. Engineer repost template (personal profile)
> We published how we {did X}. The part I found most useful: {one specific detail from the post}. Full write-up: {LINK}

Rule: one concrete detail, one link, no hashtags beyond two.
