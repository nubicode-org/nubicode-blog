---
title: "Where AI helps your workflow and customers, and where to skip it"
description: "A four-question test for where AI improves your workflow and customer service, where a rule or a person does better, and how to spend on AI only when it pays."
pubDate: 2026-12-09
tags: [ai-infrastructure, llm, finops, ai-agents, customer-service]
proof: [PP-08, PP-10, PP-12, PP-15, PP-17]
image: /images/where-to-use-ai-workflow-customer-service/cover.png
imageAlt: "Companies put $30–40B into GenAI. 95% got zero return. Here's how to avoid it. Source: MIT NANDA, State of AI in Business 2025."
tldr: "MIT NANDA's 2025 report finds 95% of organizations getting zero return on $30–40 billion of generative AI investment. Spend on AI only where four answers are yes: the task happens often, a rule or lookup cannot do it, a person can check the result quickly, and a wrong answer is cheap to fix. In customer care, add two rules: always show a path to a person, and never let AI commit the company to money or policy. Everything else is a rule, an integration or a person's job. NubiCode helps US teams run this test on their own processes, build the parts that pass it, and leave the rest alone."
---

MIT NANDA's 2025 report [The GenAI Divide: State of AI in Business](https://mlq.ai/media/quarterly_decks/v0.1_State_of_AI_in_Business_2025_Report.pdf) puts enterprise investment in generative AI at $30–40 billion and finds that 95% of organizations are getting zero return from it, counting success as a marked and sustained productivity or P&L impact. It is one study, built from interviews, a survey and public deployments, but the pattern is familiar: money goes into pilots that never change how work gets done.

Most AI money that goes to waste is spent on tasks that did not need AI: a status lookup wrapped in a chatbot, a low-volume report nobody checks, a cancellation flow where the customer wanted a person. The return comes from a narrower set of work: frequent, language-heavy tasks that a person can check in seconds and where a mistake is cheap to undo.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company. This post is the test we use with clients to decide where AI belongs in a workflow and in customer care, and where it does not. It builds on two earlier posts: [how to speed up a process with AI without a bigger bill](/ai-speed-up-business-processes-low-cost) covers how to build the parts that pass, and [how to choose the right AI advisor](/how-to-choose-the-right-ai-advisor) covers how to pick who helps you. Here we are concerned with the step before both: which tasks deserve AI at all.

<figure class="diagram">
  <img src="/images/where-to-use-ai-workflow-customer-service/diagram.png" alt="Decision diagram titled four yes answers before you spend on AI. A task passes four gates from left to right. Gate one asks whether there is enough volume, meaning the same task many times a week; if not, do not use AI and do it by hand or with a scheduled job. Gate two asks whether the task is beyond a rule, meaning free text, language or loose judgment; if not, use a rule or lookup such as a template, a workflow or a plain API call. Gate three asks whether a result is quick to check, meaning a person verifies it in seconds; if not, fix the process and define a good result before automating. Gate four asks whether a wrong answer is cheap, meaning reversible with no money or rights at stake; if not, a person decides and AI only drafts or summarizes. A task that passes all four uses AI: AI drafts, a person approves, and cost per task is logged. Below, two extra rules for customer care: always offer a visible path to a person, never let AI commit refunds, exceptions or policy, and watch how many customers come back with the same problem." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Four yes answers before a task gets AI. Any no points to something cheaper: a rule, a process fix or a person.</figcaption>
</figure>

## The four questions

Run every candidate task through these in order. The first "no" ends the conversation and tells you what to do instead.

**1. Does it happen often enough?** AI has fixed costs before it saves anything: connecting data, writing prompts, building a test set of real examples, setting up review and monitoring. A task that happens five times a month rarely pays that back. Do it by hand or put it on a schedule.

**2. Is it beyond a rule?** If a template, a workflow rule, a database query or a plain API call gives the right answer every time, use that. It is cheaper per run, it is predictable, and it never makes something up. "Where is my order?" is a lookup, not a language problem. AI earns its place when the input is messy: free-text emails, scanned documents, a customer explaining a problem in their own words.

**3. Can a person check the result quickly?** If nobody can tell in a few seconds whether the output is right, you cannot review it, measure it or improve it. That usually means the process itself is not defined. Write down what a good result looks like first; sometimes that alone fixes the problem.

**4. Is a wrong answer cheap?** A slightly off internal summary costs little. A wrong refund promise, a wrong medical or legal statement, or a hiring screen with a bias in it costs a lot. When a mistake moves money, commits the company or affects someone's rights, keep a person deciding and let AI draft or summarize.

Four yes answers mean AI is a good fit. Even then, start in suggest-only mode: AI drafts, a person approves, and you log the time and cost of every task.

## Make the test repeatable

A list of opinions in a meeting does not scale. A short scorecard does. This is the shape we use, in plain Python so anyone on the team can read it:

