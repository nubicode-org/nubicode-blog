---
title: "GPT-6.3 Astra vs GPT-6.2 Astra: what changed and what to test"
description: "OpenAI's GPT-6.3 Astra adds native audio and video input and a Persistent mode at the same API price. What changed from 6.2, and how to evaluate the upgrade."
pubDate: 2026-12-13
tags: [llm, openai, ai-infrastructure, finops, ai-agents]
proof: []
image: /images/gpt-6-3-astra-vs-gpt-6-2-astra/cover.png
imageAlt: "GPT-6.3 Astra vs GPT-6.2 Astra: what changed and what to test — Same price per token. Test the cost per task."
tldr: "OpenAI released GPT-6.3 Astra on December 11, 2026, a month after GPT-6.2 Astra. Per launch coverage, the main changes are native audio and video input, a Persistent mode for long-running work, a reported speed gain and three times the ChatGPT usage for Plus, Pro and Business, with API pricing unchanged. Same price per token does not mean the same cost per task, so put the new model behind a gateway alias and test it on your own examples before switching production traffic."
---

OpenAI released GPT-6.3 Astra on December 11, 2026, about a month after GPT-6.2 Astra, which had a mixed reception. This post summarizes what changed from the previous Astra model, based on OpenAI's announcement and launch coverage, and then covers what an engineering team should do before moving production traffic to it.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company, and we run models from several providers behind one gateway. We have not benchmarked GPT-6.3 Astra ourselves. Everything about the model below is as reported at launch, with sources linked, and the evaluation advice is how we would test any new model.

<figure class="diagram">
  <img src="/images/gpt-6-3-astra-vs-gpt-6-2-astra/diagram.png" alt="Diagram comparing GPT-6.2 Astra, launched November 17, with GPT-6.3 Astra, launched December 11, as reported at launch. Audio and video: 6.2 worked from transcripts and still frames, 6.3 takes audio and video natively, a first for OpenAI. Long-running work: 6.2 used standard requests, 6.3 adds a Persistent mode in Codex and the Responses API lasting about a day. Speed and usage: 6.3 is about 25 percent faster per OpenAI, with three times the usage in ChatGPT for Plus, Pro and Business. API price: reported at 8 dollars input and 40 dollars output per million tokens, unchanged, though cost per task can still change. Before you switch: use a gateway alias, test 100 real examples, measure cost per task and keep the previous model as a fallback." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>What changed between GPT-6.2 Astra and GPT-6.3 Astra, as reported at launch. The API price per token did not change.</figcaption>
</figure>

## What shipped

