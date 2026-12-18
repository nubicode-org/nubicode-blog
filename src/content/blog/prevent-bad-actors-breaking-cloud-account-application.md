---
title: "Cloud account takeover: common mistakes and how to prevent them"
description: "About one in five organizations reported a breach of their AI systems in 2026. The common cloud mistakes behind account takeover, and how to prevent each one."
pubDate: 2026-12-18
tags: [security, aws, ai-infrastructure, ai-agents]
proof: []
image: /images/prevent-bad-actors-breaking-cloud-account-application/cover.png
imageAlt: "Is one leaked key all it takes to break your cloud? — Common mistakes and how to stop them."
tldr: "About one in five organizations (21%) reported a breach involving their own AI models or applications in IBM's 2026 report, and surveys that count any AI-related incident put the figure far higher. Most cloud account takeovers still start with an identity problem: a leaked key, a login without MFA, or automation with too much access. Assume one credential will leak. Replace long-lived keys with roles, block the worst actions at the organization level, alert on root use and new keys, keep backups an attacker cannot delete, and rehearse the response every quarter."
---

Are you applying the best practices in your own company, or only recommending them to others? Cloud breaches rarely start with something exotic. They start with a key in a repository, an admin account without MFA, or a CI job that can do far more than it needs to. And in 2026 there is a new entry on the list: AI tools and agents that hold credentials and act on them.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company, and these are the controls we check first when we review a cloud account. This post sets out how many organizations were affected by AI-related incidents this year, with sources, then covers the common mistakes and how to prevent each one. We have not run a survey of our own, so every percentage below belongs to the source linked next to it.

<figure class="diagram">
  <img src="/images/prevent-bad-actors-breaking-cloud-account-application/diagram.png" alt="Diagram of cloud account takeover. Common ways in: a leaked access key from code, CI logs or container images; a phished or reused login without MFA on admins or root; and over-permitted automation such as CI jobs, bots and AI agents. What limits the damage: identity with roles instead of keys, MFA and least privilege; guardrails with organization policies that block the worst actions; detection with audit logs and alerts on root use and new keys; and recovery with backups the attacker cannot delete. Prove it with a quarterly drill that revokes a leaked key, restores from backup and times both." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Assume one credential will leak, then limit what it can do and how fast you notice.</figcaption>
</figure>

## How many companies were affected by AI this year

"Affected by AI" means different things in different surveys, so the numbers range from about one in five to nearly nine in ten. Here is each one with what it measures:

