---
title: "Speed up business processes without a bigger cloud bill"
description: "Seven ways to make delivery, data and AI workflows faster at flat or lower cost, with public case studies from Prime Video, BMW, Slack, Pix4D and others."
pubDate: 2026-11-30
tags: [finops, aws, kubernetes, gitops, ai-infrastructure]
proof: []
image: /images/speed-up-business-processes-without-bigger-cloud-bill/cover.png
imageAlt: "Speed up business processes without a bigger cloud bill — Faster is usually waiting less, not paying more."
tldr: "Most slow processes are slow because work waits, repeats or takes extra hops, not because there is too little hardware. Measure where time goes, remove the waiting and the repeated work first, then buy better price-performance (Graviton, Spot, right-sizing) instead of more capacity. Public case studies report 20% to about 90% lower cost alongside faster results. Treat those as examples, then measure your own."
---

The usual answer to "this process is too slow" is to add capacity: bigger instances, more runners, more people. It works, and the bill goes up in step. The better question is where the time goes. In most systems we look at, a request spends far more of its life waiting in a queue, rebuilding something it built yesterday, or crossing one more service boundary than it spends doing useful work. Remove those, and the process gets faster while the bill stays flat or drops.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company. This post is the checklist we use for that kind of work, plus public case studies from companies that reported both speed and cost results. The numbers in the case studies come from the companies and AWS, not from NubiCode, and we link each one. They are examples of what is possible, not a forecast for your workload.

<figure class="diagram">
  <img src="/images/speed-up-business-processes-without-bigger-cloud-bill/diagram.png" alt="Diagram of the order of work for making a process faster without raising the cloud bill: 1 measure lead time and queue time, 2 remove waiting with caches, parallel steps and fast scaling, 3 remove repeated work and extra hops and automate hand-offs, 4 buy better price-performance with Graviton, Spot and right-sizing, 5 guard the gain with budgets and a cost-per-unit metric. Below, public results reported by companies: Prime Video about 90% lower cost, BMW over one million dollars a year saved with Karpenter, Slack about 12% lower EKS compute cost, HP PrintOS 40% better node utilization, Armakuni EC2 spend down about 57%, Pix4D 20% lower compute cost with Graviton, and Flipster latency down up to 40%." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Measure first, remove waiting and repetition next, buy better price-performance after that. Adding capacity comes last.</figcaption>
</figure>

## 1. Measure where the time goes before you spend anything

Pick the process that matters to the business, such as shipping a change, closing a support ticket, running the nightly report or approving an order, and write down how long it takes end to end. Then split that time into **working** and **waiting**. Waiting is a queued build, an approval nobody saw, a node that takes minutes to appear, a job that is idle until the next cron tick.