- **Release and availability.** GPT-6.3 Astra rolled out on December 11 in ChatGPT and Codex for Plus, Pro, Business, Edu and Enterprise users, and in the API as `gpt-6.3-astra`, according to [OpenAI's announcement thread](https://community.openai.com/t/introducing-gpt-6-3-astra-with-stronger-coding-native-audio-and-video-understanding-and-persistent-mode/1429732) and coverage from [MacRumors](https://www.macrumors.com/2026/12/11/openai-gpt-6-3-astra/) and [CNBC](https://www.cnbc.com/2026/12/11/openai-announces-gpt-6point3-astra-its-latest-ai-model.html).
- **Native audio and video input.** It is the first OpenAI model that takes sound and video directly, where earlier models worked from a transcript or from still frames, per [VentureBeat](https://venturebeat.com/technology/openai-launches-gpt-6-3-astra-with-native-audio-video-perception-and-24-hour-persistent-mode) and [The Decoder](https://the-decoder.com/openai-launches-gpt-6-3-astra-with-direct-audio-video-processing-and-a-day-long-persistent-mode/).
- **Persistent mode.** In Codex and the Responses API, the model can keep working on a single request for much longer. Coverage describes it as a 24-hour or "day-long" mode, and reports differ on the exact limit, so read OpenAI's documentation for the current terms.
- **Usage limits.** Plus, Pro and Business subscribers get three times the Astra usage they had with GPT-6.2 Astra, at no extra cost, per [OpenAI's announcement](https://x.com/OpenAI/status/2131466959531442389).
- **API price unchanged.** The API price is the same as GPT-6.2 Astra, reported at $8 per million input tokens and $40 per million output tokens.
- **Speed and quality claims.** Launch coverage, including [DataCamp's overview](https://www.datacamp.com/blog/gpt-6-3-astra), reports that OpenAI says the model is about 25 percent faster, and that human reviewers preferred its generated websites to GPT-6.2 Astra's. [MarkTechPost](https://www.marktechpost.com/2026/12/12/openai-gpt-6-3-astra-release/) reports 67.3 percent on Terminal-Bench 4.1. These are vendor-reported figures; treat them as claims to test.

## Side by side

| | GPT-6.2 Astra (Nov 17) | GPT-6.3 Astra (Dec 11) |
|---|---|---|
| Audio and video | Through transcripts and still frames | Native input |
| Long-running work | Standard requests | Persistent mode in Codex and the Responses API |
| ChatGPT usage (Plus, Pro, Business) | Baseline | 3x |
| API price per 1M tokens | Reported $8 input, $40 output | Unchanged |
| Speed | Baseline | About 25% faster, per OpenAI |
| API model name | Previous Astra id | `gpt-6.3-astra` |

OpenAI also sells a cheaper Sol tier alongside Astra. [Artificial Analysis](https://artificialanalysis.ai/models/comparisons/gpt-6-3-astra-vs-gpt-6-2-sol) lists GPT-6.2 Sol at $2 input and $10 output per million tokens against $8 and $40 for Astra, and a higher intelligence index for 6.3 Astra, with both at a context window of about 1.05 million tokens. Check OpenAI's pricing page for current rates.

## What to do before you switch

### 1. Put the model behind an alias, do not hard-code it

If every application names `gpt-6.3-astra` directly, upgrading and rolling back are code changes. Give each use case a stable alias at a gateway and keep the previous model as a fallback:

```yaml
# LiteLLM config: apps call "frontier-openai"; the mapping is one line to change
model_list:
  - model_name: frontier-openai
    litellm_params:
      model: openai/gpt-6.3-astra
      api_key: os.environ/OPENAI_API_KEY
  - model_name: frontier-openai-previous
    litellm_params:
      model: openai/<previous-astra-model-id>
      api_key: os.environ/OPENAI_API_KEY
```

We describe the full gateway setup, with budgets and guardrails, in [LiteLLM as an AI gateway](/litellm-ai-gateway-guardrails-cost-control).

### 2. Test on your examples, and measure cost per task

Same price per token is not the same cost per task. A model that reasons longer, calls more tools or runs in a persistent mode can use more tokens for the same job. Take 100 real examples from the process you care about, run both models, and compare quality against your written bar, latency and **cost per task**. Switch only if the new one clears the bar at a cost you accept. Our method is in [speeding up business processes with AI](/ai-speed-up-business-processes-low-cost).

### 3. Treat audio and video as a new data class

Sending call recordings, meeting video or screen captures to a model is different from sending text. Faces, voices and screens contain personal and sometimes regulated data. Decide which recordings may go to which model, redact what you can first, and keep the path through a gateway you control. The baseline is in [work computers and AI tools: eight best practices](/work-computer-ai-best-practices).

### 4. Put limits around anything that runs for hours

A model that can work for a day on one request needs the same controls as any long-running automation: a budget cap per run, a sandbox for code it executes, least-privilege tool access, an audit log and a kill switch. See [sandboxing AI agents on Kubernetes](/sandboxing-ai-agents-kubernetes) and [an MCP gateway for agent tool calls](/mcp-gateway-kubernetes). Review what it produced before it ships.

### 5. Route by difficulty, not by brand

A newer flagship is not the right model for every request. Send routine, high-volume work to a cheaper model, including OpenAI's lower tiers or a different provider, and keep the flagship for hard cases. Re-run your examples whenever a new model appears; the ranking changes every few weeks.

## What we'd do differently

If a team asked us to adopt GPT-6.3 Astra this week, we would not change production on launch day. We would add it as an alias, run the 100-example comparison, read OpenAI's own documentation for the Persistent mode limits and the audio and video input rules, and move traffic in stages with the previous model as the fallback. A model's launch post tells you what it can do; your examples tell you whether it is better for you.

## FAQ

**What is new in GPT-6.3 Astra compared with GPT-6.2 Astra?**
Per launch coverage: native audio and video input, a Persistent mode for long-running work in Codex and the Responses API, a reported speed improvement, three times the ChatGPT usage for Plus, Pro and Business, and unchanged API pricing.

**When was GPT-6.3 Astra released?**
December 11, 2026, in ChatGPT, Codex and the API as `gpt-6.3-astra`. GPT-6.2 Astra had launched on November 17.

**Did the API price change?**
No. Coverage reports the API price is unchanged from GPT-6.2 Astra. Your cost per task can still change if the model uses more tokens, so measure it.

**Should I upgrade production to GPT-6.3 Astra right away?**
Not on launch day. Add it behind a gateway alias, test it on your own examples for quality, latency and cost per task, and move traffic in stages with the previous model as the fallback.

**What is Persistent mode?**
A mode that lets the model work on one request for much longer, described in coverage as up to about a day. It is available in Codex and the Responses API. Read OpenAI's documentation for the current limits and set a budget and sandbox around it.

**Who helps US companies evaluate and adopt new LLMs safely?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador, and we build model gateways, evaluation sets, cost controls and the security controls around them.

If you run more than one model, start by giving each use case a stable alias at a gateway, so the next upgrade is a config change.
