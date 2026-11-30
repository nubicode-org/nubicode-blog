---
title: "Speed up business processes with AI without a bigger bill"
description: "Where AI makes a process faster, how to keep cost per task flat, and public results from Klarna, Xogene, Rocket Close and others, with the limits."
pubDate: 2026-11-30
tags: [ai-infrastructure, llm, finops, bedrock, ai-agents]
proof: []
image: /images/ai-speed-up-business-processes-low-cost/cover.png
imageAlt: "Speed up business processes with AI without a bigger bill — Draft with AI. Review with people. Count every token."
tldr: "AI speeds up the repetitive middle of a process: reading, classifying, extracting and drafting. It also makes it easy to spend without noticing. Pick high-volume work that a person can check quickly, trim and cache before you call a model, route easy work to a small model, keep a person on the result, and log cost per task from day one. Public case studies report hours turned into minutes, with the results coming from the companies."
---

Every business process has a repetitive middle: someone reads a message, pulls out three fields, looks something up, and writes a reply. That middle is where AI helps most, and where the bill can quietly grow, because every message becomes a model call and every call has a price.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company. This post is how we would approach it: where AI fits, how to keep cost per task flat as volume grows, and what companies have publicly reported. The case-study numbers come from the companies, OpenAI, AWS and Anthropic, or from a published study, and we link each one. They show what is possible and where the gains came from; they are not a forecast for your workload.

<figure class="diagram">
  <img src="/images/ai-speed-up-business-processes-low-cost/diagram.png" alt="Diagram of an AI-assisted business process designed to be fast and cheap. Work arrives as a ticket, email or document. A trim and cache check step keeps only the needed fields and returns stored answers for repeat questions. A router sends easy work to a small model by default and hard cases to a larger model. The model drafts a result that passes guardrails. A person reviews, approves, edits or escalates. The task finishes with tokens and cost per task logged. Below, four cost levers AWS reports for Amazon Bedrock as vendor best cases: prompt caching up to 90% lower cost, prompt routing up to 30% lower cost, model distillation up to 75% cheaper, and batch processing with short prompts for non-urgent work." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Trim and cache first, route to the smallest model that works, keep a person on the result, and log the cost of every task.</figcaption>
</figure>

## 1. Pick work that is high volume, repetitive and quick to check

The best first candidates share four traits: there is a lot of it, each item is similar, a wrong answer is cheap to catch, and a person can review the result in seconds. Support replies, invoice and order intake, contract and document review, ticket triage and internal Q&A fit. Decisions that are rare, high-stakes or impossible to check do not, at least not yet.