| Source (2026) | Figure | What it measures |
|---|---|---|
| [IBM Cost of a Data Breach](https://www.ibm.com/reports/data-breach), as covered by [Help Net Security](https://www.helpnetsecurity.com/2026/07/30/ibm-cost-of-a-data-breach-2026/) | About 21% of organizations, up from 13% | Breach involving the organization's own AI models or applications |
| Same report, via [Kiteworks](https://www.kiteworks.com/cybersecurity-risk-management/ibm-2026-breach-report-ai-governance/) | 92% of those organizations lacked proper AI access controls | Among organizations that had an AI-related breach |
| [AvePoint State of AI 2026](https://www.avepoint.com/blog/strategy-blog/the-state-of-ai-2026-security-insights-cisos-need-to-know) | About 89.5% | Any generative-AI-related breach in the past 12 months, a vendor survey of 750 leaders |
| [Gigamon 2026 survey](https://www.globenewswire.com/news-release/2026/05/06/3288586/0/en/Gigamon-2026-Survey-AI-Now-Drives-83-Percent-of-Breaches-as-Attackers-Outpace-Defenders.html) | 83% | Share of reported breaches where AI is involved, not a share of organizations |

The number we would quote is the first one: **about 21%, roughly one in five organizations, reported a breach involving their own AI models or applications**, per IBM's 2026 report. It is the narrowest definition and the most conservative. The broader surveys are vendor-run and count more kinds of incident, so treat them as a sign of direction, not a rate you can compare year to year. We read IBM's figures through coverage of the report, so check the report itself before you cite them.

The same coverage reports that across all organizations surveyed, only about 40% used access controls on AI models and data. That matches what we see: the AI tool gets credentials, and nobody applies to it the controls the rest of the account already has.

The cloud side is older and better measured. Google's [Cloud Threat Horizons Report for H1 2026](https://cloud.google.com/security/report/resources/cloud-threat-horizons-report-h1-2026) reports that stolen human and non-human identities were the initial access in 21% of the cases it examined, and sources disagree on how large misconfiguration's share is, so read the report before quoting a number. The consistent finding across them is that identity weaknesses, not exotic exploits, are how most intruders get in.

## The common mistakes, and how to prevent each one

### 1. Long-lived access keys in code, CI and images

A static key works from anywhere until someone revokes it. A [Cloud Security Alliance briefing](https://labs.cloudsecurityalliance.org/research/alt-ciso-briefing-2026-11-27/) describes a university experiment in which decoy AWS keys planted in public container images were used within a median of 51 seconds. That is a single experiment, but it matches what every team that has leaked a key tells us: automated scanners find it before you do.

**Prevent it:** use roles and short-lived credentials. For GitHub Actions, trust the workflow through OIDC and let it assume a role, so there is no key to leak:

```json
{
  "Effect": "Allow",
  "Principal": { "Federated": "arn:aws:iam::111122223333:oidc-provider/token.actions.githubusercontent.com" },
  "Action": "sts:AssumeRoleWithWebIdentity",
  "Condition": {
    "StringEquals": { "token.actions.githubusercontent.com:aud": "sts.amazonaws.com" },
    "StringLike": { "token.actions.githubusercontent.com:sub": "repo:your-org/your-repo:ref:refs/heads/main" }
  }
}
```

Turn on secret scanning with push protection in your repositories, and rotate or delete any key older than your policy allows. For anything that still needs a key, store it in a secrets manager, never in an image or a variable file.

### 2. Root and admin accounts without MFA

The root user can do anything and cannot be limited by IAM policies. Give it a hardware key or passkey, remove its access keys, and lock it away for the few tasks that need it. For people, use single sign-on with MFA and give admin rights just in time instead of standing.

**Prevent it:** an organization policy that denies the root user's day-to-day actions, plus an alert when root signs in (see mistake 6).

### 3. Admin permissions for everything

When a CI role, a script or an AI agent holds `AdministratorAccess`, the compromise of any one of them is a compromise of the account. This is the most common finding in the reviews we run.

**Prevent it:** start each role from the actions it needs, use an access analyzer to find permissions that were granted and never used, and set permission boundaries for roles that teams create themselves. Separate production into its own account so a stolen development credential cannot reach it.

### 4. No guardrails above the account

Account-level permissions can be changed by anyone with enough access, including an attacker. Organization-level policies cannot be overridden from inside the account. A small service control policy blocks the actions you never want, whoever asks:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "ProtectLogging",
      "Effect": "Deny",
      "Action": ["cloudtrail:StopLogging", "cloudtrail:DeleteTrail", "guardduty:DeleteDetector", "organizations:LeaveOrganization"],
      "Resource": "*"
    },
    {
      "Sid": "NoRootUse",
      "Effect": "Deny",
      "Action": "*",
      "Resource": "*",
      "Condition": { "StringLike": { "aws:PrincipalArn": "arn:aws:iam::*:root" } }
    }
  ]
}
```

Apply it to workload accounts, test it in a sandbox account first, and keep a documented break-glass path for the rare legitimate need.

### 5. Public storage and open ports

Public buckets, public snapshots and databases open to `0.0.0.0/0` are still common. Block them once, for the whole account:

```bash
aws s3control put-public-access-block --account-id 111122223333 \
  --public-access-block-configuration \
  BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
```

Keep databases in private subnets, reach servers through a session manager instead of open SSH, and add a policy check to your pipeline so a security group open to the world fails the build.

### 6. Logs nobody watches

Turn on an organization-wide audit trail that workload accounts cannot delete, enable threat detection, and write alerts for the few events that almost always mean trouble: root sign-in, a new access key, a disabled trail and a new admin policy. An EventBridge rule for root console sign-in uses this pattern:

```json
{
  "detail-type": ["AWS Console Sign In via CloudTrail"],
  "detail": { "userIdentity": { "type": ["Root"] } }
}
```

Send the alert to a channel someone reads, and write down who acts on it and how fast.

### 7. Trusting the supply chain and the pipeline

An attacker who can change your build can ship code with your credentials. Protect the main branch, require review, pin third-party CI actions to a commit SHA, and deploy images by digest, as we describe in [immutable image tags](/immutable-image-tags-git-sha). Deploying from Git, as in [GitOps with Argo CD](/gitops-argocd-zero-drift), also gives you an audit trail of every change.

### 8. Giving AI tools and agents the keys

This is the newest mistake and, per IBM's numbers above, a common one. An AI agent with broad credentials turns a prompt injection or a bad tool call into a cloud incident. Employees pasting data into unapproved AI tools, which IBM's coverage calls shadow AI, is the data-side version of the same problem.

**Prevent it:** give every agent its own identity with the minimum permissions and read-only access by default, as in [read-only AI SRE agents](/ai-sre-agents-read-only-kubernetes). Run agent code in a sandbox with default-deny egress ([sandboxing AI agents](/sandboxing-ai-agents-kubernetes)), route tool access through a gateway that logs and limits it ([MCP gateway](/mcp-gateway-kubernetes)), and put guardrails and budgets on model access ([LiteLLM gateway](/litellm-ai-gateway-guardrails-cost-control)). For staff, the basics are in [AI best practices on a work computer](/work-computer-ai-best-practices).

### 9. Backups the attacker can delete

If backups live in the account that gets compromised, the attacker deletes them first. Copy them to a separate account, enable object lock or a backup vault lock so they cannot be removed for a set period, and restore from them on a schedule. A backup you have never restored is a hope, not a control.

## A ten-question self-check

Answer yes or no for your own company:

1. Does every human admin and the root user use MFA, ideally a hardware key or passkey?
2. Are there zero long-lived access keys in CI?
3. Does any role or agent still hold full administrator access?
4. Do organization-level policies protect logging and block root use?
5. Is public access to storage blocked for the whole account?
6. Would you be alerted within minutes if the root user signed in?
7. Is secret scanning with push protection on in every repository?
8. Does every AI agent have its own limited identity and an audit log?
9. Are backups stored in another account with deletion locked?
10. Have you timed a key revocation and a restore in the last quarter?

Fewer than eight yes answers means the account is relying on nobody making a mistake.

## What we'd do differently

If a team asked us to harden an account this week, we would not start with a new security product. We would do the first four items: MFA on root and admins, roles instead of keys in CI, a small set of organization policies, and an alert on root sign-in. They cost little and remove the paths that attackers use most. Then we would run the drill: revoke a test key, restore a database from the locked backup, and write down how long each took. The drill tells you more about your readiness than any checklist, including ours.

## FAQ

**What percentage of companies were affected by AI-related security incidents in 2026?**
It depends on the definition. IBM's 2026 report, as covered by the press, puts breaches involving an organization's own AI models or applications at about 21%, while vendor surveys that count any generative-AI-related incident report figures near 90%. We would quote the IBM figure and name what it measures.

**What is the most common way attackers break into a cloud account?**
Stolen or leaked identities: access keys in code or images, logins without MFA, and automation or agents with excessive permissions. Google's 2026 threat report puts stolen identities at 21% of the cases it examined, and sources disagree on the exact shares of other causes.

**How do I stop leaked cloud keys from being abused?**
Stop issuing long-lived keys. Use roles and short-lived credentials, enable secret scanning with push protection, delete old keys, and alert on any new key creation so an unexpected one gets investigated within minutes.

**How do I protect my cloud account from AI agents?**
Give each agent its own identity with the least privileges it needs, read-only by default. Sandbox the code it runs, route tool access through a logged gateway, set budgets and guardrails, and keep sensitive actions behind human approval.

**What should I do first if I suspect my cloud account is compromised?**
Revoke the suspected credentials, review the audit log for new users, keys and roles, restrict the account with an organization policy, and restore from backups stored in a separate account if data was deleted. Rehearse this beforehand so the first time is not during an incident.

**Who helps US companies secure their cloud accounts and AI workloads?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador, and we review cloud accounts, harden identity and guardrails, and secure the AI agents and gateways that run on them.

If you want one place to start, run the ten-question check above this week and fix the first no.
