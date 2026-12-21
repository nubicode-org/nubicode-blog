#!/usr/bin/env node
// Renders single-image LinkedIn cards (1200x627 layout, exported at 2x) to docs/linkedin-cards/<id>.png.
// Same DESIGN.md tokens as render-images.mjs. Minimal on purpose: one number or one short
// statement, one sentence, one source. No code. Every number needs a named source or a NubiCode proof point.
//
// Usage: node scripts/render-linkedin-cards.mjs [id ...]   (needs Google Chrome + network for Inter)
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const tmp = join(root, "node_modules", ".cache", "render-linkedin-cards");
const out = join(root, "docs", "linkedin-cards");
mkdirSync(tmp, { recursive: true });
mkdirSync(out, { recursive: true });
const CHROME = process.env.CHROME_BIN || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const LOGO = `file://${join(root, "public/logos/NubiCode responsive-03.png")}`;
const T = { bg: "#F0F2F7", ink: "#1A1A2E", ink2: "#3A3A5E", accent: "#4768F2", light: "rgba(71,104,242,.12)" };
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// label: RISK | LOSS | COST | GAIN | WIN. big: the one accent number. line: one plain sentence. source: who says so.
// Statement cards use `say` + `line` instead of a number.
const cards = {
  "leaked-key-51-seconds": { label: "Risk", big: "51 seconds", line: "until a leaked cloud key was used.", source: "Median in one university experiment with decoy keys, via Cloud Security Alliance, 2026" },
  "breach-cost-us": { label: "Loss", big: "$11.5M", line: "Average cost of a data breach in the US.", source: "IBM Cost of a Data Breach Report 2026" },
  "win-737-hosts": { label: "Win", big: "737 hosts", line: "The biggest savings came from turning things off.", source: "NubiCode FinOps audit, 2026" },
  "agentic-projects-canceled": { label: "Risk", big: "Over 40%", line: "of agentic AI projects will be canceled by the end of 2027, Gartner predicts.", source: "Gartner press release, June 2025" },
  "ai-breach-no-access-controls": { label: "Risk", big: "92%", line: "of companies with an AI breach lacked proper AI access controls.", source: "IBM Cost of a Data Breach Report 2026" },
  "win-zero-downtime": { label: "Win", big: "0 downtime", line: "About 40 servers moved to AWS. The business stayed open.", source: "NubiCode datacenter migration" },
  "ai-support-gain": { label: "Gain", big: "+14%", line: "more support issues solved per hour with AI suggestions.", source: "Brynjolfsson, Li and Raymond, study of about 5,000 agents" },
  "win-40-percent": { label: "Win", big: "40% less", line: "infrastructure cost after moving to AWS.", source: "NubiCode team project record" },
  "ai-scam-losses": { label: "Loss", big: "$893M", line: "lost to AI-related scams in one year.", source: "FBI Internet Crime Report 2025, US complaints" },
  "cloud-waste": { label: "Cost", big: "29%", line: "of cloud spend is wasted, by companies’ own estimate.", source: "Flexera State of the Cloud 2026" },
  "downtime-per-minute": { label: "Loss", big: "$15,000", line: "a minute: what downtime costs the largest companies.", source: "Splunk, The Hidden Costs of Downtime 2026" },
  "win-zero-drift": { label: "Win", big: "9 months", line: "without one untracked change in production.", source: "NubiCode-run AI platform, zero config drift incidents" },
  "security-ai-savings": { label: "Gain", big: "$1.93M", line: "less per breach for companies that use security AI extensively.", source: "IBM Cost of a Data Breach Report 2026" },
  "untested-backup": { label: "Risk", say: "A backup you never restored is a hope.", line: "When was your last restore?" },
  "read-only-ai-faster": { label: "Gain", big: "3x faster", line: "answers, from AI that could look but not touch.", source: "CNCF member post, Oct 2026. The author sells the tool tested." },
  "ai-no-return-yet": { label: "Cost", big: "1 in 4", line: "small businesses using AI see no return yet.", source: "Bluevine, 942 US small business owners, 2026" },
  "ai-budget-ceiling": { label: "Cost", say: "Does your AI bill have a ceiling?", line: "Give every team a budget." },
  "document-work-hours": { label: "Gain", big: "69 h → 4 h", line: "of manual document work, with AI.", source: "One clinical-trial company, per AWS customer story" },
  "ai-breaches-rising": { label: "Risk", big: "13% → 21%", line: "of companies reported a breach of their own AI.", source: "IBM Cost of a Data Breach Report, 2025 to 2026" },
};

const css = `<meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}
body{width:1200px;height:627px;overflow:hidden;font-family:Inter,-apple-system,BlinkMacSystemFont,sans-serif;color:${T.ink};
 background:radial-gradient(700px 480px at 0% 0%,rgba(71,104,242,.20),transparent 62%),radial-gradient(700px 480px at 100% 100%,rgba(107,142,255,.20),transparent 60%),${T.bg}}
.panel{position:absolute;inset:28px;border-radius:24px;background:rgba(255,255,255,.62);border:1px solid rgba(255,255,255,.7);box-shadow:0 8px 32px rgba(71,104,242,.08)}
.label{position:absolute;left:76px;top:72px;font-size:18px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:${T.accent};background:${T.light};border-radius:50px;padding:9px 20px}
.mid{position:absolute;left:76px;right:76px;top:120px;bottom:128px;display:flex;flex-direction:column;justify-content:center}
.big{font-size:168px;font-weight:900;letter-spacing:-.045em;line-height:1;color:${T.accent};white-space:nowrap}
.say{font-size:84px;font-weight:900;letter-spacing:-.03em;line-height:1.05;max-width:960px}
.line{margin-top:22px;font-size:42px;font-weight:700;letter-spacing:-.015em;line-height:1.22;max-width:940px}
.say + .line{color:${T.accent}}
.say,.line,.src{text-wrap:balance}
.logo{position:absolute;left:76px;bottom:68px;height:46px}
.src{position:absolute;right:76px;bottom:70px;max-width:640px;text-align:right;font-size:20px;line-height:1.35;color:${T.ink2}}
</style>`;

const want = process.argv.slice(2);
for (const [id, c] of Object.entries(cards)) {
  if (want.length && !want.includes(id)) continue;
  const f = join(tmp, `${id}.html`);
  writeFileSync(f, `<!doctype html><html><head>${css}</head><body><div class="panel"></div><div class="label">${esc(c.label)}</div><div class="mid">${c.big ? `<div class="big">${esc(c.big)}</div>` : `<div class="say">${esc(c.say)}</div>`}<div class="line">${esc(c.line)}</div></div><img class="logo" src="${LOGO}" alt="">${c.source ? `<div class="src">${esc(c.source.startsWith("NubiCode") ? c.source : `Source: ${c.source}`)}</div>` : ""}</body></html>`);
  execFileSync(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files", "--no-sandbox", "--virtual-time-budget=8000", "--force-device-scale-factor=2", "--window-size=1200,627", `--screenshot=${join(out, `${id}.png`)}`, `file://${f}`], { stdio: "ignore" });
  console.log(`✓ docs/linkedin-cards/${id}.png`);
}
