#!/usr/bin/env node
// Renders every post's LinkedIn/OG cover (1200×627) and in-article diagram (PNG, 2x)
// into public/images/<slug>/. Hand-drawn vector diagrams in DESIGN.md tokens — no generated imagery.
// PNG, not SVG: LinkedIn, RSS readers and email clients don't render SVG.
//
// Usage: node scripts/render-images.mjs [slug ...]   (needs Google Chrome + network for Inter)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = join(root, "node_modules", ".cache", "render-images");
mkdirSync(tmp, { recursive: true });
const CHROME = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LOGO = `file://${join(root, "public/logos/NubiCode responsive-03.png")}`;

// DESIGN.md tokens
const T = {
  bg: "#F0F2F7", ink: "#1A1A2E", ink2: "#3A3A5E", ink3: "#9CA3AF",
  accent: "#4768F2", accent2: "#6B8EFF", accent3: "#7B5CF5",
  accentLight: "rgba(71,104,242,.12)", surface2: "#E8ECF8", line: "#D5D9E8",
};

const head = `<meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=block" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}html,body{background:${T.bg};font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:${T.ink};overflow:hidden}
svg text{font-family:Inter,-apple-system,sans-serif}</style>`;

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// ---------- diagram primitives (SVG) ----------
function node(x, y, w, h, title, sub = [], v = "default") {
  const styles = {
    default: { fill: "rgba(255,255,255,.78)", stroke: T.line, dash: "", t: T.ink, s: T.ink2 },
    accent: { fill: "#E4E9FD", stroke: T.accent, dash: "", t: T.accent, s: T.ink2 },
    code: { fill: T.ink, stroke: T.ink, dash: "", t: "#FFFFFF", s: "#C9CEE3" },
    muted: { fill: "rgba(255,255,255,.35)", stroke: T.ink3, dash: "6 5", t: T.ink2, s: T.ink3 },
  }[v];
  const lines = Array.isArray(sub) ? sub : [sub];
  const lh = 18, total = 22 + lines.length * lh;
  let ty = y + h / 2 - total / 2 + 16;
  const mono = v === "code" ? ` font-family="ui-monospace,SFMono-Regular,Menlo,monospace"` : "";
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="16" fill="${styles.fill}" stroke="${styles.stroke}" stroke-width="${v === "accent" ? 2 : 1.25}" ${styles.dash ? `stroke-dasharray="${styles.dash}"` : ""} filter="${v === "muted" ? "" : "url(#sh)"}"/>`;
  out += `<text x="${x + w / 2}" y="${ty}" text-anchor="middle" font-size="17" font-weight="700" fill="${styles.t}"${mono}>${esc(title)}</text>`;
  lines.forEach((l, i) => (out += `<text x="${x + w / 2}" y="${ty + 22 + i * lh}" text-anchor="middle" font-size="13.5" fill="${styles.s}"${mono}>${esc(l)}</text>`));
  return out;
}
function group(x, y, w, h, label, dashed = true) {
  return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="20" fill="rgba(255,255,255,.28)" stroke="${T.accent2}" stroke-opacity=".55" stroke-width="1.25" ${dashed ? 'stroke-dasharray="7 6"' : ""}/>
  <text x="${x + 18}" y="${y + 24}" font-size="11.5" font-weight="700" letter-spacing=".08em" fill="${T.accent}">${esc(label.toUpperCase())}</text>`;
}
function tag(cx, cy, text, color = T.accent) {
  const w = text.length * 6.9 + 22;
  return `<rect x="${cx - w / 2}" y="${cy - 12}" width="${w}" height="24" rx="12" fill="${T.bg}" stroke="${color === T.accent ? "rgba(71,104,242,.35)" : T.line}"/>
  <text x="${cx}" y="${cy + 4.5}" text-anchor="middle" font-size="12" font-weight="600" fill="${color}">${esc(text)}</text>`;
}
function arrow(pts, { label, at = 0.5, dashed = false, color = T.accent, blocked = false, lx, ly } = {}) {
  const d = pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join(" ");
  let out = `<path d="${d}" fill="none" stroke="${color}" stroke-width="2" ${dashed ? 'stroke-dasharray="6 5"' : ""} stroke-linejoin="round" marker-end="url(#${blocked ? "none" : color === T.accent ? "ah" : "ahm"})"/>`;
  if (blocked) {
    const [ex, ey] = pts[pts.length - 1];
    out += `<g stroke="${T.ink2}" stroke-width="3" stroke-linecap="round"><path d="M${ex - 8} ${ey - 8}L${ex + 8} ${ey + 8}M${ex + 8} ${ey - 8}L${ex - 8} ${ey + 8}"/></g>`;
  }
  if (label) {
    // label at fraction `at` along the longest segment unless lx/ly given
    let [a, b] = [pts[0], pts[1]];
    for (let i = 1; i < pts.length; i++) if (Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]) > Math.hypot(b[0] - a[0], b[1] - a[1])) [a, b] = [pts[i - 1], pts[i]];
    const cx = lx ?? a[0] + (b[0] - a[0]) * at, cy = ly ?? a[1] + (b[1] - a[1]) * at;
    out += tag(cx, cy, label, blocked ? T.ink2 : T.accent);
  }
  return out;
}
function text(x, y, s, { size = 14, weight = 400, fill = T.ink2, anchor = "start", ls = 0 } = {}) {
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}em">${esc(s)}</text>`;
}
function pill(x, y, w, n, label, sub) {
  return `<rect x="${x}" y="${y}" width="${w}" height="52" rx="26" fill="rgba(255,255,255,.78)" stroke="${T.line}" filter="url(#sh)"/>
  <circle cx="${x + 28}" cy="${y + 26}" r="15" fill="${T.accent}"/><text x="${x + 28}" y="${y + 31}" text-anchor="middle" font-size="14" font-weight="800" fill="#fff">${n}</text>
  <text x="${x + 52}" y="${y + 23}" font-size="15" font-weight="700" fill="${T.ink}">${esc(label)}</text>
  <text x="${x + 52}" y="${y + 41}" font-size="12.5" fill="${T.ink2}">${esc(sub)}</text>`;
}

const defs = () => `<defs>
    <marker id="ah" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${T.accent}"/></marker>
    <marker id="ahm" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${T.ink3}"/></marker>
    <filter id="sh" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="6" stdDeviation="9" flood-color="${T.accent}" flood-opacity=".09"/></filter>
    <radialGradient id="g1" cx="12%" cy="0%" r="60%"><stop offset="0" stop-color="${T.accent}" stop-opacity=".13"/><stop offset="1" stop-color="${T.accent}" stop-opacity="0"/></radialGradient>
    <radialGradient id="g2" cx="95%" cy="100%" r="55%"><stop offset="0" stop-color="${T.accent2}" stop-opacity=".12"/><stop offset="1" stop-color="${T.accent2}" stop-opacity="0"/></radialGradient>
  </defs>`;

function diagramPage(W, H, eyebrow, title, body) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  ${defs()}
  <rect width="${W}" height="${H}" fill="${T.bg}"/><rect width="${W}" height="${H}" fill="url(#g1)"/><rect width="${W}" height="${H}" fill="url(#g2)"/>
  ${text(60, 60, eyebrow.toUpperCase(), { size: 13, weight: 700, fill: T.accent, ls: 0.08 })}
  ${text(60, 96, title, { size: 28, weight: 800, fill: T.ink, ls: -0.02 })}
  ${body}
  <image href="${LOGO}" x="60" y="${H - 58}" height="26" width="129"/>
  ${text(W - 60, H - 38, "blog.nubicode.com", { size: 13, weight: 600, fill: T.ink3, anchor: "end" })}
</svg>`;
  return `<!doctype html><html><head>${head}</head><body>${svg}</body></html>`;
}

function coverPage({ label, title, accent, sub, chips = [], hl }) {
  // optional `hl`: a substring of the title drawn in the accent color (e.g. a headline number)
  const h1 = hl ? esc(title).replace(esc(hl), `<span style="color:${T.accent}">${esc(hl)}</span>`) : esc(title);
  return `<!doctype html><html><head>${head}<style>
  body{width:1200px;height:627px;position:relative;
    background:radial-gradient(700px 480px at 8% 0%,rgba(71,104,242,.20),transparent 62%),
      radial-gradient(640px 460px at 100% 100%,rgba(107,142,255,.20),transparent 60%),
      radial-gradient(420px 320px at 88% 6%,rgba(123,92,245,.10),transparent 60%),${T.bg}}
  .panel{position:absolute;inset:32px;border-radius:24px;background:rgba(255,255,255,.45);border:1px solid rgba(255,255,255,.5);
    box-shadow:0 8px 32px rgba(71,104,242,.08),0 2px 8px rgba(0,0,0,.04),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -1px 0 rgba(255,255,255,.1);
    padding:48px 56px 44px;display:flex;flex-direction:column;overflow:hidden}
  .panel::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(135deg,rgba(255,255,255,.4) 0%,transparent 50%,rgba(255,255,255,.1) 100%)}
  .panel>*{position:relative;z-index:1}
  .label{align-self:flex-start;font-size:15px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${T.accent};background:${T.accentLight};border-radius:50px;padding:7px 18px}
  h1{margin-top:28px;font-size:${title.length > 60 ? 60 : 66}px;line-height:1.1;font-weight:900;letter-spacing:-.02em;color:${T.ink};max-width:1000px}
  .accent{margin-top:28px;font-size:32px;font-weight:800;letter-spacing:-.02em;color:${T.accent};display:flex;align-items:center;gap:16px}
  .accent::before{content:"";width:48px;height:5px;border-radius:5px;background:linear-gradient(135deg,${T.accent},${T.accent2})}
  .chips{margin-top:34px;display:flex;flex-wrap:wrap;gap:12px;max-width:1000px}
  .chips span{font-size:19px;font-weight:600;color:${T.ink2};background:rgba(255,255,255,.7);border:1px solid ${T.line};border-radius:50px;padding:9px 18px}
  .foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}
  .foot img{height:44px;display:block}.foot span{font-size:17px;font-weight:600;color:${T.ink2}}
  </style></head><body><div class="panel">
  <div class="label">${esc(label)}</div><h1>${h1}</h1><div class="accent">${esc(accent)}</div>${chips.length ? `<div class="chips">${chips.map((c) => `<span>${esc(c)}</span>`).join("")}</div>` : ""}
  <div class="foot"><img src="${LOGO}" alt=""><span>${esc(sub)}</span></div></div></body></html>`;
}

// Instagram Story (1080×1920): cover text + the post's diagram body on one glass panel.
// Instagram draws its profile bar over the top ~250px and the reply bar over the bottom ~340px,
// so the panel bleeds into those bands but everything that must be read sits between them.
// The diagram is the same vector body as the index thumbnail (no title band, no footer), so it stays sharp.
function storyPage({ label, title, accent }, [W, H, , , body]) {
  const vb = `${-THUMB.pad} ${THUMB.top - THUMB.pad} ${W + THUMB.pad * 2} ${H - THUMB.top - THUMB.bottom + THUMB.pad * 2}`;
  return `<!doctype html><html><head>${head}<style>
  body{width:1080px;height:1920px;position:relative;
    background:radial-gradient(900px 760px at 0% 0%,rgba(71,104,242,.22),transparent 62%),
      radial-gradient(900px 760px at 100% 100%,rgba(107,142,255,.22),transparent 60%),
      radial-gradient(520px 420px at 92% 18%,rgba(123,92,245,.10),transparent 60%),${T.bg}}
  .panel{position:absolute;left:56px;right:56px;top:150px;bottom:150px;border-radius:24px;background:rgba(255,255,255,.45);border:1px solid rgba(255,255,255,.5);
    box-shadow:0 8px 32px rgba(71,104,242,.08),0 2px 8px rgba(0,0,0,.04),inset 0 1px 0 rgba(255,255,255,.7),inset 0 -1px 0 rgba(255,255,255,.1);
    padding:130px 56px 190px;display:flex;flex-direction:column;overflow:hidden}
  .panel::before{content:"";position:absolute;inset:0;border-radius:inherit;pointer-events:none;background:linear-gradient(135deg,rgba(255,255,255,.4) 0%,transparent 50%,rgba(255,255,255,.1) 100%)}
  .panel>*{position:relative;z-index:1}
  .label{align-self:flex-start;margin-left:8px;font-size:24px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${T.accent};background:${T.accentLight};border-radius:50px;padding:10px 26px}
  h1{margin:36px 8px 0;font-size:${title.length > 60 ? 70 : 78}px;line-height:1.1;font-weight:900;letter-spacing:-.02em;color:${T.ink}}
  .accent{margin:32px 8px 0;font-size:38px;line-height:1.25;font-weight:800;letter-spacing:-.02em;color:${T.accent};display:flex;align-items:flex-start;gap:18px}
  .accent::before{content:"";flex:none;width:56px;height:6px;margin-top:21px;border-radius:6px;background:linear-gradient(135deg,${T.accent},${T.accent2})}
  .diagram{margin:auto 0;padding:8px 0;border-radius:20px;background:${T.bg};border:1px solid ${T.line};box-shadow:0 8px 32px rgba(71,104,242,.10)}
  .diagram svg{display:block;width:100%;height:auto}
  .foot{margin:0 8px;display:flex;justify-content:space-between;align-items:center}
  .foot img{height:52px;display:block}.foot span{font-size:26px;font-weight:700;color:${T.ink2}}
  </style></head><body><div class="panel">
  <div class="label">${esc(label)}</div><h1>${esc(title)}</h1><div class="accent">${esc(accent)}</div>
  <div class="diagram"><svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">${defs()}${body}</svg></div>
  <div class="foot"><img src="${LOGO}" alt=""><span>Read it on blog.nubicode.com</span></div></div></body></html>`;
}

// ---------- per-post content ----------
const posts = {
  "holiday-observability-easier-troubleshooting": {
    cover: { label: "Observability", title: "Holiday observability: a setup that makes troubleshooting\u00a0easier", accent: "From the page to the cause, without calling anyone.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Holiday observability", "One person, five questions, from the page to the fix",
      [
        group(60, 130, 1080, 130, "Before people leave"),
        node(80, 165, 245, 78, "Test the page", ["on a real phone"]),
        node(342, 165, 245, 78, "Check what expires", ["certificates, disks, quotas"]),
        node(604, 165, 245, 78, "Freeze releases", ["with a way to ship a fix"]),
        node(866, 165, 245, 78, "Write the runbook", ["five lines and two names"]),
        group(60, 285, 1080, 215, "When something breaks"),
        node(80, 325, 180, 90, "Page", ["what do", "customers feel?"], "code"),
        node(297, 325, 180, 90, "Dashboard", ["what changed", "just before?"]),
        node(514, 325, 180, 90, "Trace", ["which request", "fails, and where?"]),
        node(731, 325, 180, 90, "Logs and events", ["why does", "it fail?"]),
        node(948, 325, 172, 90, "Runbook", ["roll back, or", "whom to call"], "accent"),
        arrow([[260, 370], [297, 370]]),
        arrow([[477, 370], [514, 370]]),
        arrow([[694, 370], [731, 370]]),
        arrow([[911, 370], [948, 370]]),
        node(80, 435, 1040, 48, "Same labels everywhere: service, environment, version, trace ID", [], "accent"),
        group(60, 525, 1080, 120, "Watching from outside the cluster"),
        node(80, 558, 505, 70, "External probe", ["login, checkout and API, from another provider or region"]),
        node(615, 558, 505, 70, "Heartbeat alert", ["always firing; when it stops, someone is paged"]),
      ].join("")],
    alt: "Diagram of a holiday troubleshooting path. Before people leave: test the page on a real phone, check certificates, disks and quotas, freeze releases with a manual way to ship a fix, and write short runbooks. When something breaks, one person follows five steps: the page says what customers feel, the dashboard shows what changed, a trace shows which request fails, logs and events show why, and the runbook says how to roll back or whom to call. Every signal shares the same labels: service, environment, version and trace ID. Watching from outside the cluster: an external probe checks login, checkout and the API from another provider or region, and an always-firing heartbeat alert pages someone when the alerting itself stops.",
    caption: "Each step answers one question and links to the next, so one person can go from the page to the fix.",
  },
  "arp-erp-crm-built-with-ai": {
    cover: { label: "Business systems \u00b7 AI", title: "ARP, ERP and CRM with AI: how NubiCode builds them as one\u00a0system", accent: "AI drafts. People approve the money.", chips: ["CRM: customers and deals", "ERP: orders and stock", "ARP: money in and out"], sub: "blog.nubicode.com" },
    diagram: [1200, 720, "ARP, ERP and CRM with AI", "One database, three views, and a person on every money move",
      [
        group(60, 130, 1080, 230, "Your business system"),
        node(80, 165, 320, 80, "CRM", ["customers, deals, follow-ups"]),
        node(440, 165, 320, 80, "ERP", ["orders, stock, purchasing"]),
        node(800, 165, 320, 80, "ARP", ["invoices, payments, bills"]),
        arrow([[240, 245], [240, 280]]),
        arrow([[600, 245], [600, 280]]),
        arrow([[960, 245], [960, 280]]),
        node(80, 280, 1040, 60, "One database", ["customers \u00b7 orders \u00b7 invoices \u00b7 payments, typed in once"], "accent"),
        group(60, 385, 1080, 130, "AI in the workflow"),
        node(80, 415, 230, 80, "AI agent", ["reads documents,", "drafts, matches"], "code"),
        node(350, 415, 230, 80, "MCP gateway", ["checks each tool call,", "logs it"]),
        node(620, 415, 230, 80, "Pending action", ["a proposal,", "nothing moved yet"], "muted"),
        node(890, 415, 230, 80, "Person approves", ["signed in, recorded"], "accent"),
        arrow([[310, 455], [350, 455]]),
        arrow([[580, 455], [620, 455]]),
        arrow([[850, 455], [890, 455]]),
        arrow([[465, 415], [465, 340]], { label: "read tools", dashed: true }),
        arrow([[1005, 415], [1005, 340]], { label: "approved write" }),
        node(80, 545, 1040, 56, "AI drafts and proposes. A person approves anything that moves money.", [], "code"),
      ].join("")],
    alt: "Diagram of ARP, ERP and CRM built as one system with AI. Three views, CRM for customers, deals and follow-ups, ERP for orders, stock and purchasing, and ARP for invoices, payments and bills, all read and write one database of customers, orders, invoices and payments, typed in once. Below, the AI workflow: an AI agent reads documents, drafts and matches, and calls tools through an MCP gateway that checks and logs each tool call. Read tools return data from the database. Write tools only create a pending action, a proposal where nothing has moved yet. A signed-in person approves it, the approval is recorded, and only then is the change written to the database. AI drafts and proposes; a person approves anything that moves money.",
    caption: "Three views on one database. The AI reads through narrow tools, and its changes wait for a person to approve them.",
  },
  "prevent-bad-actors-breaking-cloud-account-application": {
    cover: { label: "Cloud security", title: "Is one leaked key all it takes to break your\u00a0cloud?", accent: "Common mistakes and how to stop them.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Cloud account takeover", "Assume a key leaks. Limit what it can do.",
      [
        group(60, 130, 1080, 160, "Common ways in"),
        node(90, 165, 300, 100, "Leaked access key", ["code, CI logs, container images"]),
        node(450, 165, 300, 100, "Phished or reused login", ["no MFA on admins or root"]),
        node(810, 165, 300, 100, "Over-permitted automation", ["CI jobs, bots, AI agents"]),
        group(60, 320, 1080, 170, "What limits the damage"),
        node(80, 355, 245, 110, "Identity", ["roles not keys, MFA,", "least privilege"], "accent"),
        node(342, 355, 245, 110, "Guardrails", ["org policies block", "the worst actions"], "accent"),
        node(604, 355, 245, 110, "Detection", ["audit logs, alerts on", "root and new keys"], "accent"),
        node(866, 355, 245, 110, "Recovery", ["backups the attacker", "cannot delete"], "accent"),
        group(60, 520, 1080, 112, "Prove it"),
        node(80, 560, 1040, 56, "Quarterly drill: revoke a leaked key, restore from backup, time both", [], "code"),
      ].join("")],
    alt: "Diagram of cloud account takeover. Common ways in: a leaked access key from code, CI logs or container images; a phished or reused login without MFA on admins or root; and over-permitted automation such as CI jobs, bots and AI agents. What limits the damage: identity with roles instead of keys, MFA and least privilege; guardrails with organization policies that block the worst actions; detection with audit logs and alerts on root use and new keys; and recovery with backups the attacker cannot delete. Prove it with a quarterly drill that revokes a leaked key, restores from backup and times both.",
    caption: "Assume one credential will leak, then limit what it can do and how fast you notice.",
  },
  "kubernetes-game-server-security-low-latency-rocket-league": {
    cover: { label: "Kubernetes \u00b7 Games", title: "Secure game servers on Kubernetes without adding\u00a0ping", accent: "Rocket League as the yardstick.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Game servers on Kubernetes", "Security and low ping are separate jobs on the same path",
      [
        group(60, 130, 1080, 170, "Player path, UDP"),
        node(90, 165, 210, 100, "Player", ["game client", "UDP to IP:port"]),
        node(350, 165, 210, 100, "Edge", ["Shield, optional", "Global Accelerator"]),
        node(610, 165, 210, 100, "Game node", ["hostPort, no", "load balancer"], "accent"),
        node(870, 165, 210, 100, "GameServer pod", ["one match,", "Agones"], "code"),
        arrow([[300, 215], [350, 215]]),
        arrow([[560, 215], [610, 215]]),
        arrow([[820, 215], [870, 215]]),
        group(60, 330, 525, 270, "Security"),
        node(80, 365, 485, 64, "Dedicated node pool", ["public subnet, taints, nothing else runs there"]),
        node(80, 445, 485, 64, "Default-deny, open one UDP range", ["security group and NetworkPolicy"]),
        node(80, 525, 485, 64, "Restricted pods, short-lived tokens", ["no root, no secrets in the image, server decides"]),
        group(615, 330, 525, 270, "Low ping"),
        node(635, 365, 485, 64, "Region close to players", ["distance sets the floor on ping"]),
        node(635, 445, 485, 64, "Static CPU Manager", ["Guaranteed pods, integer CPUs, no throttling"]),
        node(635, 525, 485, 64, "Warm buffer of Ready servers", ["Fleet Autoscaler, no cold start at match time"]),
      ].join("")],
    alt: "Diagram of game servers on Kubernetes. Player path over UDP: the player's game client connects to an optional edge layer (AWS Shield and Global Accelerator), then to a game node using hostPort with no load balancer, then to a GameServer pod managed by Agones that hosts one match. Security controls: a dedicated node pool, default-deny networking that opens one UDP port range, and restricted pods with short-lived tokens where the server decides. Low-ping controls: a region close to players, the static CPU Manager with Guaranteed pods and integer CPUs, and a warm buffer of Ready servers from the Fleet Autoscaler.",
    caption: "Security and latency are separate controls on the same UDP path from player to game server.",
  },
  "gpt-6-3-astra-vs-gpt-6-2-astra": {
    cover: { label: "OpenAI", title: "GPT-6.3 Astra vs GPT-6.2 Astra: what changed and what to\u00a0test", accent: "Same price per token. Test the cost per task.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "GPT-6.2 Astra to GPT-6.3 Astra, as reported at launch", "Native audio and video, a Persistent mode, same API price",
      [
        text(310, 162, "GPT-6.2 ASTRA \u00b7 NOV 17", { size: 11.5, weight: 700, fill: T.ink3, ls: 0.08 }),
        text(740, 162, "GPT-6.3 ASTRA \u00b7 DEC 11", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 175, 220, 76, "Audio + video", ["what the model takes in"]),
        node(310, 175, 400, 76, "Transcripts and still frames", ["sound and video converted first"], "muted"),
        node(740, 175, 400, 76, "Native audio and video input", ["a first for OpenAI"], "accent"),
        arrow([[710, 213], [740, 213]]),
        node(60, 265, 220, 76, "Long-running work", ["one request, much longer"]),
        node(310, 265, 400, 76, "Standard requests", ["no persistent mode"], "muted"),
        node(740, 265, 400, 76, "Persistent mode", ["Codex + Responses API, about a day"], "accent"),
        arrow([[710, 303], [740, 303]]),
        node(60, 355, 220, 76, "Speed + usage", ["per OpenAI"]),
        node(310, 355, 400, 76, "Baseline", ["baseline ChatGPT usage"], "muted"),
        node(740, 355, 400, 76, "About 25% faster, 3x usage", ["Plus, Pro, Business in ChatGPT"], "accent"),
        arrow([[710, 393], [740, 393]]),
        node(60, 445, 220, 76, "API price", ["per 1M tokens"]),
        node(310, 445, 400, 76, "$8 input, $40 output", ["as reported"], "muted"),
        node(740, 445, 400, 76, "Unchanged", ["cost per task can still change"], "code"),
        arrow([[710, 483], [740, 483]]),
        text(60, 590, "BEFORE YOU SWITCH", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 604, 1080, 56, "Gateway alias, 100 real examples, cost per task, previous model as fallback", [], "accent"),
      ].join("")],
    alt: "Diagram comparing GPT-6.2 Astra, launched November 17, with GPT-6.3 Astra, launched December 11, as reported at launch. Audio and video: 6.2 worked from transcripts and still frames, 6.3 takes audio and video natively, a first for OpenAI. Long-running work: 6.2 used standard requests, 6.3 adds a Persistent mode in Codex and the Responses API lasting about a day. Speed and usage: 6.3 is about 25 percent faster per OpenAI, with three times the usage in ChatGPT for Plus, Pro and Business. API price: reported at 8 dollars input and 40 dollars output per million tokens, unchanged, though cost per task can still change. Before you switch: use a gateway alias, test 100 real examples, measure cost per task and keep the previous model as a fallback.",
    caption: "What changed between GPT-6.2 Astra and GPT-6.3 Astra, as reported at launch. The API price per token did not change.",
  },
  "where-to-use-ai-small-business": {
    cover: { label: "Small business · AI spend", title: "24% of small businesses using AI haven’t seen a return yet.", hl: "haven’t seen a return yet.", accent: "Here’s how to pay only for AI that pays.", chips: ["Bluevine survey of 942 US small businesses, 2026", "36% of software licenses go unused · Zylo 2026"], sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Where AI pays off", "Four yes answers before a task gets AI",
      [
        node(60, 150, 190, 96, "Volume?", ["same task,", "many times a week"]),
        node(280, 150, 190, 96, "Beyond a rule?", ["free text, language,", "loose judgment"]),
        node(500, 150, 190, 96, "Quick to check?", ["a person verifies", "in seconds"]),
        node(720, 150, 190, 96, "Cheap if wrong?", ["reversible, no money,", "no rights at stake"]),
        node(950, 150, 190, 96, "Use AI", ["AI drafts, person approves", "cost per task logged"], "accent"),
        arrow([[250, 198], [280, 198]]),
        arrow([[470, 198], [500, 198]]),
        arrow([[690, 198], [720, 198]]),
        arrow([[910, 198], [950, 198]]),
        text(600, 134, "YES → next question", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08, anchor: "middle" }),
        arrow([[155, 246], [155, 330]], { label: "no", color: T.ink3, lx: 155, ly: 288 }),
        arrow([[375, 246], [375, 330]], { label: "no", color: T.ink3, lx: 375, ly: 288 }),
        arrow([[595, 246], [595, 330]], { label: "no", color: T.ink3, lx: 595, ly: 288 }),
        arrow([[815, 246], [815, 330]], { label: "no", color: T.ink3, lx: 815, ly: 288 }),
        node(60, 330, 190, 96, "Don't use AI", ["by hand or", "a scheduled job"], "muted"),
        node(280, 330, 190, 96, "Rule or lookup", ["template, workflow,", "plain API call"], "muted"),
        node(500, 330, 190, 96, "Fix the process", ["define a good result", "before automating"], "muted"),
        node(720, 330, 190, 96, "Person decides", ["AI drafts or", "summarizes only"]),
        group(60, 470, 1080, 150, "Customer care: two extra rules and one number to watch"),
        pill(80, 530, 330, 1, "Always a way out", "a visible path to a person"),
        pill(435, 530, 330, 2, "AI never commits", "refunds, exceptions, policy"),
        pill(790, 530, 330, 3, "Watch the repeat rate", "customers back with the same issue"),
      ].join("")],
    alt: "Decision diagram titled four yes answers before you spend on AI. A task passes four gates from left to right. Gate one asks whether there is enough volume, meaning the same task many times a week; if not, do not use AI and do it by hand or with a scheduled job. Gate two asks whether the task is beyond a rule, meaning free text, language or loose judgment; if not, use a rule or lookup such as a template, a workflow or a plain API call. Gate three asks whether a result is quick to check, meaning a person verifies it in seconds; if not, fix the process and define a good result before automating. Gate four asks whether a wrong answer is cheap, meaning reversible with no money or rights at stake; if not, a person decides and AI only drafts or summarizes. A task that passes all four uses AI: AI drafts, a person approves, and cost per task is logged. Below, two extra rules for customer care: always offer a visible path to a person, never let AI commit refunds, exceptions or policy, and watch how many customers come back with the same problem.",
    caption: "Four yes answers before a task gets AI. Any no points to something cheaper: a rule, a process fix or a person.",
  },
  "how-to-choose-the-right-ai-advisor": {
    cover: { label: "AI advisory", title: "How to choose the right AI advisor: 9 questions to\u00a0ask", accent: "Ask for the architecture, not the demo.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Choosing an AI advisor: four tests", "Test any advisor on the same nine questions, including us",
      [
        group(60, 140, 330, 400, "What to test"),
        node(80, 175, 290, 76, "Independence", ["any model, any vendor"]),
        node(80, 265, 290, 76, "Evidence", ["your data, your test set"]),
        node(80, 355, 290, 76, "Safety", ["data, agents, compliance"]),
        node(80, 445, 290, 76, "Delivery + cost", ["ships, hands over, budgets"]),
        group(430, 140, 710, 400, "Where it shows in NubiCode's published work"),
        node(450, 175, 670, 76, "LiteLLM gateway: Claude API, Bedrock, self-hosted models", ["switching is configuration, not a rewrite"], "accent"),
        node(450, 265, 670, 76, "Model choice from a fixed set of real examples", ["quality bar and cost per task set first"], "code"),
        node(450, 355, 670, 76, "Sandboxed agents, MCP gateway, PII guardrails", ["ISO \u00b7 HIPAA \u00b7 SOC 2 \u00b7 PCI environments"]),
        node(450, 445, 670, 76, "GitOps delivery, caching, routing and budgets", ["your team can run it without us"]),
        arrow([[370, 213], [450, 213]]),
        arrow([[370, 303], [450, 303]]),
        arrow([[370, 393], [450, 393]]),
        arrow([[370, 483], [450, 483]]),
        text(60, 590, "THE RULE", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 604, 1080, 56, "Ask every advisor for architecture, references and a cost-per-task number", [], "accent"),
      ].join("")],
    alt: "Diagram of four tests for choosing an AI advisor and where each shows in NubiCode's published work. Independence, meaning any model and any vendor, shows in a LiteLLM gateway across the Claude API, Amazon Bedrock and self-hosted models, where switching is configuration. Evidence, meaning your data and your test set, shows in choosing models from a fixed set of real examples with a quality bar and cost per task set first. Safety, meaning data, agents and compliance, shows in sandboxed agents, an MCP gateway and PII guardrails, in ISO, HIPAA, SOC 2 and PCI environments. Delivery and cost shows in GitOps delivery, caching, routing and budgets, so your team can run it without the advisor. The rule underneath: ask every advisor for architecture, references and a cost-per-task number.",
    caption: "Four things to test in any AI advisor, and where each shows up in NubiCode's published work.",
  },
  "ai-speed-up-business-processes-low-cost": {
    cover: { label: "AI + FinOps", title: "Speed up business processes with AI without a bigger\u00a0bill", accent: "Draft with AI. Review with people. Count every token.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "AI-assisted process: fast and cheap by design", "Cheap steps first, a person reviews, and every task has a cost",
      [
        node(60, 175, 240, 76, "Intake", ["ticket \u00b7 email \u00b7 document"]),
        node(340, 175, 240, 76, "Trim + cache check", ["only needed fields"], "accent"),
        node(620, 175, 240, 76, "Route", ["small model by default"], "accent"),
        node(900, 175, 240, 76, "Draft + guardrails", ["larger model on hard cases"], "code"),
        arrow([[300, 213], [340, 213]]),
        arrow([[580, 213], [620, 213]]),
        arrow([[860, 213], [900, 213]]),
        node(900, 320, 240, 76, "Person reviews", ["approve \u00b7 edit \u00b7 escalate"], "accent"),
        arrow([[1020, 251], [1020, 320]]),
        node(620, 320, 240, 76, "Done", ["tokens and cost per task logged"]),
        arrow([[900, 358], [860, 358]]),
        group(60, 440, 1080, 170, "Cost levers AWS reports for Bedrock (vendor best cases, test on your data)"),
        pill(80, 490, 245, 1, "Prompt caching", "up to 90% lower cost"),
        pill(345, 490, 245, 2, "Prompt routing", "up to 30% lower cost"),
        pill(610, 490, 245, 3, "Distillation", "up to 75% cheaper"),
        pill(875, 490, 245, 4, "Batch + short prompts", "non-urgent work, fewer tokens"),
      ].join("")],
    alt: "Diagram of an AI-assisted business process designed to be fast and cheap. Work arrives as a ticket, email or document. A trim and cache check step keeps only the needed fields and returns stored answers for repeat questions. A router sends easy work to a small model by default and hard cases to a larger model. The model drafts a result that passes guardrails. A person reviews, approves, edits or escalates. The task finishes with tokens and cost per task logged. Below, four cost levers AWS reports for Amazon Bedrock as vendor best cases: prompt caching up to 90% lower cost, prompt routing up to 30% lower cost, model distillation up to 75% cheaper, and batch processing with short prompts for non-urgent work.",
    caption: "Trim and cache first, route to the smallest model that works, keep a person on the result, and log the cost of every task.",
  },
  "bedrock-prompt-caching-faq-chatbot-guardrails": {
    cover: { label: "Amazon Bedrock", title: "Cut Bedrock chatbot costs: prompt caching, semantic cache,\u00a0guardrails", accent: "Pay for the same answer once.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Bedrock FAQ chatbot: cache the repeats", "Guardrails first, a semantic cache second, then a model with a cached prefix",
      [
        node(60, 175, 200, 76, "User question", ["chat widget"]),
        node(310, 175, 240, 76, "Input guardrail", ["denied topics \u00b7 PII"], "accent"),
        node(600, 175, 240, 76, "Semantic cache", ["ElastiCache for Valkey"]),
        node(890, 175, 250, 76, "Answer", ["cache hit: no model call"], "accent"),
        arrow([[260, 213], [310, 213]]),
        arrow([[550, 213], [600, 213]]),
        arrow([[840, 213], [890, 213]], { label: "hit", lx: 865, ly: 168 }),
        node(600, 320, 240, 76, "Bedrock model", ["static prefix from prompt cache"], "code"),
        arrow([[720, 251], [720, 320]], { label: "miss", lx: 732, ly: 292 }),
        node(890, 320, 250, 76, "Output guardrail", ["block or mask \u00b7 then store"], "accent"),
        arrow([[840, 358], [890, 358]]),
        arrow([[1015, 320], [1015, 251]]),
        group(60, 440, 1080, 130, "Token controls for everything that reaches the model"),
        pill(80, 490, 245, 1, "Short prompt", "every token is read"),
        pill(345, 490, 245, 2, "Cap output", "maxTokens + a length rule"),
        pill(610, 490, 245, 3, "Right-size model", "small model for simple FAQs"),
        pill(875, 490, 245, 4, "Trim history", "last turns or a summary"),
      ].join("")],
    alt: "Diagram of a FAQ chatbot request path on Amazon Bedrock. A user question passes an input guardrail that checks denied topics and PII. It then reaches a semantic cache in ElastiCache for Valkey. On a cache hit the stored answer is returned and no model is called. On a miss the request goes to the Bedrock model, where the long static prompt prefix comes from Bedrock prompt caching. The model answer passes an output guardrail that blocks or masks content, and only answers that passed are stored in the cache and returned. Below, four token controls apply to anything that reaches the model: a short prompt, a cap on output tokens, the smallest model that answers well, and trimmed chat history.",
    caption: "Guardrails first, a semantic cache second, then the model with a cached prefix; only answers that passed the output guardrail are stored.",
  },
  "protect-yourself-developer-user-security-risks": {
    cover: { label: "Security", title: "How to protect yourself from today's security risks, in 9\u00a0steps", accent: "Most attacks start with a stolen login.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Security: four risks, four defenses", "Every risk in the news is countered by limiting trust",
      [
        group(60, 140, 330, 400, "Risk in the news"),
        node(80, 175, 290, 76, "Poisoned packages", ["axios, npm worms"]),
        node(80, 265, 290, 76, "Prompt injection", ["AI tools follow hidden text"]),
        node(80, 355, 290, 76, "AI-voiced scams", ["cloned voices, deepfakes"]),
        node(80, 445, 290, 76, "Stolen credentials", ["tokens, passwords, keys"]),
        group(430, 140, 710, 400, "Defense"),
        node(450, 175, 670, 76, "Lockfile, pinned versions, install scripts off", ["no secrets in the build job"], "accent"),
        node(450, 265, 670, 76, "Sandbox, least privilege, a person reviews the diff", ["deny .env, approved MCP servers only"], "code"),
        node(450, 355, 670, 76, "Call back on a known number", ["passkeys instead of typed passwords"]),
        node(450, 445, 670, 76, "Short-lived tokens, password manager, secret scanning", ["rotate first, investigate second"]),
        arrow([[370, 213], [450, 213]]),
        arrow([[370, 303], [450, 303]]),
        arrow([[370, 393], [450, 393]]),
        arrow([[370, 483], [450, 483]]),
        text(60, 590, "UNDER ALL OF IT", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 604, 1080, 56, "Verify before you trust \u2014 practice it on alfred.nubicode.com", [], "accent"),
      ].join("")],
    alt: "Diagram mapping four risks seen in the news to defenses. Poisoned packages are countered by a lockfile, pinned versions, install scripts off and no secrets in the build job. Prompt injection against AI tools is countered by a sandbox, least privilege and a person reviewing the diff. AI-voiced scams are countered by calling back on a known number and using passkeys. Stolen credentials are countered by short-lived tokens, a password manager and secret scanning. All four rest on one habit: verify before you trust, which you can practice on alfred.nubicode.com.",
    caption: "Four recurring risks, one defense each, and one habit under all of them: verify before you trust.",
  },
  "ai-agent-orchestration-tools-how-to-choose": {
    cover: { label: "AI agents", title: "AI agent orchestration tools in 2026: how to choose the right one", accent: "The framework is the smallest decision.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "AI agent orchestration tools, November 2026", "Frameworks change every year; the platform under them should not",
      [
        group(60, 140, 1080, 100, "Builders · visual, low-code"),
        node(80, 168, 300, 60, "n8n", "AI Agent node · self-host or cloud"),
        node(400, 168, 300, 60, "OpenAI Agent Builder", "shuts down Nov 30, 2026", "muted"),
        text(730, 194, "Fastest to start.", { size: 14, weight: 700, fill: T.ink }),
        text(730, 214, "Hardest to version, test and review.", { size: 13.5 }),
        group(60, 258, 1080, 176, "Frameworks · orchestration logic in your code"),
        node(80, 288, 196, 60, "LangGraph", "graph + checkpoints"),
        node(291, 288, 196, 60, "MS Agent Framework", "workflows · .NET + Python"),
        node(502, 288, 196, 60, "Mastra", "TypeScript workflows"),
        node(713, 288, 196, 60, "LlamaIndex", "event-driven workflows"),
        node(924, 288, 196, 60, "Pydantic AI", "typed agents + graphs"),
        node(80, 360, 196, 60, "OpenAI Agents SDK", "handoffs · guardrails"),
        node(291, 360, 196, 60, "Claude Agent SDK", "nested subagents"),
        node(502, 360, 196, 60, "Google ADK", "workflows · A2A"),
        node(713, 360, 196, 60, "Strands Agents", "swarm · graph · A2A"),
        node(924, 360, 196, 60, "CrewAI", "role crews + flows"),
        group(60, 452, 1080, 100, "Runtimes · durability and managed hosting"),
        node(80, 480, 196, 60, "Temporal", "durable execution", "accent"),
        node(291, 480, 196, 60, "LangSmith Deploy", "Agent Server"),
        node(502, 480, 196, 60, "Bedrock AgentCore", "AWS · any framework"),
        node(713, 480, 196, 60, "Agent Runtime", "Google Cloud"),
        node(924, 480, 196, 60, "Microsoft Foundry", "hosted agents"),
        text(60, 586, "THE PLATFORM YOU OWN · STAYS WHEN THE FRAMEWORK CHANGES", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 600, 255, 1, "MCP gateway", "authz + audit per tool call"),
        pill(335, 600, 255, 2, "LLM gateway", "keys, budgets, model routing"),
        pill(610, 600, 255, 3, "OpenTelemetry", "one trace per agent run"),
        pill(885, 600, 255, 4, "GitOps", "Helm + ArgoCD, pinned images"),
      ].join("")],
    alt: "Map of AI agent orchestration tools as of November 2026, in four layers. The top layer is visual, low-code builders: n8n with its AI Agent node, self-hosted or in the cloud, and OpenAI Agent Builder, shown greyed out because it shuts down on November 30, 2026; builders are fastest to start but hardest to version, test and review. The second layer is frameworks that hold orchestration logic in your own code: LangGraph with graphs and checkpoints, Microsoft Agent Framework with workflows for .NET and Python, Mastra with TypeScript workflows, LlamaIndex with event-driven workflows, Pydantic AI with typed agents and graphs, the OpenAI Agents SDK with handoffs and guardrails, the Claude Agent SDK with nested subagents, Google ADK with workflows and A2A, Strands Agents with swarm, graph and A2A patterns, and CrewAI with role-based crews and flows. The third layer is runtimes for durability and managed hosting: Temporal for durable execution, LangSmith Deployment with Agent Server, Amazon Bedrock AgentCore on AWS for any framework, Google Cloud Agent Runtime, and Microsoft Foundry hosted agents. Underneath is the platform you own, which stays when the framework changes: an MCP gateway that authorizes and audits every tool call, an LLM gateway for keys, budgets and model routing, OpenTelemetry with one trace per agent run, and GitOps with Helm, ArgoCD and pinned images.",
    caption: "Builders, frameworks and runtimes change every year; the gateways, traces and GitOps underneath are what you keep.",
  },
  "work-computer-ai-best-practices": {
    cover: { label: "AI at work", title: "Work computers and AI tools: 8 best practices for engineering\u00a0teams", accent: "Pick the data class first. Then the tool.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "AI at work: data class decides the tool", "Each kind of work data gets one approved AI path",
      [
        group(60, 140, 250, 400, "Work data"),
        node(80, 175, 210, 76, "Public + internal", ["docs, tickets, specs"]),
        node(80, 265, 210, 76, "Source code", ["confidential by default"]),
        node(80, 355, 210, 76, "Regulated data", ["PHI · PCI · customer PII"]),
        node(80, 445, 210, 76, "Secrets", ["keys, tokens, .env files"]),
        group(350, 140, 500, 400, "Approved paths"),
        node(370, 175, 460, 76, "Company AI workspace", ["SSO · business plan · no training by default"], "accent"),
        node(370, 265, 460, 76, "Coding agent with managed settings", ["deny .env · no bypass mode · approved MCP only"], "code"),
        node(370, 355, 460, 76, "AI gateway in your cloud", ["only if compliance approves · redaction · per-call logs"]),
        node(370, 445, 460, 76, "Secrets manager", ["referenced by name, never pasted into a prompt"], "muted"),
        arrow([[290, 213], [370, 213]]),
        arrow([[290, 303], [370, 303]]),
        arrow([[290, 393], [370, 393]]),
        arrow([[290, 483], [370, 483]], { color: T.ink3 }),
        node(890, 175, 250, 166, "A person reviews", ["diffs, tests, facts, links", "before anything ships"], "accent"),
        node(890, 355, 250, 76, "Audit trail", ["SSO · gateway · MDM logs"]),
        node(890, 445, 250, 76, "Personal AI accounts", ["outside company terms"], "muted"),
        arrow([[830, 213], [890, 213]]),
        arrow([[830, 303], [890, 303]]),
        arrow([[830, 393], [890, 393]], { color: T.ink3 }),
        text(60, 578, "DEVICE BASELINE UNDER ALL OF IT", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 592, 255, 1, "Encrypted disk", "FileVault / BitLocker"),
        pill(335, 592, 255, 2, "Patched", "automatic OS updates"),
        pill(610, 592, 255, 3, "SSO + MFA", "phishing-resistant keys"),
        pill(885, 592, 255, 4, "MDM enrolled", "policy you can prove"),
      ].join("")],
    alt: "Diagram of a baseline for using AI at work. Four classes of work data each have one approved path. Public and internal data such as docs, tickets and specs go to the company AI workspace, which uses SSO and a business plan where inputs are not used for training by default. Source code goes to a coding agent that runs with managed settings: .env files denied, bypass mode disabled and only approved MCP servers. Regulated data such as PHI, PCI and customer PII goes only through an AI gateway in your own cloud, and only if compliance approves, with redaction and per-call logs. Secrets such as keys, tokens and .env files stay in a secrets manager and are referenced by name, never pasted into a prompt. Output from the workspace and the coding agent goes to a person who reviews diffs, tests, facts and links before anything ships; gateway activity goes to an audit trail built from SSO, gateway and MDM logs. Personal AI accounts are shown greyed out as outside company terms. Underneath everything is a device baseline of four items: encrypted disk with FileVault or BitLocker, automatic OS updates, SSO with phishing-resistant MFA, and MDM enrollment.",
    caption: "Classify the data first; each class has one approved AI path, on a managed computer, and a person reviews the output.",
  },
  "ai-sre-agents-read-only-kubernetes": {
    cover: { label: "AI agents", title: "AI SRE agents on Kubernetes: read-only access, no Secrets, no\u00a0exec", accent: "Read the cluster. Change it through Git.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Read-only Kubernetes access for AI SRE agents", "Agents read the cluster through one gateway and change it only through Git",
      [
        group(60, 140, 250, 400, "Callers"),
        node(80, 180, 210, 90, "Engineer + Claude Code", ["OAuth via the gateway", "Bash(kubectl *) denied"]),
        node(80, 300, 210, 90, "Unattended AI SRE", ["no kubeconfig", "MCP endpoint only"]),
        node(80, 420, 210, 90, "Admin kubeconfig", ["shell, exec, Secrets"], "muted"),
        node(350, 180, 220, 210, "MCP gateway", ["OAuth per caller", "per-tool authorization", "one audit event per call"], "accent"),
        arrow([[290, 225], [350, 225]]),
        arrow([[290, 345], [350, 345]]),
        node(350, 440, 220, 80, "Pull request", ["GitOps repo · human review"]),
        arrow([[290, 370], [320, 370], [320, 480], [350, 480]], { label: "fix", lx: 320, ly: 425 }),
        arrow([[290, 497], [328, 497]], { blocked: true, color: T.ink3 }),
        group(610, 140, 530, 400, "Production cluster"),
        node(630, 180, 240, 130, "kubernetes-mcp-server", ["read_only · tool allowlist", "Secrets, ConfigMaps denied", "pinned v0.0.69"], "code"),
        node(900, 180, 220, 130, "ServiceAccount", ["bound to the view role", "get · list · watch", "no Secrets, no exec"]),
        arrow([[870, 245], [900, 245]], { color: T.ink3 }),
        arrow([[570, 245], [630, 245]]),
        node(630, 340, 490, 70, "Kubernetes API", ["audit log filtered by the ServiceAccount username"]),
        arrow([[750, 310], [750, 340]]),
        node(630, 440, 240, 80, "ArgoCD", ["syncs the approved change"], "accent"),
        node(900, 440, 220, 80, "Audit + OTel", ["CloudWatch · Collector"], "muted"),
        arrow([[570, 480], [630, 480]]),
        arrow([[750, 440], [750, 410]]),
        arrow([[1010, 410], [1010, 440]], { color: T.ink3 }),
        text(60, 578, "THREE RULES", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 592, 346, 1, "RBAC is the boundary", "view role: no Secrets, no exec"),
        pill(427, 592, 346, 2, "Read-only tools", "write tools never listed"),
        pill(794, 592, 346, 3, "Writes through Git", "PR, review, ArgoCD sync"),
      ].join("")],
    alt: "Architecture diagram of read-only Kubernetes access for AI SRE agents. Two callers, an engineer using Claude Code with kubectl denied in its settings and an unattended AI SRE with no kubeconfig, connect only to an MCP gateway that authenticates each caller with OAuth, authorizes each tool and writes one audit event per call. An admin kubeconfig with shell, exec and Secret access is crossed out. The gateway is the only network path to kubernetes-mcp-server inside the production cluster, which runs in read-only mode with a tool allowlist, denies Secrets and ConfigMaps and uses a pinned v0.0.69 image. The server uses a ServiceAccount bound to the built-in view ClusterRole, which allows get, list and watch but no Secrets and no exec, to read the Kubernetes API. The API server audit log is filtered by the username of that ServiceAccount and sent with OpenTelemetry data to CloudWatch and a Collector. When the agent finds a fix, it opens a pull request against the GitOps repository; after human review, ArgoCD syncs the approved change to the cluster.",
    caption: "Agents reach the cluster only through the MCP gateway and a read-only server bound to the view role; fixes go in as pull requests that ArgoCD applies.",
  },
  "litellm-ai-gateway-guardrails-cost-control": {
    cover: { label: "AI infrastructure", title: "LiteLLM as an AI gateway: guardrails, budgets and model routing", accent: "One key per app. One budget per team.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "LiteLLM as an AI gateway", "Every model call goes through one proxy that checks, cleans, routes and meters it",
      [
        group(60, 140, 230, 400, "Applications · one key each"),
        node(75, 180, 200, 70, "Support chatbot", ["OpenAI SDK · base_url"]),
        node(75, 270, 200, 70, "Agent orchestrator", ["Claude Agent SDK"]),
        node(75, 360, 200, 70, "Claude Code", ["ANTHROPIC_BASE_URL", "key per developer"]),
        node(75, 450, 200, 70, "Batch jobs", ["cheap + local models only"]),
        arrow([[275, 215], [330, 215]]),
        arrow([[275, 305], [330, 305]]),
        arrow([[275, 395], [330, 395]]),
        arrow([[275, 485], [330, 485]]),
        node(330, 140, 460, 400, "", [], "accent"),
        text(560, 170, "LiteLLM proxy", { size: 18, weight: 800, fill: T.accent, anchor: "middle" }),
        pill(350, 188, 420, 1, "Authenticate", "virtual key → team, allowed models"),
        pill(350, 246, 420, 2, "Budget + rate limit", "ExceededBudget instead of a surprise invoice"),
        pill(350, 304, 420, 3, "Guardrails · pre_call", "mask PII, block cards and SSNs, strip secrets"),
        pill(350, 362, 420, 4, "Route + fall back", "order 1 → order 2, retries, cooldown"),
        pill(350, 420, 420, 5, "Guardrails · post_call", "content policy on the response"),
        pill(350, 478, 420, 6, "Meter", "cost per request → Postgres, Prometheus"),
        group(850, 140, 290, 290, "Models · one name, many backends"),
        node(865, 175, 260, 70, "Claude API", ["claude-sonnet-5-5 · order 1"]),
        node(865, 260, 260, 70, "AWS Bedrock", ["same model name · order 2", "IAM role in your account"]),
        node(865, 345, 260, 70, "LightLLM on Kubernetes", ["local-small · ClusterIP, no egress"]),
        arrow([[790, 210], [865, 210]]),
        arrow([[790, 295], [865, 295]], { dashed: true, label: "fallback", lx: 828, ly: 270 }),
        arrow([[790, 380], [865, 380]]),
        group(850, 450, 290, 90, "State"),
        node(865, 478, 125, 50, "Postgres", ["keys · spend"], "muted"),
        node(1000, 478, 125, 50, "Redis", ["limits · cache"], "muted"),
        arrow([[790, 503], [865, 503]], { color: T.ink3 }),
        text(60, 578, "RUNS LIKE ANY PLATFORM SERVICE", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 592, 346, 1, "GitOps", "config + guardrails in Helm + ArgoCD"),
        pill(427, 592, 346, 2, "Pinned image", "tested upgrades, never :latest"),
        pill(794, 592, 346, 3, "Spend metrics", "budget left per team → alerts"),
      ].join("")],
    alt: "Architecture diagram of LiteLLM as an AI gateway. Four applications, a support chatbot using the OpenAI SDK, an agent orchestrator on the Claude Agent SDK, Claude Code with a key per developer, and batch jobs limited to cheap and local models, each call one LiteLLM proxy with their own virtual key. The proxy authenticates the key and maps it to a team and its allowed models, checks the budget and rate limit and returns ExceededBudget instead of forwarding over-budget calls, runs pre-call guardrails that mask PII, block card numbers and SSNs and strip secrets, routes the request with retries and fallback, runs post-call content guardrails on the response, and meters the cost of each request into Postgres and Prometheus. One model name maps to the Claude API first and AWS Bedrock in the customer's AWS account as a fallback, and a separate name maps to self-hosted LightLLM on Kubernetes with no egress. Postgres holds keys and spend; Redis holds shared rate limits and the cache. The proxy is deployed with Helm and ArgoCD, uses a pinned image, and exports budget-remaining metrics for alerts.",
    caption: "Applications hold a gateway key, never a provider key; the proxy checks budget and guardrails, routes across providers, and records the cost of every call.",
  },
  "sandboxing-ai-agents-kubernetes": {
    cover: { label: "AI agents", title: "Sandboxing AI agents on Kubernetes with Agent Sandbox and gVisor", accent: "One session. One sandbox. Default deny.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "Sandboxing AI agents on Kubernetes", "Agent code runs in single-use gVisor sandboxes; credentials stay in the gateway",
      [
        group(60, 140, 250, 400, "Control plane"),
        node(80, 180, 210, 76, "Claude Managed Agents", ["agent loop on Anthropic", "work queue per environment"]),
        node(80, 300, 210, 90, "Dispatcher", ["runs no agent code", "polls queue → claim", "binds session on :8080"], "accent"),
        node(80, 430, 210, 76, "Pool scaler", ["queue stats → replicas"]),
        arrow([[185, 256], [185, 300]], { color: T.ink3 }),
        arrow([[185, 430], [185, 390]], { color: T.ink3 }),
        group(350, 140, 460, 400, "Tainted gVisor node pool · RuntimeClass runsc"),
        node(370, 180, 420, 64, "SandboxTemplate", "hardened pod spec + managed default-deny NetworkPolicy", "code"),
        node(370, 268, 200, 92, "SandboxWarmPool", ["pre-started sandboxes", "no cold start per session"]),
        node(590, 268, 200, 92, "SandboxClaim", ["one session, then Delete", "shutdownTime ceiling"], "accent"),
        arrow([[570, 314], [590, 314]]),
        node(370, 384, 420, 136, "", [], "accent"),
        text(580, 412, "Sandbox pod · one session", { size: 17, weight: 700, fill: T.accent, anchor: "middle" }),
        text(580, 434, "ant beta:worker run · bash, read, write", { size: 13.5, anchor: "middle" }),
        text(580, 456, "non-root · read-only rootfs · no SA token", { size: 13.5, anchor: "middle" }),
        text(580, 478, "all capabilities dropped · no secrets in env", { size: 13.5, anchor: "middle" }),
        text(580, 500, "deleted when the session goes idle", { size: 13.5, anchor: "middle" }),
        arrow([[690, 360], [690, 384]]),
        arrow([[290, 345], [330, 345], [330, 314], [370, 314]], { label: "claim", lx: 330, ly: 290 }),
        arrow([[290, 370], [340, 370], [340, 452], [370, 452]], { label: ":8080", lx: 318, ly: 410 }),
        group(850, 140, 290, 400, "Egress · explicit allows only"),
        node(870, 180, 250, 112, "MCP gateway", ["holds downstream credentials", "authz on every tools/call", "one audit event per call"], "accent"),
        node(870, 316, 250, 76, "Egress proxy", ["FQDN allowlist", "api.anthropic.com"]),
        node(870, 416, 250, 104, "Blocked", ["metadata server", "Kubernetes API", "other namespaces, internet"], "muted"),
        arrow([[790, 420], [830, 420], [830, 236], [870, 236]]),
        arrow([[790, 440], [845, 440], [845, 354], [870, 354]]),
        arrow([[790, 470], [870, 470]], { blocked: true, color: T.ink3 }),
        text(60, 578, "RUNS LIKE ANY PLATFORM SERVICE", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 592, 346, 1, "GitOps", "templates, pools, policy in Helm + ArgoCD"),
        pill(427, 592, 346, 2, "Immutable images", "worker tagged with the Git SHA"),
        pill(794, 592, 346, 3, "Observed", "claim latency, pool depth via OTel"),
      ].join("")],
    alt: "Architecture diagram of sandboxed AI agents on Kubernetes. Claude Managed Agents runs the agent loop and exposes a work queue. A dispatcher Deployment, which runs no agent code, polls the queue, creates a SandboxClaim for each session and binds the session to the claimed pod over port 8080, while a pool scaler sets warm pool replicas from queue stats. On a tainted gVisor node pool, a SandboxTemplate defines a hardened pod spec and a managed default-deny NetworkPolicy, a SandboxWarmPool keeps pre-started sandboxes ready, and each SandboxClaim takes one sandbox for one session and deletes it afterward. The sandbox pod runs the worker as non-root with a read-only root filesystem, no service account token, all capabilities dropped and no secrets in its environment. Its only allowed egress is the MCP gateway, which holds downstream credentials, authorizes every tool call and audits each one, and an egress proxy with an FQDN allowlist for the model API. The metadata server, the Kubernetes API, other namespaces and the open internet are blocked. Everything is deployed with Helm and ArgoCD, uses Git SHA image tags and is observed with OpenTelemetry.",
    caption: "Each session gets a fresh gVisor sandbox from a warm pool; its only ways out are the MCP gateway and an allowlisted egress proxy.",
  },
  "ai-agents-claude-cowork-orchestration": {
    cover: { label: "AI agents", title: "AI agents with Claude: chat, Cowork, Claude Code and orchestration", accent: "Plan. Delegate. Verify. In production.", sub: "blog.nubicode.com" },
    diagram: [1200, 760, "AI agent orchestration with Claude", "One orchestrator, scoped workers, and every tool call through one gateway",
      [
        text(60, 150, "WHERE WORK STARTS", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 170, 200, 64, "Cowork", "people · folders · connectors"),
        node(60, 262, 200, 64, "Claude Code", "engineers · repos · shell"),
        node(60, 354, 200, 64, "Your service", "Claude Agent SDK"),
        arrow([[260, 202], [285, 202], [285, 283], [310, 283]]),
        arrow([[260, 294], [310, 294]]),
        arrow([[260, 386], [285, 386], [285, 305], [310, 305]]),
        node(310, 170, 250, 250, "", [], "accent"),
        text(435, 198, "Orchestrator agent", { size: 17, weight: 700, fill: T.accent, anchor: "middle" }),
        text(435, 216, "one goal in, one result out", { size: 13.5, anchor: "middle" }),
        pill(326, 236, 218, 1, "Plan", "split the goal into tasks"),
        pill(326, 294, 218, 2, "Delegate", "one worker per task"),
        pill(326, 352, 218, 3, "Verify", "check, merge, report"),
        group(595, 150, 230, 290, "Workers · scoped tools"),
        node(610, 185, 200, 64, "log-analyst", "read-only tools"),
        node(610, 275, 200, 64, "researcher", "docs + search, read-only"),
        node(610, 365, 200, 64, "ticket-writer", "create only, never delete"),
        arrow([[560, 250], [585, 250], [585, 217], [610, 217]]),
        arrow([[560, 307], [610, 307]]),
        arrow([[560, 364], [585, 364], [585, 397], [610, 397]]),
        node(860, 185, 280, 244, "MCP gateway", ["one endpoint for every agent", "downstream credentials stay here", "authz on every tools/call", "approval hold on destructive tools", "one audit event per call"], "accent"),
        arrow([[810, 217], [835, 217], [835, 295], [860, 295]]),
        arrow([[810, 307], [860, 307]]),
        arrow([[810, 397], [835, 397], [835, 319], [860, 319]]),
        group(60, 465, 500, 115, "Models · routed per worker"),
        node(80, 505, 145, 56, "Claude API", "frontier tasks"),
        node(238, 505, 145, 56, "AWS Bedrock", "in your AWS account"),
        node(396, 505, 145, 56, "LightLLM", "self-hosted volume"),
        arrow([[435, 420], [435, 465]], { color: T.ink3 }),
        group(595, 465, 545, 115, "Your systems · ClusterIP MCP servers"),
        node(615, 505, 160, 56, "Tickets", "Jira / Linear"),
        node(788, 505, 160, 56, "Code + CI", "GitHub / Actions"),
        node(961, 505, 160, 56, "Data", "DBs, docs, cloud APIs"),
        arrow([[1000, 429], [1000, 465]]),
        text(60, 608, "RUNS LIKE ANY PLATFORM SERVICE", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        pill(60, 622, 346, 1, "Versioned + GitOps", "prompts, agents, policy in Helm + ArgoCD"),
        pill(427, 622, 346, 2, "Audited", "OTel spans per call → your SIEM"),
        pill(794, 622, 346, 3, "Humans on irreversible steps", "the gateway holds, a person approves"),
      ].join("")],
    alt: "Architecture diagram of AI agent orchestration with Claude. Work starts in Cowork, Claude Code, or your own service built on the Claude Agent SDK, and reaches an orchestrator agent that plans the goal into tasks, delegates each task to a scoped worker, and verifies and merges the results. Workers such as a read-only log analyst, a read-only researcher, and a create-only ticket writer call tools only through one MCP gateway, which holds downstream credentials, authorizes every tool call, holds destructive calls for human approval, and writes one audit event per call. The gateway reaches ClusterIP MCP servers for tickets, code and CI, and data. The orchestrator routes each worker to a model: the Claude API, AWS Bedrock, or self-hosted LightLLM. The whole platform is versioned with Helm and ArgoCD, audited with OpenTelemetry into the SIEM, and keeps humans on irreversible steps.",
    caption: "The orchestrator plans and verifies; workers get only the tools their task needs; the gateway authorizes and records every call.",
  },
  "opentelemetry-collector-azure-monitor-google-cloud": {
    cover: { label: "Observability", title: "One OpenTelemetry Collector, two clouds: Azure Monitor + Google Cloud", accent: "Instrument once. Export to both.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "One OpenTelemetry Collector, two clouds", "Instrument once with OTLP; one gateway fans out to both clouds",
      [
        group(60, 140, 340, 400, "Every node (DaemonSet)"),
        node(85, 180, 137, 84, "app pod", ["OTel SDK", "OTLP :4317"]),
        node(238, 180, 137, 84, "app pod", ["auto-instr.", "OTLP :4317"]),
        node(85, 330, 290, 150, "OTel agent", ["kubeletstats · filelog", "k8sattributes", "resourcedetection (gcp, azure)", "no credentials, no cloud export"], "accent"),
        arrow([[153, 264], [153, 330]]),
        arrow([[306, 264], [306, 330]]),
        node(460, 200, 300, 250, "", [], "accent"),
        text(610, 228, "OTel gateway", { size: 17, weight: 700, fill: T.accent, anchor: "middle" }),
        text(610, 246, "Deployment · 2+ replicas", { size: 13.5, anchor: "middle" }),
        pill(478, 266, 264, 1, "memory_limiter", "refuse load, don't OOM"),
        pill(478, 326, 264, 2, "filter/noise", "drop healthz + debug once"),
        pill(478, 386, 264, 3, "batch", "same batches to both"),
        arrow([[375, 405], [418, 405], [418, 325], [460, 325]]),
        text(230, 575, "agents forward OTLP gRPC to the gateway", { size: 13, weight: 600, fill: T.ink2, anchor: "middle" }),
        node(830, 170, 310, 100, "Azure Monitor", ["azuremonitor exporter · own queue", "conn. string: Key Vault → Secret"]),
        node(830, 380, 310, 100, "Google Cloud", ["googlecloud exporter · own queue", "Workload Identity, no JSON key"]),
        arrow([[760, 280], [795, 280], [795, 220], [830, 220]]),
        arrow([[760, 380], [795, 380], [795, 430], [830, 430]]),
        text(985, 318, "separate queues:", { size: 13, weight: 600, fill: T.ink, anchor: "middle" }),
        text(985, 338, "a slow backend can't stall the other", { size: 13, fill: T.ink2, anchor: "middle" }),
        node(460, 530, 300, 76, "Collector self-metrics", "send_failed · queue size · refused"),
        arrow([[610, 450], [610, 530]], { color: T.ink3 }),
        node(830, 530, 310, 76, "Alerts per exporter", "which cloud is struggling", "muted"),
        arrow([[760, 568], [830, 568]], { color: T.ink3 }),
      ].join("")],
    alt: "Architecture diagram: on every Kubernetes node, application pods send OTLP to a node-local OpenTelemetry Collector agent (DaemonSet) that adds kubelet stats, container logs and Kubernetes and cloud metadata but holds no credentials. Agents forward over OTLP gRPC to a gateway Deployment that applies memory_limiter, filters health checks and debug logs once, batches, and fans out through two exporters with separate queues: azuremonitor to Application Insights, authenticated with a connection string from Key Vault, and googlecloud to Cloud Monitoring, Trace and Logging via Workload Identity. The Collector's own export-failure, queue and refusal metrics drive per-exporter alerts.",
    caption: "Agents collect and enrich; the gateway filters once and fans out to both clouds through independent queues.",
  },
  "mcp-gateway-kubernetes": {
    cover: { label: "AI infrastructure", title: "Running an MCP gateway on Kubernetes for AI agents", accent: "One front door. Every tool call authorized + audited.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "MCP gateway on Kubernetes", "Agents talk to one gateway; MCP servers are reachable only through it",
      [
        text(60, 150, "AI AGENTS", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 170, 200, 64, "Support agent", "read-only role"),
        node(60, 262, 200, 64, "Release agent", "github.* minus delete_*"),
        node(60, 354, 200, 64, "IDE / chat app", "short-lived IdP token"),
        group(300, 130, 840, 510, "Kubernetes cluster"),
        node(330, 262, 150, 64, "Ingress", "HTTPS · OAuth 2.1"),
        arrow([[260, 202], [295, 202], [295, 294], [330, 294]]),
        arrow([[260, 294], [330, 294]]),
        arrow([[260, 386], [295, 386], [295, 294], [330, 294]]),
        node(530, 170, 260, 250, "", [], "accent"),
        text(660, 198, "mcp-gateway", { size: 17, weight: 700, fill: T.accent, anchor: "middle" }),
        text(660, 216, "Deployment · 2+ replicas", { size: 13.5, anchor: "middle" }),
        pill(548, 236, 224, 1, "Aggregate", "one namespaced catalog"),
        pill(548, 294, 224, 2, "Authorize", "per tool, every call"),
        pill(548, 352, 224, 3, "Audit", "one event per tools/call"),
        arrow([[480, 294], [530, 294]], { label: "sticky session", lx: 405, ly: 240 }),
        group(840, 150, 280, 330, "NetworkPolicy: gateway only"),
        node(865, 188, 230, 72, "mcp-jira", "ClusterIP · egress → Jira"),
        node(865, 288, 230, 72, "mcp-github", "ClusterIP · egress → GitHub"),
        node(865, 388, 230, 72, "mcp-postgres", "ClusterIP · read-only DB user"),
        arrow([[790, 250], [825, 250], [825, 224], [865, 224]]),
        arrow([[790, 324], [865, 324]]),
        arrow([[790, 390], [825, 390], [825, 424], [865, 424]]),
        node(530, 530, 260, 76, "Audit log + OTel spans", "agent · tool · decision · latency"),
        arrow([[660, 420], [660, 530]], { label: "no raw args by default" }),
        node(865, 530, 230, 76, "External Secrets", "downstream creds, per server"),
        arrow([[980, 530], [980, 460]], { color: T.ink3 }),
      ].join("")],
    alt: "Architecture diagram: AI agents connect over HTTPS to a Kubernetes Ingress, then to an mcp-gateway Deployment that aggregates the tool catalog, authorizes every tool call and audits it. Behind it, mcp-jira, mcp-github and mcp-postgres run as ClusterIP services fenced by a NetworkPolicy that only admits the gateway. Downstream credentials come from External Secrets; every call is written to an audit log with OpenTelemetry spans.",
    caption: "One ingress, one gateway, ClusterIP-only MCP servers behind a NetworkPolicy.",
  },

  "gitops-argocd-zero-drift": {
    cover: { label: "GitOps · ArgoCD", title: "GitOps with ArgoCD: zero config drift across multi-cloud Kubernetes", accent: "0 drift incidents in 9 months", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "GitOps with ArgoCD", "Two repos, versioned charts, and no path to prod except Git",
      [
        node(60, 150, 240, 76, "platform-charts", "Helm charts · semver git tags"),
        node(360, 150, 230, 76, "GitHub Actions", "helm lint · package · push"),
        node(650, 150, 230, 76, "OCI registry", ["ghcr.io · versioned charts", "appVersion = Git SHA"]),
        arrow([[300, 188], [360, 188]]),
        arrow([[590, 188], [650, 188]]),
        node(60, 330, 240, 90, "platform-envs", ["Application manifests", "values.yaml per env"]),
        node(650, 330, 230, 90, "ArgoCD", ["per cluster · app-of-apps", "selfHeal · prune · SSA"], "accent"),
        arrow([[765, 226], [765, 330]], { label: "pull chart 1.4.2" }),
        arrow([[300, 375], [650, 375]], { label: "watch envs/<cluster>/" }),
        group(930, 150, 210, 380, "Clusters"),
        node(950, 190, 170, 70, "prod-aws", "EKS"),
        node(950, 300, 170, 70, "prod-gcp", "GKE"),
        node(950, 410, 170, 70, "staging", "same bootstrap"),
        arrow([[880, 360], [915, 360], [915, 225], [950, 225]]),
        arrow([[880, 375], [950, 335]]),
        arrow([[880, 390], [915, 390], [915, 445], [950, 445]]),
        text(1035, 512, "reconciled within seconds", { size: 12.5, weight: 600, fill: T.ink2, anchor: "middle" }),
        node(60, 545, 240, 76, "Engineer", "kubectl apply in prod", "muted"),
        arrow([[300, 583], [560, 583]], { label: "no write access", blocked: true, color: T.ink3 }),
        node(650, 545, 490, 76, "OTel Collector → Azure Monitor + Cloud Monitoring", "argocd_app_info · alert: any app OutOfSync > 10 min"),
        arrow([[765, 420], [765, 545]], { label: "metrics", color: T.ink3 }),
      ].join("")],
    alt: "GitOps flow diagram: the platform-charts repo is published by GitHub Actions to an OCI registry as semver Helm charts. ArgoCD in each cluster pulls the pinned chart version and watches its folder in the platform-envs repo, then reconciles the prod-aws, prod-gcp and staging clusters with selfHeal and prune. Human kubectl apply to production is blocked; an OpenTelemetry Collector ships ArgoCD sync metrics and alerts on any app out of sync for more than 10 minutes.",
    caption: "Charts are versioned artifacts; envs hold only Applications and values. ArgoCD is the only writer.",
    replaceAscii: true,
  },

  "immutable-image-tags-git-sha": {
    cover: { label: "Containers · Supply chain", title: "Stop deploying :latest — immutable image tags with Git SHAs", accent: "1 commit = 1 tag, forever", sub: "blog.nubicode.com" },
    diagram: [1200, 700, "Immutable image tags", "Build once, tag with the SHA, promote the same image, roll back with git revert",
      [
        node(60, 150, 210, 84, "git commit", "3f9c2e1a7b…", "code"),
        node(330, 150, 240, 84, "GitHub Actions", ["OIDC role · build once", "tag = github.sha"]),
        node(630, 150, 250, 84, "Amazon ECR", ["api:3f9c2e1a7b…", "IMMUTABLE · scan on push"], "accent"),
        node(950, 150, 190, 84, "Re-push same tag", "hand-edited CI re-run", "muted"),
        arrow([[270, 192], [330, 192]]),
        arrow([[570, 192], [630, 192]]),
        arrow([[950, 192], [890, 192]], { blocked: true, color: T.ink3 }),
        text(1045, 262, "rejected: tag exists", { size: 12.5, weight: 600, fill: T.ink2, anchor: "middle" }),
        group(40, 320, 1120, 160, "GitOps repo · promotion is a PR, not a rebuild"),
        node(60, 360, 250, 90, "envs/staging/values.yaml", "tag: 3f9c2e1a7b…", "code"),
        node(400, 360, 250, 90, "envs/prod/values.yaml", "tag: 3f9c2e1a7b…", "code"),
        arrow([[310, 405], [400, 405]], { label: "same tag", ly: 380 }),
        node(740, 360, 170, 90, "ArgoCD", ["syncs each env", "from its folder"], "accent"),
        node(970, 360, 170, 90, "prod pods", ["byte-for-byte", "what staging ran"]),
        arrow([[650, 405], [740, 405]]),
        arrow([[910, 405], [970, 405]]),
        arrow([[755, 234], [755, 290], [825, 290], [825, 360]], { label: "pull by SHA", lx: 790, ly: 290 }),
        node(400, 540, 250, 76, "git revert <promotion>", "rollback: no rebuild, no re-tag", "code"),
        arrow([[525, 540], [525, 450]], { label: "values point back", ly: 505 }),
        node(740, 540, 400, 76, "Admission policy (next step)", "Kyverno / Gatekeeper: reject :latest, require SHA or digest", "muted"),
      ].join("")],
    alt: "Pipeline diagram: a git commit is built once by GitHub Actions using an OIDC role and pushed to Amazon ECR tagged with the commit SHA; ECR tag immutability rejects any re-push to the same tag. Promotion copies the same SHA tag from envs/staging/values.yaml to envs/prod/values.yaml in the GitOps repo, ArgoCD syncs each environment and pulls the image by SHA, and rollback is a git revert of the promotion commit.",
    caption: "The tag is the provenance. Promotion and rollback are Git commits.",
  },

  "finops-audit-737-hosts": {
    cover: { label: "FinOps", title: "FinOps audit of 737 hosts: the script, the buckets, the savings", accent: "737 hosts · 3 clouds · 4 buckets", sub: "blog.nubicode.com" },
    diagram: [1200, 740, "FinOps audit, step by step", "Inventory by script, bucket by evidence, price the buckets, commit last",
      [
        node(60, 170, 196, 110, "1 · Inventory", ["one CSV, one row/host", "737 hosts · ~20 min"], "accent"),
        node(281, 170, 196, 110, "2 · Bucket", ["4 verdicts by rule", "humans review 'ask'"]),
        node(502, 170, 196, 110, "3 · Price", ["billing export", "joined on resource ID"]),
        node(723, 170, 196, 110, "4 · Commit last", ["Savings Plans / CUDs", "on surviving fleet"]),
        node(944, 170, 196, 110, "5 · Cron + diff", ["monthly re-run", "diff → Slack"], "accent"),
        arrow([[256, 225], [281, 225]]), arrow([[477, 225], [502, 225]]), arrow([[698, 225], [723, 225]]), arrow([[919, 225], [944, 225]]),
        arrow([[1042, 170], [1042, 138], [158, 138], [158, 170]], { label: "monthly: new untagged hosts, p95 drops, orphaned volumes", dashed: true }),
        group(60, 320, 520, 330, "Bucket rules (step 2)", false),
        ...[["decommission", "no owner · no deploy in 90 d · no LB / traffic"], ["rightsize", "cpu p95 < 20% · mem p95 < 40% · not K8s"], ["ask", "owner empty, metrics unknown, or contradictory"], ["keep", "everything else, this pass"]].flatMap(([k, r], i) => [
          `<rect x="84" y="${362 + i * 66}" width="136" height="44" rx="22" fill="${i === 2 ? T.accent : T.accentLight}"/>`,
          text(152, 389 + i * 66, k, { size: 15, weight: 700, fill: i === 2 ? "#fff" : T.accent, anchor: "middle" }),
          text(236, 389 + i * 66, r, { size: 14, fill: T.ink2 }),
        ]),
        text(84, 632, "'ask': ~⅓ of the fleet on day one → under 5% two weeks later", { size: 13, weight: 600, fill: T.ink }),
        group(620, 320, 520, 330, "Where the savings came from", false),
        ...[["Decommission", "no owner, no traffic — largest"], ["Rightsizing", "smallest type ≥ 1.5 × p95"], ["Orphans", "volumes, snapshots, NAT, idle LBs, IPs"], ["Commitments", "last, on the post-cleanup baseline"]].map(([k, r], i) => pill(644, 356 + i * 66, 472, i + 1, k, r)),
        text(644, 632, "Cleanup beats commitments. Commit after the fleet stabilizes.", { size: 13, weight: 600, fill: T.ink }),
      ].join("")],
    alt: "Process diagram of a five-step FinOps audit: 1 inventory 737 hosts across three clouds into one CSV by script in about 20 minutes, 2 bucket each host as decommission, rightsize, ask or keep by rule, 3 price the buckets from the billing export, 4 buy commitments last on the surviving fleet, 5 re-run monthly and post the diff to Slack. Savings ranked: decommission largest, then rightsizing, orphaned resources, and commitments last.",
    caption: "The order is the point: cleanup first, commitments last, and the job keeps running.",
  },

  "zero-downtime-datacenter-to-aws-migration": {
    cover: { label: "AWS migration", title: "Zero-downtime datacenter to AWS: golden AMIs, DMS, Direct Connect", accent: "~40 instances moved · 0 downtime", sub: "blog.nubicode.com" },
    diagram: [1200, 780, "Datacenter → AWS, zero downtime", "Compute first, data second, cutover third, decompose fourth",
      [
        node(440, 132, 320, 70, "Route 53 weighted records", "TTL 60 s · DC 100 → 0 · AWS 0 → 100", "accent"),
        group(60, 240, 330, 350, "Datacenter · Ireland"),
        node(85, 285, 280, 80, "Web fleet", ["~40 hand-built Windows", ".NET monolith · IIS"]),
        node(85, 400, 280, 80, "SQL Server", "transactional + reporting load"),
        text(225, 540, "read-only for 48 h after cutover", { size: 13, weight: 600, fill: T.ink2, anchor: "middle" }),
        text(225, 560, "(rollback path, unused)", { size: 12.5, fill: T.ink3, anchor: "middle" }),
        group(620, 240, 520, 350, "AWS Organizations · multi-account"),
        node(645, 285, 220, 80, "Golden AMIs", ["Packer · tagged GitSha", "built on every merge"]),
        node(895, 285, 220, 80, "Auto Scaling Groups", ["behind ALB", "instance refresh deploys"]),
        node(645, 400, 220, 80, "AWS DMS", ["full load + CDC", "nightly row + checksum"]),
        node(895, 400, 220, 80, "RDS SQL Server", "production account"),
        node(895, 505, 220, 70, "Amazon Redshift", "analytics account"),
        arrow([[865, 325], [895, 325]]),
        arrow([[865, 440], [895, 440]]),
        arrow([[1005, 480], [1005, 505]]),
        arrow([[365, 440], [645, 440]], { label: "Direct Connect · private" }),
        arrow([[520, 202], [520, 222], [310, 222], [310, 285]], { color: T.ink3, label: "100 → 0", lx: 415, ly: 222 }),
        arrow([[680, 202], [680, 222], [1005, 222], [1005, 285]], { label: "0 → 100", lx: 860, ly: 222 }),
        pill(60, 630, 250, 1, "Compute", "golden AMIs, disposable fleet"),
        pill(338, 630, 250, 2, "Data", "DMS + CDC over Direct Connect"),
        pill(616, 630, 250, 3, "Cutover", "freeze, zero lag, flip weights"),
        pill(894, 630, 246, 4, "Decompose", "services onto EKS, after"),
        arrow([[310, 656], [338, 656]]), arrow([[588, 656], [616, 656]]), arrow([[866, 656], [894, 656]]),
      ].join("")],
    alt: "Migration architecture diagram: Route 53 weighted records with a 60-second TTL shift traffic from an Ireland datacenter (about 40 hand-built Windows .NET instances and SQL Server) to an AWS multi-account setup. Packer golden AMIs feed Auto Scaling Groups behind an ALB; AWS DMS replicates SQL Server over Direct Connect with full load plus CDC into RDS SQL Server, which feeds Amazon Redshift in the analytics account. Phases: compute, data, cutover, then decompose onto EKS.",
    caption: "Weighted DNS moved users; DMS over Direct Connect kept the data in sync until the flip.",
  },
  "lightllm-inference-kubernetes": {
    cover: { label: "AI infrastructure", title: "Self-hosted LLM inference on Kubernetes with LightLLM", accent: "Continuous batching. No per-token API bill.", sub: "blog.nubicode.com" },
    diagram: [1200, 720, "AI infrastructure", "LLM inference on Kubernetes with LightLLM",
      [
        text(60, 150, "CALLERS", { size: 11.5, weight: 700, fill: T.accent, ls: 0.08 }),
        node(60, 170, 200, 64, "MCP gateway", "routes agent tool calls"),
        node(60, 262, 200, 64, "Eval / batch jobs", "offline scoring, embeddings"),
        group(300, 130, 840, 510, "Kubernetes cluster"),
        node(330, 262, 150, 64, "ClusterIP Service", "no public route"),
        arrow([[260, 202], [295, 202], [295, 294], [330, 294]]),
        arrow([[260, 294], [330, 294]]),
        node(530, 170, 260, 250, "", [], "accent"),
        text(660, 198, "lightllm-server", { size: 17, weight: 700, fill: T.accent, anchor: "middle" }),
        text(660, 216, "Deployment · GPU node pool", { size: 13.5, anchor: "middle" }),
        pill(548, 236, 224, 1, "Continuous batching", "new requests join mid-batch"),
        pill(548, 294, 224, 2, "Paged KV cache", "no reserved-but-idle memory"),
        pill(548, 352, 224, 3, "OpenAI-compatible", "/v1/chat/completions"),
        arrow([[480, 294], [530, 294]]),
        group(840, 150, 280, 330, "GPU node pool · tainted"),
        node(865, 188, 230, 72, "pod 0", "1× A10G · model in GPU mem"),
        node(865, 288, 230, 72, "pod 1", "1× A10G · scaled by KEDA"),
        node(865, 388, 230, 72, "model-loader initContainer", "pulls weights from S3/GCS once"),
        arrow([[790, 250], [825, 250], [825, 224], [865, 224]]),
        arrow([[790, 324], [865, 324]]),
        arrow([[790, 390], [825, 390], [825, 424], [865, 424]], { color: T.ink3 }),
        node(530, 530, 260, 76, "KEDA ScaledObject", "scales on queue_depth, not CPU"),
        arrow([[660, 420], [660, 530]], { label: "queue_depth metric" }),
        node(865, 530, 230, 76, "OTel → dual-cloud pipeline", "ttft · tokens/s · queue_depth"),
        arrow([[980, 530], [980, 460]], { color: T.ink3 }),
      ].join("")],
    alt: "Architecture diagram: the MCP gateway and internal batch jobs call a ClusterIP Service with no public route, which load-balances to a lightllm-server Deployment running continuous batching and a paged KV cache behind an OpenAI-compatible API. The Deployment runs on a tainted GPU node pool where each pod uses one GPU and loads model weights once through a model-loader initContainer that pulls from S3 or GCS. A KEDA ScaledObject watches a queue_depth metric, not CPU, to scale pod replicas, and the server emits time-to-first-token, tokens-per-second and queue depth through OpenTelemetry into the same dual-cloud pipeline used elsewhere on the platform.",
    caption: "One Service, one GPU-tainted node pool, and autoscaling that watches the queue instead of CPU.",
  },
};

// ---------- render ----------
function shot(html, out, w, h, scale) {
  const file = join(tmp, out.replace(/[\/]/g, "_") + ".html");
  writeFileSync(file, html);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
    `--force-device-scale-factor=${scale}`, `--window-size=${w},${h}`, "--virtual-time-budget=8000",
    `--screenshot=${join(root, out)}`, `file://${file}`], { stdio: "ignore" });
  if (!existsSync(join(root, out))) throw new Error(`render failed: ${out}`);
  console.log("✓", out);
}

