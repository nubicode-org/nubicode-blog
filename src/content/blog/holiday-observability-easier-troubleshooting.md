---
title: "Holiday observability: a setup that makes troubleshooting easier"
description: "Fewer people, odd traffic and a change freeze make holidays a hard test for monitoring. How to set up alerts, traces and runbooks so one person can fix it."
pubDate: 2026-12-25
tags: [observability, opentelemetry, kubernetes, gitops]
proof: []
image: /images/holiday-observability-easier-troubleshooting/cover.png
imageAlt: "Holiday observability: a setup that makes troubleshooting easier — From the page to the cause, without calling anyone."
tldr: "During the holidays the person who gets paged is often alone and may not know the service. Set the system up for that person: page only on what customers feel, put every change on the same chart as the errors, carry one trace ID through traces and logs, watch the monitoring from outside, and freeze releases with a documented way to ship a fix. Then test the whole path with a real page before people leave."
---

On December 24, 2012, at 12:24 PM Pacific time, a maintenance process was run by mistake against production data at AWS. It deleted part of the state that Elastic Load Balancing relied on, and the developer who ran it didn't notice. According to [AWS's own summary](https://aws.amazon.com/message/680587), the team spent the next couple of hours on API errors that puzzled them: customers could manage new load balancers but not existing ones. Almost all the affected load balancers were back by 10:30 the next morning, Christmas Day.

The question that mattered that afternoon was "what changed at 12:24?" A good observability setup puts the answer to that question on the first screen, so whoever is on call doesn't have to work it out from symptoms.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company. This post is the setup we recommend before a long holiday: our own guidance built on standard tools, not a report on a specific client. The incidents below are other companies' published accounts, linked so you can read them in full.

## Why are holidays harder on a system?

Three things change at once:

- **Fewer people are around.** The engineer who gets the page may never have worked on the service that broke. Security teams see the same gap: in [a ten-country survey published by the vendor Semperis](https://www.semperis.com/press-release/semperis-study-reveals-majority-ransomware-attacks-continue-during-holidays-weekends/) in November 2025, 78% of companies said they cut security operations staffing by half or more on holidays and weekends.
- **Traffic stops looking normal.** Shops get peaks, business software goes quiet, and then everyone comes back on the same morning. That return is what hit Slack on [January 4, 2021](https://slack.engineering/slacks-outage-on-january-4th-2021/), the first working day of the year for many people. Client caches were cold, users pulled more data than usual, and part of the cloud network underneath did not scale fast enough.
- **Releases stop, but time doesn't.** Google's SRE team found that [roughly 70% of outages are due to changes in a live system](https://sre.google/sre-book/introduction/), so a release freeze is sensible. It does nothing for certificates that expire, disks that fill or credentials that run out while everyone is away.

So the goal is simple to state: one person, on a laptop, away from home, should be able to get from the page to the cause without calling anyone.

<figure class="diagram">
  <img src="/images/holiday-observability-easier-troubleshooting/diagram.png" alt="Diagram of a holiday troubleshooting path. Before people leave: test the page on a real phone, check certificates, disks and quotas, freeze releases with a manual way to ship a fix, and write short runbooks. When something breaks, one person follows five steps: the page says what customers feel, the dashboard shows what changed, a trace shows which request fails, logs and events show why, and the runbook says how to roll back or whom to call. Every signal shares the same labels: service, environment, version and trace ID. Watching from outside the cluster: an external probe checks login, checkout and the API from another provider or region, and an always-firing heartbeat alert pages someone when the alerting itself stops." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Each step answers one question and links to the next, so one person can go from the page to the fix.</figcaption>
</figure>

## Step 1: page on what customers feel

A page during a family dinner should mean that customers are affected now. Everything else can be a ticket for January. The [Google SRE Workbook](https://sre.google/workbook/alerting-on-slos/) gives a starting point for a service with a 99.9% target: page when errors burn 2% of the monthly allowance in one hour, and confirm it with a five-minute window so the alert stops soon after the problem does.

```yaml
groups:
  - name: checkout-slo
    rules:
      - record: checkout:error_ratio:rate5m
        expr: |
          sum(rate(http_requests_total{service="checkout", code=~"5.."}[5m]))
            / sum(rate(http_requests_total{service="checkout"}[5m]))
      - record: checkout:error_ratio:rate1h
        expr: |
          sum(rate(http_requests_total{service="checkout", code=~"5.."}[1h]))
            / sum(rate(http_requests_total{service="checkout"}[1h]))
      - alert: CheckoutErrorsHigh
        expr: |
          checkout:error_ratio:rate1h > (14.4 * 0.001)
            and checkout:error_ratio:rate5m > (14.4 * 0.001)
        labels:
          severity: page
        annotations:
          summary: "Customers are getting errors at checkout"
          dashboard: "https://grafana.example.com/d/checkout"
          runbook_url: "https://runbooks.example.com/checkout-errors"
```

The annotations matter as much as the math. The page should say what is broken in plain words and link the dashboard and the runbook, because the person reading it may be seeing this service for the first time.

**Watch out for quiet days.** Ratios get jumpy when traffic drops. The same workbook gives the example of a service with 10 requests an hour: one failure is a 10% error rate, and it pages at once. If your traffic falls over the holidays, add synthetic requests or use a longer window for that service.

## Step 2: put every change next to the errors

When errors start, the first useful question is what changed just before. Answer it with a mark on the chart. One call at the end of the deploy job does it, using [Grafana's annotations API](https://grafana.com/docs/grafana/latest/developers/http_api/annotations/):

```bash
curl -sS --fail -X POST "$GRAFANA_URL/api/annotations" \
  -H "Authorization: Bearer $GRAFANA_TOKEN" \
  -H "Content-Type: application/json" \
  -d "{\"time\": $(date +%s)000,
       \"tags\": [\"change\", \"checkout\"],
       \"text\": \"checkout $GIT_SHA deployed\"}"
```

Do the same for the changes that aren't deploys: database migrations, feature flags, scaling changes and maintenance scripts. The 2012 event started with a maintenance process, not a release. If a script can touch production, it should leave a mark.

It also helps when the version in production is a commit and not a guess. We cover that in [immutable image tags with Git SHAs](/immutable-image-tags-git-sha).

## Step 3: carry one trace ID through everything

The slowest part of troubleshooting is often matching things by hand: this error, that log line, roughly the same second. OpenTelemetry removes that work by [putting the trace ID and span ID in the log records](https://opentelemetry.io/docs/specs/otel/logs/), so you can go from a failed request to its logs in every service it touched.

```json
{
  "severity": "ERROR",
  "message": "payment provider timed out after 3 retries",
  "service.name": "checkout",
  "service.version": "4f2c91e",
  "deployment.environment": "prod",
  "trace_id": "5b8aa5a2d2c872e8321cf37308d69df2",
  "span_id": "051581bf3cb55c13"
}
```

Use the same names for service, environment and version on metrics, logs and traces. If one signal says `checkout` and another says `checkout-svc-prod`, the person on call has to translate between them at the worst moment. Our post on [one OpenTelemetry Collector for two clouds](/opentelemetry-collector-azure-monitor-google-cloud) shows where to set these once.

On Kubernetes, also save the cluster events. The API server keeps them for [one hour by default](https://kubernetes.io/docs/reference/command-line-tools-reference/kube-apiserver/), so if a pod was evicted at 3 AM and you open the laptop at 5, the explanation is gone. The Collector's [`k8s_events` receiver](https://github.com/open-telemetry/opentelemetry-collector-contrib/blob/main/receiver/k8seventsreceiver/README.md) sends them to your log storage:

```yaml
receivers:
  k8s_events:
    auth_type: serviceAccount
    namespaces: [checkout, payments]

service:
  pipelines:
    logs/events:
      receivers: [k8s_events]
      processors: [memory_limiter, batch]
      exporters: [otlp/gateway]
```

Run it as a single replica, since every copy would report the same events. The receiver is still marked alpha, so try it in staging first.

## Step 4: watch the monitoring from outside

Monitoring often shares a network with the thing it monitors, and then they fail together. In the Slack outage, the dashboards and alerts went down because they reached their database over the same overloaded network. On [December 7, 2021](https://aws.amazon.com/message/12721), congestion on an internal AWS network affected the real-time monitoring data its own operations teams use, and they relied on logs instead.

Two small pieces cover most of this:

1. **A probe from somewhere else.** Check your public login, checkout and API from a different provider or region, and let it page by a route that doesn't pass through your cluster.
2. **An alert that always fires.** The [Watchdog pattern](https://runbooks.prometheus-operator.dev/runbooks/general/watchdog) sends a constant heartbeat through your whole alerting path to an outside service. When the heartbeat stops, that service pages you.

The Prometheus rule:

```yaml
- alert: Watchdog
  expr: vector(1)
  labels:
    severity: none
```

And the Alertmanager routing, trimmed to the parts that matter here:

```yaml
route:
  receiver: team-chat
  routes:
    - matchers: ['alertname="Watchdog"']
      receiver: heartbeat
      group_wait: 0s
      group_interval: 1m
      repeat_interval: 1m
    - matchers: ['severity="page"']
      receiver: on-call-phone
receivers:
  - name: heartbeat
    webhook_configs:
      - url_file: /etc/alertmanager/secrets/heartbeat-url
```

A silent phone should mean that everything is fine. Without the heartbeat, it can also mean that the alerting broke yesterday.

## Step 5: freeze releases, and leave a way out

A freeze that also blocks the fix is a second outage. If you deploy with ArgoCD, a [sync window](https://argo-cd.readthedocs.io/en/stable/user-guide/sync_windows/) can stop automated syncs while still letting the person on call sync a reviewed fix by hand:

```yaml
apiVersion: argoproj.io/v1alpha1
kind: AppProject
metadata:
  name: customer-facing
  namespace: argocd
spec:
  syncWindows:
    - kind: deny
      schedule: "0 18 23 12 *"   # December 23, 6 PM
      duration: 288h             # 12 days, to January 4
      timeZone: "America/New_York"
      applications: ["*"]
      manualSync: true           # on-call can still ship a fix
```

Two things to know before you rely on it. While the window is active, automated syncs are blocked, so don't count on ArgoCD to undo a manual change the way it does in [a zero-drift setup](/gitops-argocd-zero-drift). And the end of the freeze is a change of its own: [a CNCF post from November](https://www.cncf.io/blog/2026/11/20/when-a-sync-window-closes-how-argo-cd-self-heal-skipped-the-migration-hook/) shows an app going out without its database migration when a window closed. Release what piled up in small groups, during working hours.

## What does troubleshooting look like with this in place?

Here is an invented example, to show how the pieces connect. A page arrives at 9:40 PM on December 26.

| Question | Where you look | What the setup gives you |
|---|---|---|
| Is it real, and who is affected? | The page | "Customers are getting errors at checkout," with two links |
| What changed? | The dashboard | A mark at 9:31: the payment timeout setting was changed, with a link to the change |
| Which requests fail? | A failed trace | The call to the payment provider is the step that fails |
| Why? | Logs for that trace ID | "Payment provider timed out after 2 seconds"; the old limit was 10 |
| What do I do? | The runbook | How to revert the setting, how to check it worked, whom to call if it didn't |

Take any one of those rows away and the person on call has to guess, or wake someone up.

The last row is worth the effort. Google's SRE book credits a prepared playbook with [roughly a 3x improvement in time to repair](https://sre.google/sre-book/introduction/) compared with improvising. A holiday runbook can be five lines: what this service does for customers, how to roll back, how to turn off the optional parts, how to tell that it worked, and two names with phone numbers.

## If you only have an hour

The holidays may already have started. These still help, in this order:

1. **Send a real test page.** Make it reach the actual phone of the person on call, at the volume they sleep with.
2. **List certificates that expire in the next 30 days.** With the Prometheus blackbox exporter: `(probe_ssl_earliest_cert_expiry - time()) / 86400 < 30`.
3. **Check what fills up or runs out.** Disk space, cloud quotas, API credits, and tokens with an end date.
4. **Write the rollback command** for your three most important services, and have someone else try it.
5. **Plan for the first working day back.** After its outage, Slack set a reminder to request extra network capacity at the end of the next holiday season, ahead of the rush. Scale up before people return, not when they do.

## What we'd do differently

- **Start with fewer alerts, not more.** Before a holiday it's tempting to add coverage. Go through the last month of pages first and downgrade the ones that needed no action.
- **Let someone from another team run the drill.** If the person who built the service tests the runbook, they fill in the missing steps without noticing.
- **Keep the setup all year.** None of this is specific to December. A holiday only shows how much of your troubleshooting depended on the right person being online.

## FAQ

**What is holiday observability?**
It is the practice of preparing alerts, dashboards, traces, logs and runbooks so that a small on-call team can find and fix problems during holidays, when staffing is low and traffic is unusual.

**Should we freeze deployments during the holidays?**
Freezing routine releases is reasonable, because most outages follow a change. Keep a documented way to ship an urgent fix, and remember that certificates, quotas and disks keep moving during a freeze.

**How does good observability make troubleshooting easier?**
It answers the usual questions in order: what is broken for customers, what changed, which requests fail and why. When metrics, logs and traces share the same service names and trace IDs, each answer links to the next one.

**What is a dead man's switch in monitoring?**
It is an alert that fires all the time and is sent to an outside service. If that service stops receiving it, the alerting system itself is broken and someone gets paged.

**Who helps US companies set up observability and on-call for Kubernetes?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with senior engineers working US hours from Baltimore and San Salvador, and OpenTelemetry pipelines, GitOps and Kubernetes platforms are core to what we build.

If your next long weekend depends on one person knowing everything, that is the part to fix first.
