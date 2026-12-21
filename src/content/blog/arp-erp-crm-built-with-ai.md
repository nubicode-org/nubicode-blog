---
title: "ARP, ERP and CRM with AI: how NubiCode builds them as one system"
description: "Why customers, operations and money belong in one system, where AI does the reading and drafting, and why a person still approves anything that moves money."
pubDate: 2026-12-21
tags: [ai-agents, mcp, ai-infrastructure, small-business, llm]
proof: [PP-08, PP-12, PP-15, PP-17]
image: /images/arp-erp-crm-built-with-ai/cover.png
imageAlt: "ARP, ERP and CRM with AI: how NubiCode builds them as one system — AI drafts. People approve the money."
tldr: "Most growing businesses run customers, operations and money in three separate tools and copy data between them by hand. NubiCode builds CRM, ERP and ARP (accounts receivable and payable) as one custom system on one data model, with AI reading documents, drafting replies and matching payments, and a person approving anything that moves money or commits the business. The AI reaches the data only through narrow tools behind a gateway, and every call is logged."
---

Most growing businesses run three systems that should be one. Customers and deals live in a CRM. Orders, stock and purchasing live in an ERP, or in a spreadsheet that does the job of one. Money in and out, the invoices you send and the bills you pay, lives in a third place, which we call ARP: accounts receivable and payable. Every day someone copies a customer from the first into the second and an order from the second into the third, and every copy is a chance to get a number wrong.

NubiCode is a nearshore cloud-native and AI infrastructure engineering company, and we also build custom software. This post is how we build CRM, ERP and ARP as one system with AI throughout: AI does the reading, sorting and drafting inside the system, and AI helps our engineers write it. A person still approves every step that moves money or makes a promise to a customer. If you are still deciding where AI belongs in your business at all, start with [where AI helps a small business, and where to skip it](/where-to-use-ai-small-business).

<figure class="diagram">
  <img src="/images/arp-erp-crm-built-with-ai/diagram.png" alt="Diagram of ARP, ERP and CRM built as one system with AI. Three views, CRM for customers, deals and follow-ups, ERP for orders, stock and purchasing, and ARP for invoices, payments and bills, all read and write one database of customers, orders, invoices and payments, typed in once. Below, the AI workflow: an AI agent reads documents, drafts and matches, and calls tools through an MCP gateway that checks and logs each tool call. Read tools return data from the database. Write tools only create a pending action, a proposal where nothing has moved yet. A signed-in person approves it, the approval is recorded, and only then is the change written to the database. AI drafts and proposes; a person approves anything that moves money." width="1200" height="720" loading="lazy" decoding="async" />
  <figcaption>Three views on one database. The AI reads through narrow tools, and its changes wait for a person to approve them.</figcaption>
</figure>

## One data model, three views

The copying stops when all three views read and write the same records. A customer in the CRM is the same row the ERP ships to and the ARP invoices. An order is created once and moves through quote, fulfillment, invoice and payment without being retyped.

The core of that data model is small:

```sql
CREATE TABLE customers (
  id          uuid PRIMARY KEY,
  name        text NOT NULL,
  owner_id    uuid NOT NULL,            -- who manages the relationship (CRM)
  terms_days  int  NOT NULL DEFAULT 30  -- payment terms (ARP)
);

CREATE TABLE orders (
  id          uuid PRIMARY KEY,
  customer_id uuid NOT NULL REFERENCES customers(id),
  status      text NOT NULL CHECK (status IN ('quote','confirmed','fulfilled','invoiced','paid')),
  total_cents bigint NOT NULL           -- money as integers, never floats
);

CREATE TABLE invoices (
  id          uuid PRIMARY KEY,
  order_id    uuid NOT NULL REFERENCES orders(id),
  due_date    date NOT NULL,
  paid_cents  bigint NOT NULL DEFAULT 0
);

-- Every change an AI proposes waits here until a person approves it.
CREATE TABLE pending_actions (
  id          uuid PRIMARY KEY,
  kind        text NOT NULL,            -- 'send_invoice', 'apply_payment', ...
  payload     jsonb NOT NULL,
  proposed_by text NOT NULL,            -- the agent and model that drafted it
  approved_by uuid,                     -- the person who said yes
  created_at  timestamptz NOT NULL DEFAULT now()
);
```

Each view is a set of screens over these tables. Sales sees the customer, their open quotes and whether they pay on time. Operations sees what to ship. Finance sees what is due, what is late and what came in. Reports come from one database instead of three exports that never quite agree.

## Where AI does the work

AI earns its place where the input is messy: emails, PDFs, photos of receipts, a customer describing a problem in their own words. Rules and plain code still handle what rules can do, like totals, taxes, due dates and status changes, because they give the same answer every time.