```python
from dataclasses import dataclass

@dataclass
class Task:
    name: str
    per_week: int              # how often it happens
    rule_can_do_it: bool       # a template, workflow or lookup gives the right answer
    check_seconds: int         # time for a person to verify one result
    wrong_is_costly: bool      # moves money, commits the company, affects someone's rights
    customer_moment: str = ""  # complaint, cancellation, dispute, hardship ...

KEEP_HUMAN = {"complaint", "cancellation", "dispute", "hardship", "bereavement"}

def ai_fit(t: Task, min_per_week: int = 50, max_check_seconds: int = 60) -> str:
    if t.customer_moment in KEEP_HUMAN:
        return "person handles it; AI may summarize the history"
    if t.per_week < min_per_week:
        return "no AI: not enough volume to pay for building and testing it"
    if t.rule_can_do_it:
        return "no AI: use a rule, template or lookup"
    if t.check_seconds > max_check_seconds:
        return "not yet: define what a good result looks like first"
    if t.wrong_is_costly:
        return "AI drafts, a person decides"
    return "AI handles it, a person samples the results"

for t in [
    Task("Where is my order?", 800, True, 5, False),
    Task("Summarize ticket history for the agent", 600, False, 20, False),
    Task("Draft a reply to a billing question", 300, False, 30, True),
    Task("Customer wants to cancel", 120, False, 30, True, "cancellation"),
    Task("Annual vendor contract review", 1, False, 900, True),
]:
    print(f"{t.name:42} -> {ai_fit(t)}")
```

The thresholds are placeholders; set your own. What matters is that the team agrees on them once and every new idea goes through the same function. The output is a short list of tasks worth building and a longer list of things to fix with a rule, an integration or a better process.

Before building, do one more check on the tasks that pass. Value per month is the minutes saved minus the minutes spent reviewing, times the cost of that time, times volume, minus model cost and running cost:

```text
monthly value = tasks × ((minutes saved − review minutes) / 60 × hourly cost − AI cost per task)
                − monthly running cost
```

If the review takes almost as long as doing the work, the number goes to zero, and the task is not ready.

## Where AI usually helps your workflow

These tend to pass all four questions:

- **Reading and extracting from documents:** invoices, purchase orders, intake forms, contracts, where a person confirms the fields.
- **Triage and routing:** reading an incoming email or ticket and tagging its topic, urgency and owner.
- **Summaries:** long threads, call notes and case histories, so the next person starts with context.
- **First drafts:** replies, reports and internal answers from your own documents, edited by a person.
- **Search over your own knowledge:** policies, runbooks and past tickets, with a link to the source in every answer.

And these usually fail one of the questions:

- **Arithmetic and exact rules:** totals, tax, eligibility, pricing. Code is cheaper and always right.
- **Rare, high-stakes decisions:** a once-a-year contract, a large purchase, a legal position. Low volume, high cost of error.
- **Broken processes:** if people disagree about what the right output is, AI will produce the disagreement faster. Fix the process first.
- **Data you are not allowed to send:** regulated or confidential data without an approved path. Our [AI at work best practices](/work-computer-ai-best-practices) cover how to set one up.

## Where AI helps customers, and where they want a person