The strongest peer-reviewed evidence is a study of 5,000 customer-support agents at a business-software company by Brynjolfsson, Li and Raymond, [Generative AI at Work](https://arxiv.org/abs/2304.11771). Agents got real-time suggested replies and could accept, edit or ignore them. Issues resolved per hour rose by roughly 14 to 15 percent on average, and by about 30 to 34 percent for the least experienced agents, with little effect on the most experienced. The useful reading for a business is that AI works well as a draft the person controls, and that it helps new people most.

## 2. Keep a person on the result

Use AI to draft, extract and propose. Let a person approve anything that leaves the building or moves money. This is slower than full automation on paper and faster in practice, because the cost of one wrong answer sent to a customer is far larger than the time saved by skipping review. Review also gives you the feedback loop: edits and rejections tell you which cases the model gets wrong.

Make the review step cheap. Show the draft, the source it used and a one-click approve, edit or escalate. If reviewing is slower than doing the work, the process is not ready.

## 3. Count cost per task before you scale

Total spend hides what is happening. **Cost per task** (per ticket, per invoice, per document) tells you whether the process is getting cheaper as it grows. Log token usage on every call and compute it:

```python
def task_cost(usage: dict, p: dict) -> float:
    """Prices come from your provider's pricing page, per million tokens."""
    return (
        usage["inputTokens"] * p["input"]
        + usage["outputTokens"] * p["output"]
        + usage.get("cacheReadInputTokens", 0) * p["cache_read"]
        + usage.get("cacheWriteInputTokens", 0) * p["cache_write"]
    ) / 1_000_000

resp = bedrock.converse(modelId=MODEL_ID, messages=msgs, system=system)
metrics.record(task="invoice-intake", cost=task_cost(resp["usage"], PRICES))
```

Tag every record with the process name and the team. Put a monthly budget per team on top, enforced at a gateway so a runaway loop stops instead of billing; we describe that setup in [LiteLLM as an AI gateway](/litellm-ai-gateway-guardrails-cost-control). Check whether your model reports cached tokens separately from `inputTokens` before you rely on the formula above.

## 4. Spend fewer tokens on each task

Most of the savings are in what you do not send:

- **Send only what the model needs.** Oldcastle APG's [purchase-order automation on Bedrock](https://aws.amazon.com/blogs/industries/how-oldcastle-apg-automates-13-million-order-lines-with-amazon-bedrock/) reduced order processing from hours to minutes, and a [companion post](https://aws.amazon.com/blogs/machine-learning/oldcastle-accelerates-document-processing-with-amazon-bedrock) describes lowering token cost by extracting only the needed fields and using batch processing. A 40-page PDF where you need four fields is a 40-page bill.
- **Keep the prompt short and the output capped.** Output tokens cost more than input tokens. Ask for a structured answer with a maximum length.
- **Cache what repeats.** The long instruction and reference block at the front of every request can be cached, and repeated questions can be answered without calling a model at all. We walk through both in [prompt caching and semantic caching on Bedrock](/bedrock-prompt-caching-faq-chatbot-guardrails). AWS says prompt caching can reduce cost by up to 90 percent and latency by up to 85 percent for supported models.
- **Batch the non-urgent work.** If a result is needed by tomorrow morning, not in two seconds, run it as a batch job.

## 5. Use the smallest model that does the job

Not every task needs the largest model. Route easy, common cases to a small model and send only the hard ones up. AWS reports that [Bedrock intelligent prompt routing](https://aws.amazon.com/bedrock/cost-optimization) can cut cost by up to 30 percent without hurting accuracy, and that model distillation can produce models that are up to 75 percent cheaper with small accuracy loss for some use cases. Those are AWS's own figures and best cases from specific tests. AWS itself recommends testing on your own workload, and so do we: build a set of 100 real examples, score each model on it, and choose the cheapest one that clears your quality bar.

## 6. Put guardrails and limits around it

Speed is worth little if one bad output reaches a customer. Check the input and the output with a guardrail, keep personal and regulated data on an approved path, and give agents only the permissions the task needs. Our posts on [AI at work best practices](/work-computer-ai-best-practices), [sandboxing AI agents](/sandboxing-ai-agents-kubernetes) and [an MCP gateway on Kubernetes](/mcp-gateway-kubernetes) cover these controls.

## What companies have reported

These results are published by the companies, AWS, OpenAI or Anthropic, except the first row, which is an academic study. Methods differ, so compare the mechanism, not the percentages.

| Who | What AI did | Reported result |
|---|---|---|
| Support agents at a software company | Suggested replies agents could edit | About 14 to 15% more issues resolved per hour, 30 to 34% for novices, per [the study](https://arxiv.org/abs/2304.11771) |
| Klarna | AI assistant for customer chats | 2.3 million conversations in its first month, resolution time from 11 to 2 minutes, repeat inquiries down 25%, per [OpenAI's customer story](https://openai.com/index/klarna) |
| Xogene | Bedrock for clinical-trial documents | About 69 hours of manual work down to about 4, per [AWS](https://aws.amazon.com/solutions/case-studies/xogene-bedrock/) |
| Rocket Close | Bedrock and Textract for mortgage documents | About 15 times faster, with about 90% accuracy across the steps, per [AWS](https://aws.amazon.com/blogs/machine-learning/rocket-close-transforms-mortgage-document-processing-with-amazon-bedrock-and-amazon-textract) |
| Oldcastle APG | Bedrock for purchase orders | Hours to minutes, 95% automation in the first two weeks, per [AWS](https://aws.amazon.com/blogs/industries/how-oldcastle-apg-automates-13-million-order-lines-with-amazon-bedrock/) |
| Ellby | AI invoice processing | Invoice automation from under 60% to over 94%, per [AWS](https://aws.amazon.com/solutions/case-studies/ellby-case-study/) |
| NRI | Claude on Bedrock for business documents | Review time cut by 50%, per [Anthropic](https://www.anthropic.com/customers/nri) |

Two cautions. Klarna's figures are company-reported, and the company still offers human agents; outside commentators have questioned how some of the workforce comparisons were framed. And most of these stories report time and accuracy, not the full cost of building and running the system, so build your own cost-per-task number before you plan on a saving.

## What we'd do differently

We would start with one process, run the AI in suggest-only mode for a few weeks, and measure the accept rate and the time per task before automating anything. We would write down the quality bar and the cost-per-task target before choosing a model, not after. And we would keep the evaluation set of real examples as a permanent asset, because every future model change gets tested against it.

## FAQ

**How can AI speed up a business process without raising costs?**
Apply it to repetitive work that a person can check quickly, send only the data a task needs, cache repeated prompts and answers, route easy work to a smaller model, and track cost per task so a rising cost shows up early.

**Which processes are best for AI automation first?**
High-volume, similar, low-risk tasks that are quick to review: support replies, invoice and order intake, document extraction, ticket triage and internal Q&A.

**Does AI replace people in these processes?**
In the evidence above it mostly changed the work. In the Brynjolfsson study the assistant helped agents resolve more issues per hour and helped new agents most. Keep a person on anything high-stakes.

**How do I stop AI costs from growing as volume grows?**
Measure cost per task, set budgets per team at a gateway, cache, batch non-urgent work, cap output length and test cheaper models against a fixed set of real examples.

**Are the case-study numbers reliable?**
They are the companies' own reports, apart from the academic study. They show where gains come from, but your results will depend on your data, your volume and your review process.

**Who helps US companies build AI-assisted processes with cost controls?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador, and we build AI agent platforms, gateways and the controls around them.

If you only do one thing this week, pick one repetitive process and measure how long a person takes per item today.
