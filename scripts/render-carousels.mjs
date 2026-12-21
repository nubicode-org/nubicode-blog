#!/usr/bin/env node
// Renders LinkedIn document carousels (1080x1350 slides) from the data below: one PNG per slide plus a
// carousel.pdf (LinkedIn "document" posts swipe through a PDF). Output: docs/linkedin-carousels/<slug>/.
// Same DESIGN.md tokens as render-images.mjs. Every claim must come from the linked post.
//
// Usage: node scripts/render-carousels.mjs [slug ...]   (needs Google Chrome + network for Inter)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = join(root, "node_modules", ".cache", "render-carousels");
mkdirSync(tmp, { recursive: true });
const CHROME = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LOGO = `file://${join(root, "public/logos/NubiCode responsive-03.png")}`;
const T = { bg: "#F0F2F7", ink: "#1A1A2E", ink2: "#3A3A5E", ink3: "#9CA3AF", accent: "#4768F2", accent2: "#6B8EFF", line: "#D5D9E8", light: "rgba(71,104,242,.12)" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const carousels = {
  "finops-audit-737-hosts": {
    label: "FinOps",
    slides: [
      { kind: "cover", title: "737 hosts. Three clouds. One script.", sub: "How we found the savings before buying a single Savings Plan" },
      { head: "Inventory by script", body: "Every host across three clouds into one CSV, in about 20 minutes. Not a spreadsheet project.", stat: "737 hosts" },
      { head: "Bucket by evidence", list: ["Keep", "Rightsize", "Decommission", "Ask"], body: "Rules, not opinions. Two weeks later, the “ask” bucket was under 5%." },
      { head: "Price the buckets", list: ["1. Decommission", "2. Rightsize", "3. Orphans: storage, NAT, load balancers", "4. Commitments"], body: "Cleanup beats commitments." },
      { head: "Commit last", body: "Savings Plans and committed-use discounts on the surviving fleet only, about six weeks in." },
      { head: "Make it a cron job", body: "The deliverable is a re-runnable job, not a PDF." },
      { kind: "cta", title: "Full method, script and buckets", sub: "blog.nubicode.com/finops-audit-737-hosts" },
    ],
  },
  "zero-downtime-datacenter-to-aws-migration": {
    label: "Migration",
    slides: [
      { kind: "cover", title: "Zero downtime. ~40 instances. Datacenter to AWS.", sub: "How the cutover went unnoticed" },
      { head: "Make servers disposable", body: "Golden AMIs and Auto Scaling Groups replaced ~40 hand-built instances." },
      { head: "Keep the data in sync", body: "Database replication with a checksum job, until lag sat near zero for days." },
      { head: "Run both sides", body: "Two weeks live in parallel: synthetic traffic first, then a small share of real reads through weighted DNS, with the same dashboards on both sides." },
      { head: "Cut over", list: ["Freeze writes for the final catch-up (minutes)", "Confirm zero lag, run the checksum once more", "Flip weights to 100% AWS"], body: "TTLs were lowered to 60 seconds a week earlier." },
      { head: "Keep the way back", body: "The datacenter stayed read-only for 48 hours as a rollback. It went unused.", stat: "0 downtime" },
      { kind: "cta", title: "The full runbook and what we'd change", sub: "blog.nubicode.com/zero-downtime-datacenter-to-aws-migration" },
    ],
  },
  "gitops-argocd-zero-drift": {
    label: "GitOps",
    slides: [
      { kind: "cover", title: "0 config drift incidents in 9 months", sub: "GitOps with ArgoCD across multi-cloud Kubernetes" },
      { head: "No other path", body: "No human kubectl write access to production. Break-glass is a time-boxed, audited role, and ArgoCD reverts changes anyway." },
      { head: "Version every chart", body: "Semver Helm charts published by GitHub Actions to an OCI registry. Each cluster pins a version." },
      { head: "Self-heal and prune", body: "ArgoCD puts the cluster back to what Git says and removes what Git no longer lists." },
      { head: "Bootstrap every cluster the same way", body: "App-of-apps. A new cluster is up in under an hour once the infrastructure exists." },
      { head: "Alert on the loop", body: "One alert mattered: any app OutOfSync for more than 10 minutes." },
      { kind: "cta", title: "The full setup, with config", sub: "blog.nubicode.com/gitops-argocd-zero-drift" },
    ],
  },
  "prevent-bad-actors-breaking-cloud-account-application": {
    label: "Cloud security",
    slides: [
      { kind: "cover", title: "Is your cloud account one leaked key from a breach?", sub: "Ten yes-or-no questions" },
      { head: "Identity", list: ["1. MFA on root and every admin?", "2. Zero long-lived access keys in CI?", "3. No role or agent with full admin?", "4. Secret scanning with push protection?", "5. Every AI agent on its own limited identity?"] },
      { head: "Guardrails, detection, recovery", list: ["6. Org policies protect logging and block root?", "7. Public storage blocked for the whole account?", "8. Alert within minutes on root sign-in?", "9. Backups in another account, deletion locked?", "10. Key revocation and restore timed this quarter?"] },
      { head: "Your score", body: "Fewer than eight yes answers means the account relies on nobody making a mistake." },
      { kind: "cta", title: "Fixes, snippets and sources", sub: "blog.nubicode.com/prevent-bad-actors-breaking-cloud-account-application" },
    ],
  },
};

const css = `<meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
@page{size:1080px 1350px;margin:0}
html,body{background:${T.bg};font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:${T.ink}}
.slide{width:1080px;height:1350px;position:relative;overflow:hidden;page-break-after:always;break-after:page;
 background:radial-gradient(800px 700px at 0% 0%,rgba(71,104,242,.20),transparent 62%),radial-gradient(800px 700px at 100% 100%,rgba(107,142,255,.20),transparent 60%),${T.bg}}
.panel{position:absolute;inset:48px;border-radius:32px;background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.7);padding:72px 72px 56px;display:flex;flex-direction:column}
.label{align-self:flex-start;font-size:22px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${T.accent};background:${T.light};border-radius:50px;padding:10px 24px}
h1{margin-top:56px;font-size:92px;line-height:1.06;font-weight:900;letter-spacing:-.03em}
h2{margin-top:56px;font-size:72px;line-height:1.08;font-weight:900;letter-spacing:-.025em}
.stat{margin-top:36px;font-size:120px;font-weight:900;letter-spacing:-.03em;color:${T.accent};line-height:1}
.sub{margin-top:36px;font-size:38px;line-height:1.35;font-weight:600;color:${T.accent}}
.body{margin-top:40px;font-size:40px;line-height:1.4;color:${T.ink2}}
ul{margin-top:44px;padding:0;list-style:none;display:flex;flex-direction:column;gap:20px}
li{font-size:34px;font-weight:700;line-height:1.25;background:rgba(255,255,255,.8);border:1px solid ${T.line};border-radius:22px;padding:20px 28px}
.foot{margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end}
.foot img{height:56px}.foot span{font-size:26px;font-weight:700;color:${T.ink3}}
.cta-url{margin-top:44px;font-size:32px;font-weight:800;color:${T.accent};word-break:normal;overflow-wrap:break-word}
.pill{margin-top:48px;align-self:flex-start;background:linear-gradient(135deg,${T.accent},${T.accent2});color:#fff;font-size:34px;font-weight:800;border-radius:60px;padding:26px 48px}
</style>`;

function slideHtml(c, s, i, n) {
  const num = `<span>${i + 1} / ${n}</span>`;
  const foot = `<div class="foot"><img src="${LOGO}" alt="">${num}</div>`;
  if (s.kind === "cover")
    return `<div class="slide"><div class="panel"><div class="label">${esc(c.label)}</div><h1>${esc(s.title)}</h1><div class="sub">${esc(s.sub)}</div><div class="foot"><img src="${LOGO}" alt=""><span>Swipe →</span></div></div></div>`;
  if (s.kind === "cta")
    return `<div class="slide"><div class="panel"><div class="label">${esc(c.label)}</div><h2>${esc(s.title)}</h2><div class="cta-url">${esc(s.sub)}</div><div class="pill">Book an architecture review</div>${foot}</div></div>`;
  return `<div class="slide"><div class="panel"><div class="label">${esc(c.label)}</div><h2>${esc(s.head)}</h2>${s.stat ? `<div class="stat">${esc(s.stat)}</div>` : ""}${s.list ? `<ul>${s.list.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}${s.body ? `<p class="body">${esc(s.body)}</p>` : ""}${foot}</div></div>`;
}

const run = (args) => execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--no-sandbox", "--virtual-time-budget=8000", ...args], { stdio: "ignore" });

const want = process.argv.slice(2);
for (const [slug, c] of Object.entries(carousels)) {
  if (want.length && !want.includes(slug)) continue;
  const out = join(root, "docs", "linkedin-carousels", slug);
  mkdirSync(out, { recursive: true });
  const n = c.slides.length;
  const htmls = c.slides.map((s, i) => slideHtml(c, s, i, n));
  htmls.forEach((h, i) => {
    const f = join(tmp, `${slug}-${i + 1}.html`);
    writeFileSync(f, `<!doctype html><html><head>${css}</head><body>${h}</body></html>`);
    run([`--force-device-scale-factor=1`, `--window-size=1080,1350`, `--screenshot=${join(out, `slide-${String(i + 1).padStart(2, "0")}.png`)}`, `file://${f}`]);
  });
  const all = join(tmp, `${slug}-all.html`);
  writeFileSync(all, `<!doctype html><html><head>${css}</head><body>${htmls.join("")}</body></html>`);
  run([`--print-to-pdf=${join(out, "carousel.pdf")}`, "--no-pdf-header-footer", `file://${all}`]);
  console.log(`✓ docs/linkedin-carousels/${slug} (${n} slides + carousel.pdf)`);
}