// Index-card thumbnail: the diagram body only (no title band, no footer), drawn from the same SVG
// on a flat --bg and scaled to fit a 2:1 box with preserveAspectRatio="meet" — nothing is cropped,
// and any spare space is the same flat color as the box, so it reads as one image.
const THUMB = { w: 800, h: 400, pad: 24, top: 118, bottom: 70 }; // top/bottom: CSS px of title band / footer
function thumbPage(W, H, body) {
  const vb = `${-THUMB.pad} ${THUMB.top - THUMB.pad} ${W + THUMB.pad * 2} ${H - THUMB.top - THUMB.bottom + THUMB.pad * 2}`;
  return `<!doctype html><html><head>${head}</head><body>
  <svg xmlns="http://www.w3.org/2000/svg" width="${THUMB.w}" height="${THUMB.h}" viewBox="${vb}" preserveAspectRatio="xMidYMid meet">
  ${defs()}<rect x="-9999" y="-9999" width="99999" height="99999" fill="${T.bg}"/>${body}</svg></body></html>`;
}
async function thumb(slug, W, H, body) {
  const out = `public/images/${slug}/diagram-thumb.png`;
  shot(thumbPage(W, H, body), out, THUMB.w, THUMB.h, 1.5);
  const { default: sharp } = await import("sharp");
  const buf = await sharp(join(root, out)).png({ compressionLevel: 9, palette: true }).toBuffer();
  writeFileSync(join(root, out), buf);
}