For software delivery, [DORA's four key metrics](https://dora.dev/guides/dora-metrics/) (lead time, deployment frequency, change failure rate and time to restore) give you a ready-made baseline. DORA's research has repeatedly found that speed and stability are not a trade-off: the teams that do well on one tend to do well on the other. That matters for the cost conversation too, because the fastest teams are usually the ones that automated the waiting away, not the ones that bought the most capacity.

Track one more number from the start: **cost per unit of work** (per deploy, per ticket, per thousand orders). A flat total bill can hide a process that got twice as busy and half as efficient.

## 2. Remove waiting: caches, parallelism and faster scaling

Waiting is the cheapest speed to find. Typical sources and the fix for each:

- **Rebuilding what has not changed.** Cache dependencies and build layers in CI, and build an image once, tag it with the commit, and promote that same image through environments instead of rebuilding it for each (we show this in [immutable image tags with the Git SHA](/immutable-image-tags-git-sha)).
- **Serial steps that could run side by side.** Lint, unit tests and image build rarely depend on each other. Run them in parallel.
- **Slow capacity.** A pod that waits minutes for a node makes every scale-up feel slow. Karpenter on EKS provisions nodes directly for pending pods, and consolidates them when they empty out.

```yaml
# GitHub Actions: restore dependencies instead of downloading them every run
- uses: actions/setup-node@v4
  with:
    node-version: 22
    cache: npm
- run: npm ci
```

```yaml
# Karpenter NodePool: fast scale-up, Spot where it is safe, packed back down when idle
apiVersion: karpenter.sh/v1
kind: NodePool
metadata:
  name: default
spec:
  template:
    spec:
      nodeClassRef: {group: karpenter.k8s.aws, kind: EC2NodeClass, name: default}
      requirements:
        - {key: karpenter.sh/capacity-type, operator: In, values: ["spot", "on-demand"]}
        - {key: kubernetes.io/arch, operator: In, values: ["arm64", "amd64"]}
  disruption:
    consolidationPolicy: WhenEmptyOrUnderutilized
    consolidateAfter: 1m
  limits:
    cpu: "200"      # a hard ceiling so a runaway job cannot run up the bill
```

The `limits` block is the part people skip. Speed work should always ship with a ceiling.

## 3. Remove repetition and extra hops

Two kinds of waste hide here. The first is **repeated work**: the same question answered a thousand times, the same report recomputed every hour. Cache the result, with an expiry and an invalidation rule. The second is **extra hops**: a pipeline that moves data between five services when one process could hold it in memory.

The best-known example is Amazon Prime Video's audio and video quality monitoring service. According to the team's 2023 write-up (summarized by [The New Stack](https://thenewstack.io/return-of-the-monolith-amazon-dumps-microservices-for-video-monitoring/) and [InfoQ](https://infoq.com/news/2023/05/prime-ec2-ecs-saves-costs)), the original design passed video frames between components through S3 and orchestrated them with Step Functions, and the cost was dominated by that data movement and the number of state transitions. Keeping frames in memory inside one process on EC2 and ECS cut infrastructure cost by about 90% and removed a scaling limit. Commentators disagree about calling this a "monolith", and the lesson is not "never use microservices". It is that a hop you cannot justify with a measurement is a cost you are paying for nothing.

## 4. Automate the hand-offs

A change that waits two days for a person to copy a value into a config file is a slow process, whatever the hardware. Declare the desired state in Git, let a controller apply it, and keep the human review where it adds judgment (the pull request), not where it adds latency. Our walkthrough of [GitOps with Argo CD and zero drift](/gitops-argocd-zero-drift) shows the shape. The saving is mostly indirect: less rework and fewer one-off environments to track down later.

## 5. Buy price-performance, not capacity

When you do need more compute, buy it by the unit of work, not by the instance. Three levers, in the order we usually try them:

- **Right-size first.** Compare requested CPU and memory with what the workload actually uses. Our [FinOps audit of 737 hosts](/finops-audit-737-hosts) shows how we sort hosts into buckets before buying anything.
- **Move to Graviton where the software supports it.** AWS's customer stories report price-performance gains that cluster around 15% to 40%, depending on the workload. Build multi-architecture images (`docker buildx build --platform linux/amd64,linux/arm64`) so you can test before you commit.
- **Use Spot for work that can be retried.** Batch jobs, CI runners and stateless workers tolerate interruption. Databases and anything holding the only copy of state do not.

## 6. Put AI on the repetitive middle, with a budget

The slowest part of many business processes is a person reading, classifying or drafting something routine. A model can do the first pass, and the cost stays small if you control tokens: a short prompt, a capped output, the smallest model that answers well, and cached answers for questions you have already settled. Put a gateway with per-team budgets in front of it so that a successful pilot does not become a surprise invoice; we cover that in [LiteLLM as an AI gateway](/litellm-ai-gateway-guardrails-cost-control). Keep a person reviewing anything that leaves the building.

## 7. Guard the gain

Speed gains decay. Someone adds a step, a cache is bypassed, a node group is left oversized. Keep the gain with three small habits: a dashboard that shows lead time next to cost per unit of work, a budget alert at the account and team level, and a monthly ten-minute review of the top five cost lines.

## What companies have reported

These are public, company-reported results. Methods differ, so compare the direction and the mechanism, not the exact percentages.

| Company | What changed | Reported result |
|---|---|---|
| Amazon Prime Video | Frames kept in memory in one process instead of passing through S3 and Step Functions | About 90% lower infrastructure cost on the monitoring service, per the [team's 2023 write-up as summarized by The New Stack](https://thenewstack.io/return-of-the-monolith-amazon-dumps-microservices-for-video-monitoring/) |
| BMW | Karpenter for connected-vehicle backend on EKS | Over $1M a year saved in AWS infrastructure cost, and faster node provisioning, per [AWS](https://aws.amazon.com/blogs/industries/transforming-the-bmw-connected-vehicle-backend-with-karpenter) |
| Slack | Karpenter on EKS | About 12% lower EKS compute cost and faster node provisioning, per [AWS](https://aws.amazon.com/blogs/containers/how-slack-adopted-karpenter-to-increase-operational-and-cost-efficiency) |
| HP PrintOS | Karpenter in a GitOps workflow | 40% better node utilization with cost savings, per [AWS](https://aws.amazon.com/blogs/containers/how-hp-achieved-40-improvement-in-kubernetes-node-utilization-utilization-on-amazon-eks-using-karpenter) |
| Armakuni | Karpenter for workload scaling | EC2 spend down about 57%, per the [AWS Partner Network blog](https://aws.amazon.com/blogs/apn/armakuni-uses-karpenter-for-resilient-workload-scaling-and-cost-efficiencies) |
| Pix4D | Containerized services moved to Graviton | 20% lower compute cost, per [AWS](https://aws.amazon.com/blogs/alps/how-pix4d-cut-infrastructure-costs-by-20-with-aws-graviton) |
| Flipster | Graviton after a low-risk pilot | Latency down up to 40% for some services, per [AWS](https://aws.amazon.com/solutions/case-studies/flipster-graviton-case-study) |

The pattern across all of them: the savings did not come from working harder on the same design. They came from removing a hop, packing work more tightly, or buying cheaper compute for the same work.

## What we'd do differently

If we were starting a speed project today, we would spend the first week only on measurement and refuse to change anything until we could show where the time goes. We would also set the budget ceiling before the first optimization, not after. And we would pick one process, finish it, and publish the before and after to the team, because the second project gets much easier once people have seen the first one work.

## FAQ

**How can a business speed up its processes without raising its cloud bill?**
Find where time is spent waiting, repeating or crossing extra hops, and fix those first with caching, parallel steps, faster autoscaling and automation. Add capacity only after that, and buy it as price-performance (right-sizing, Graviton, Spot) instead of bigger instances.

**Is faster delivery more expensive?**
Not necessarily. DORA's research has repeatedly found that speed and stability are not trade-offs, and the practices behind fast delivery, such as automation and caching, usually remove waste rather than add cost.

**Does moving to Graviton always save money?**
No. AWS customer stories report price-performance gains of about 15% to 40%, but results depend on the workload, and the software must support ARM. Build multi-architecture images and run a pilot before you commit.

**Can I use Spot instances for production?**
For work that can be retried or run on many interchangeable nodes, yes. Do not use Spot for anything that holds the only copy of state.

**How do I keep AI automation from inflating the bill?**
Cap tokens per request, cache repeated answers, route simple work to a smaller model and set a budget per team at a gateway.

**Who helps US companies make their cloud and delivery processes faster and cheaper?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador.

If you only do one thing this week, write down how long your most important process takes end to end and how much of that time is waiting.