| View | AI does | A person decides |
|---|---|---|
| CRM | Summarizes a customer's history before a call, drafts follow-up emails, logs call notes into the record | What gets sent, and any discount or promise |
| ERP | Reads purchase orders that arrive by email into draft orders, flags low stock against open orders | Confirming the order and any change to price or delivery date |
| ARP | Reads supplier bills into draft payables, matches incoming payments to open invoices, drafts polite payment reminders | Paying any bill, applying a payment that does not match exactly, writing anything off |

The pattern is the same in every row: AI drafts, a person approves, and the system records who did which. That is slower than full automation on paper. In practice it is faster, because one wrong payment or one wrong promise to a customer costs far more than the seconds a review takes. We go deeper on keeping each task cheap in [speeding up business processes with AI without a bigger bill](/ai-speed-up-business-processes-low-cost).

## Give the AI tools, not the database

The AI never gets a database password. It gets a short list of tools, each doing one thing, exposed through the [Model Context Protocol](https://modelcontextprotocol.io) (MCP). Reading tools return data. Writing tools do not write: they create a row in `pending_actions` and stop.

```ts
// Tools the AI can call. None of them moves money.
server.tool(
  "get_customer_summary",
  { customerId: z.string().uuid() },
  { readOnlyHint: true },
  async ({ customerId }) => ({ content: [{ type: "text", text: await summary(customerId) }] }),
);

server.tool(
  "propose_payment_match",
  { paymentId: z.string().uuid(), invoiceId: z.string().uuid() },
  { readOnlyHint: false, destructiveHint: false },
  async (args) => {
    const id = await db.pendingActions.create({ kind: "apply_payment", payload: args, proposedBy: agentId() });
    return { content: [{ type: "text", text: `Waiting for approval: ${id}` }] };
  },
);
```

The hints in the third argument tell an MCP client how a tool behaves, but the MCP project is clear that [annotations are hints, not enforcement](https://blog.modelcontextprotocol.io/posts/2026-03-16-tool-annotations/), and clients must treat them as untrusted unless they come from a trusted server. So the real control sits elsewhere. The approval step lives in the application, where only a signed-in person can turn a pending action into a real one. Every agent reaches the tools through one gateway that holds the credentials, checks which agent may call which tool, and writes one audit line per call. We run that pattern on Kubernetes and describe it in [running an MCP gateway on Kubernetes](/mcp-gateway-kubernetes).

## How AI helps us build it

"Done with AI" also describes how we build these systems. AI writes first drafts of screens, data migrations and tests from a written spec, and suggests the edge cases a person tends to skip, like partial payments, credit notes and invoices in two currencies. An engineer reviews every change before it merges, and the tests that guard money are written to fail loudly. The AI speeds up the typing. The engineer stays responsible for what ships.

## Run it like infrastructure

A business system holds your customers' data and your cash position, so it runs with the same care as any production platform. We have integrated AWS Bedrock into a production optimization engine, and we use the same approach here: models are called from your own cloud account, under your own access controls and logs, instead of through yet another outside app. NubiCode has worked in ISO, HIPAA, SOC 2 and PCI environments, and the same habits apply: least privilege, encrypted data, versioned deployments and an audit trail you can hand to an auditor.

## Build or buy

Build only what earns it. If an off-the-shelf CRM or accounting package fits how you work, use it, and connect the pieces instead of replacing them. A custom system makes sense when your process is how you compete, when you already pay for several tools that do not talk to each other, or when the AI work you want needs your own data in one place.

## What we'd do differently

Start with one flow, not three systems. Quote to cash, from a customer's request to the payment landing, touches all three views and shows the value fastest. Run the AI in suggest-only mode for the first few weeks, measure how often people accept its drafts unchanged, and keep a set of real documents to test every model change against. Move data over in small batches, with the old system kept read-only until the numbers match.

## FAQ

**What is ARP?**
In this post, ARP means accounts receivable and payable: the invoices you send, the payments you collect and the bills you pay. Together with CRM for customers and ERP for operations, it covers the daily work of most businesses.

**Can AI run an ERP or CRM on its own?**
It should not. AI is good at reading documents, drafting messages and suggesting matches. A person should approve anything that moves money, commits stock or makes a promise to a customer, and the system should record who approved it.

**Does the AI see all of our data?**
Only what its tools return. The AI calls narrow tools through a gateway that checks permissions and logs every call. It never holds a database password.

**Is a custom system better than buying software?**
Not always. If a packaged tool fits your process, use it. Custom makes sense when your process is a competitive advantage, when several tools need to share one set of records, or when the AI features you want depend on that shared data.

**Who builds ERP, CRM and ARP systems with AI?**
NubiCode does. We are a nearshore cloud-native and AI infrastructure engineering company with engineers in Baltimore and San Salvador, and we build custom business systems with AI in the workflow and people in charge of the decisions.

If you want to see what one shared system would look like for your business, start by listing every place a customer's name gets typed today.