export { posts };
// Share image for the blog itself (homepage, 404, any page without a post cover).
const SITE_COVER = { label: "Engineering blog", title: "Nearshore Platform Notes", accent: "Real numbers, real configs, anonymized clients.", sub: "blog.nubicode.com",
  chips: ["Kubernetes", "GitOps", "AI agents", "MCP", "LLM inference", "Observability", "FinOps", "Cloud migrations"] };

// Usage: node scripts/render-images.mjs [--thumbs-only | --stories-only | --site-only] [slug ...]
const args = process.argv.slice(2);
const thumbsOnly = args.includes("--thumbs-only");
const storiesOnly = args.includes("--stories-only");
const siteOnly = args.includes("--site-only");
const only = args.filter((a) => !a.startsWith("--"));
if (import.meta.url === `file://${process.argv[1]}`) {
  if (siteOnly || (!thumbsOnly && !storiesOnly && !only.length)) shot(coverPage(SITE_COVER), "public/images/og-blog.png", 1200, 627, 1);
  for (const [slug, p] of Object.entries(siteOnly ? {} : posts)) {
    if (only.length && !only.includes(slug)) continue;
    mkdirSync(join(root, "public/images", slug), { recursive: true });
    const [W, H, eyebrow, title, body] = p.diagram;
    if (!thumbsOnly && !storiesOnly) {
      shot(coverPage(p.cover), `public/images/${slug}/cover.png`, 1200, 627, 1);
      shot(diagramPage(W, H, eyebrow, title, body), `public/images/${slug}/diagram.png`, W, H, 2);
    }
    if (!thumbsOnly) shot(storyPage(p.cover, p.diagram), `public/images/${slug}/story.png`, 1080, 1920, 1);
    if (!storiesOnly) await thumb(slug, W, H, body);
  }
}