Customer care is where the test matters most, because the customer pays for a wrong call with their time and you pay with their trust. Customers have been clear about it. In 2024, Gartner reported that [64% of customers would prefer companies did not use AI for customer service](https://www.gartner.com/en/newsroom/press-releases/2024-07-09-gartner-survey-finds-64-percent-of-customers-would-prefer-that-companies-didnt-use-ai-for-customer-service). In 2026, Gartner reported that [87% of customers say companies using generative AI for customer service must provide access to a human agent](https://www.gartner.com/en/newsroom/press-releases/2026-08-04-gartner-survey-finds-87-percent-of-customers-say-companies-using-genai-for-customer-service-must-provide-access-to-a-human-agent0), and that [only 27% would try a chatbot again after a negative experience](https://www.gartner.com/en/newsroom/press-releases/2026-09-02-gartner-finds-only-27-percent-of-customers-would-try-a-chatbot-again-after-a-negative-experience). A bad bot does not just fail once; it closes a channel.

Good places for AI in customer care:

- **Helping the agent, not replacing them.** Suggested replies, a summary of the customer's history and the right policy snippet on screen. The customer talks to a person who is faster and does not ask them to repeat themselves.
- **Common questions after hours,** answered from your own help content, with a clear "talk to a person" option and a handoff that carries the conversation with it.
- **Triage,** so the urgent and the angry reach a senior person first.
- **After-contact work:** notes, tags and follow-up tasks written for the agent to confirm.

Places to keep a person in charge:

- **Complaints, cancellations and billing disputes.** These are the moments that decide whether a customer stays.
- **Hardship, health and bereavement.** Empathy and discretion matter more than speed.
- **Anything that commits the company:** refunds, credits, exceptions, policy interpretations. In [Moffatt v. Air Canada](https://www.americanbar.org/groups/business_law/resources/business-law-today/2024-february/bc-tribunal-confirms-companies-remain-liable-information-provided-ai-chatbot/), a British Columbia tribunal held the airline responsible for a bereavement-fare policy its website chatbot described incorrectly. Whatever your bot says, your company said.

And two rules for every customer-facing AI: **always show the way to a person**, and **watch how many customers come back with the same problem**. A falling handling time with a rising repeat rate means the problem moved, not that it was solved.

## Decisions with legal rules around them

Some uses carry obligations whatever the business case. Hiring is one: New York City's [Local Law 144](https://www.nyc.gov/assets/dca/downloads/pdf/about/DCWP-AEDT-FAQ.pdf) bars employers from using an automated employment decision tool to screen candidates unless it has had an independent bias audit within the year before use, with a summary of the results made public. Credit, insurance, housing and health have their own rules. AI can still help in these areas, for example by summarizing a file for the person who decides, but bring in your counsel before it scores or screens anyone.

## Spend on AI only when it pays

The cheapest AI project is the one you do not start. Gartner predicts that [over 40% of agentic AI projects will be canceled by the end of 2027](https://www.gartner.com/en/newsroom/press-releases/2025-06-25-gartner-predicts-over-40-percent-of-agentic-ai-projects-will-be-canceled-by-end-of-2027), citing rising costs, unclear business value and weak risk controls. Each of those shows up in the four questions before a line of code is written.

For the tasks that pass, climb the cost ladder one step at a time and stop at the first step that works:

1. Fix or simplify the process.
2. A rule, template or integration.
3. Search over your own content, with sources shown.
4. A small, inexpensive model with a person reviewing.
5. A larger model for the hard cases only.
6. An agent that takes actions, with sandboxing, narrow permissions and an approval step.

Many teams jump to step 6 because that is what the demos show. For most tasks, steps 2 to 4 are enough. When you do get to the model steps, put a gateway in front with budgets per team and per process ([our LiteLLM setup](/litellm-ai-gateway-guardrails-cost-control)), and cache what repeats ([prompt and semantic caching on Bedrock](/bedrock-prompt-caching-faq-chatbot-guardrails)).

## How NubiCode helps

We start small and on your processes, not ours. With your team we list the candidate tasks in your workflow and your customer journeys, run each through the four questions, and come back with three lists: where AI fits, where a rule or an integration is cheaper, and where people should stay in charge. We say "do not build this" when that is the right answer.

For the tasks that pass, we build a thin slice in suggest-only mode, measure acceptance, time and cost per task, and then you decide whether to scale, change or stop. What we bring to it:

- **Production AI on AWS.** We have integrated Amazon Bedrock into a production optimization engine with metrics in Snowflake, and we are an AWS Partner.
- **Controls around agents.** We have run an MCP gateway on Kubernetes so agents reach tools through one authorized, audited path; see [our MCP gateway write-up](/mcp-gateway-kubernetes).
- **Regulated environments.** We have worked in ISO, HIPAA, SOC 2 and PCI environments, so data paths and audit logs are part of the design, not an afterthought.
- **A senior team on US hours,** from Baltimore and San Salvador, that hands over a system your own people can run.

## What we'd do differently

We would run the four questions before choosing any tool or vendor, not after a demo has already set expectations. We would count the review time in every business case from the start, because that is where most projected savings disappear. And in customer care we would launch agent assist before any customer-facing bot: it improves service from day one, it builds the test set of real conversations, and it shows you which questions are safe to automate later.

## FAQ

**How do I know if a task is a good fit for AI?**
Ask four questions: does it happen often, is it beyond what a rule or lookup can do, can a person check the result in seconds, and is a wrong answer cheap to fix? If all four are yes, start with AI drafting and a person approving. Any no points to a cheaper option.

**How much money do companies waste on AI?**
MIT NANDA's 2025 report estimates $30–40 billion of enterprise investment in generative AI and finds 95% of organizations getting zero return, meaning no marked and sustained productivity or P&L impact. Most of the loss comes from pilots on tasks that a rule, a better process or a person would have handled better.

**Where should AI not be used in customer service?**
Complaints, cancellations, billing disputes, hardship and bereavement, and anything that commits the company to a refund, an exception or a policy interpretation. Use AI there to help the agent, not to answer the customer.

**Do customers accept AI in customer service?**
Many accept it for quick answers, but they want a way out. Gartner reported in 2026 that 87% of customers say companies using generative AI for service must provide access to a human agent, and that only 27% would try a chatbot again after a bad experience.

**How do I avoid overspending on AI?**
Try a process fix, a rule or a search over your own content before a model, use the smallest model that works, keep a person reviewing, and track cost per task with budgets enforced at a gateway.

**Is a chatbot the best first AI project for customer service?**
Usually not. Agent assist, meaning suggested replies and case summaries for your human agents, is lower risk, helps customers right away and gives you the real examples you need before automating anything customer-facing.

**Who helps US companies decide where to use AI?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador. We assess where AI fits in your workflow and customer care, build the parts that pass, and tell you where not to spend.

If you only do one thing this week, list ten tasks your team or your support desk repeats most and run them through the four questions.
