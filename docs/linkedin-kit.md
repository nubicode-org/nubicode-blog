# LinkedIn post kit

The dated schedule and the minimal, business-first arts are in `docs/linkedin-calendar.md`. This kit holds the more technical posts.

Draft copy for review. Every claim is taken from the linked post. Replace `{LINK}` with the tagged link shown under each post. Post as the Page, then have an engineer repost with a one-line personal take.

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
3. No role or agent holding full admin?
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

## 9. LiteLLM gateway (Page, native text post)
Link: `https://blog.nubicode.com/litellm-ai-gateway-guardrails-cost-control?utm_source=linkedin&utm_medium=social&utm_campaign=litellm-ai-gateway-guardrails-cost-control`

Once more than one application calls an LLM, put a gateway in front of every model.

What it gives you:
- A virtual key per app, and a budget and rate limit per team.
- PII and secret guardrails before a prompt leaves your network.
- One model name routed across the Claude API, Bedrock and self-hosted inference, with fallbacks.

Then run it like any other platform service. Setup here: {LINK}

---

## 10. MCP gateway (Page, link post)
Link: `https://blog.nubicode.com/mcp-gateway-kubernetes?utm_source=linkedin&utm_medium=social&utm_campaign=mcp-gateway-kubernetes`

Don't let AI agents connect straight to every MCP server.

Put one gateway in front. It aggregates the tool catalog, holds the downstream credentials, authorizes every tool call and writes one audit line per call.

The Kubernetes setup, including the NetworkPolicy that stops anything going around it: {LINK}

---

## 11. Sandboxing AI agents (Page, native text post)
Link: `https://blog.nubicode.com/sandboxing-ai-agents-kubernetes?utm_source=linkedin&utm_medium=social&utm_campaign=sandboxing-ai-agents-kubernetes`

An AI agent that runs code is running code nobody reviewed.

A plain Pod is not enough. It shares the node's kernel, mounts a service account token and can reach the cloud metadata server.

What to do instead: one session per sandbox, gVisor underneath, egress denied by default, and credentials kept in the gateway rather than the sandbox. {LINK}

---

## 12. Read-only AI SRE agents (Page, native text post)
Link: `https://blog.nubicode.com/ai-sre-agents-read-only-kubernetes?utm_source=linkedin&utm_medium=social&utm_campaign=ai-sre-agents-read-only-kubernetes`

Give an AI SRE agent a shell and kubectl, and it can create pods, exec into containers and read Secrets while it investigates.

The safer version: a read-only MCP server bound to the built-in view ClusterRole, reached only through a gateway, with every call audited. Every fix becomes a pull request that ArgoCD applies. {LINK}

---

## 13. Agent orchestration tools (Page, link post)
Link: `https://blog.nubicode.com/ai-agent-orchestration-tools-how-to-choose?utm_source=linkedin&utm_medium=social&utm_campaign=ai-agent-orchestration-tools-how-to-choose`

Choosing an AI agent framework? Pick the platform first and the framework second.

Five questions decide it: where must it run, who maintains it, how long does a run last, how visible must the control flow be, and how many model vendors do you need?

Our mapping of answers to tools: {LINK}

---

## 14. Claude agents (Page, link post)
Link: `https://blog.nubicode.com/ai-agents-claude-cowork-orchestration?utm_source=linkedin&utm_medium=social&utm_campaign=ai-agents-claude-cowork-orchestration`

Chat, Cowork, Claude Code or the Agent SDK?

- Chat for answers.
- Cowork to hand off multi-step work on your files.
- Claude Code for software work.
- The Agent SDK when agents run inside your own systems.

What an orchestrator needs before production: {LINK}

---

## 15. LightLLM inference (Page, link post)
Link: `https://blog.nubicode.com/lightllm-inference-kubernetes?utm_source=linkedin&utm_medium=social&utm_campaign=lightllm-inference-kubernetes`

Self-hosting an LLM on Kubernetes? Scale on queue depth, not CPU.

The post covers an OpenAI-compatible API behind one Deployment, a tainted GPU node pool, KEDA for scaling, and an initContainer that pulls the weights. {LINK}

---

## 16. Immutable image tags (Page, native text post)
Link: `https://blog.nubicode.com/immutable-image-tags-git-sha?utm_source=linkedin&utm_medium=social&utm_campaign=immutable-image-tags-git-sha`

What is running in production right now? If the answer is ":latest", nobody knows.

1. Tag every image with the Git SHA that built it.
2. Turn on tag immutability in the registry.
3. Build once, and promote the same image through every environment.
4. Roll back by reverting a commit.

{LINK}

---

## 17. OpenTelemetry, two clouds (Page, link post)
Link: `https://blog.nubicode.com/opentelemetry-collector-azure-monitor-google-cloud?utm_source=linkedin&utm_medium=social&utm_campaign=opentelemetry-collector-azure-monitor-google-cloud`

One OpenTelemetry pipeline, two clouds.

Instrument once with OTLP, then fan out to Azure Monitor and Google Cloud. Give each exporter its own queue, so one slow backend can't stall the other. Full Collector config: {LINK}

---

## 18. ARP, ERP and CRM (Page, link post)
Link: `https://blog.nubicode.com/arp-erp-crm-built-with-ai?utm_source=linkedin&utm_medium=social&utm_campaign=arp-erp-crm-built-with-ai`

Customers in one tool, operations in another, money in a third, and someone copying data between them by hand.

We build all three on one data model. AI reads documents, drafts replies and matches payments. A person approves anything that moves money. {LINK}

---

## 19. AI for small business (Page, native text post)
Link: `https://blog.nubicode.com/where-to-use-ai-small-business?utm_source=linkedin&utm_medium=social&utm_campaign=where-to-use-ai-small-business`

Before you pay for another AI tool, ask four questions about the task:

1. Does it happen often?
2. Is it beyond what a simple rule or lookup can do?
3. Can a person check the result quickly?
4. Is a wrong answer cheap to fix?

Four yes answers: try AI. Otherwise, skip it. {LINK}

---

## 20. AI at work (Page, native text post)
Link: `https://blog.nubicode.com/work-computer-ai-best-practices?utm_source=linkedin&utm_medium=social&utm_campaign=work-computer-ai-best-practices`

Three ways AI goes wrong at work, and none of them is a model failure:

- A confidential file pasted into a personal chatbot.
- A key in a prompt.
- A coding agent running with every permission on the laptop.

Eight practices that make up a short baseline: {LINK}

---

## 21. Engineer repost template (personal profile)
> We published how we {did X}. The part I found most useful: {one specific detail from the post}. Full write-up: {LINK}

Rule: one concrete detail, one link, no hashtags beyond two.
