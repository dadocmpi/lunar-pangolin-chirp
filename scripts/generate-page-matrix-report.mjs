// ============================================================================
// generate-page-matrix-report — renders docs/design-verification.md from the
// docs/qa/page-matrix.json captured by scripts/design-page-matrix.mjs.
//
//   node scripts/generate-page-matrix-report.mjs
// ============================================================================

import fs from "node:fs";

const json = JSON.parse(fs.readFileSync("docs/qa/page-matrix.json", "utf8"));
const rows = json.rows;
const homeRef = json.homeReference;

const status = (ok) => (ok ? "✅" : "❌");

let md = `# Design verification matrix — every page vs the home standard

Generated ${json.generatedAt} from \`docs/qa/page-matrix.json\` (captured by
\`scripts/design-page-matrix.mjs\` against a mock build served on
\`BASE_URL=${json.base}\`). Home is the measured reference: page title
\`t-hero\` = **${homeRef[390]?.h1Size}px mobile / ${homeRef[1440]?.h1Size}px desktop**.

A page **matches the home standard** when, at that viewport, it has exactly one
h1 at the same role size, an h2 at the section role size, no horizontal
overflow, no text below 12px, no clipped text, no leaked i18n keys, no broken
images and no console/page errors. **Languages** passes when all 11 locales
render with the correct \`lang\`/RTL \`dir\`, no raw keys, a title and no
overflow.

| Page | Path | Access | Home desktop | Home mobile | 11 languages | Desktop | Mobile |
| --- | --- | --- | --- | --- | --- | --- | --- |

`;

for (const r of rows) {
  md += `| ${r.label} | \`${r.path}\` | ${r.access} | ${status(r.matchesDesktop)} | ${status(r.matchesMobile)} | ${status(r.languagesOk)} | [PNG](${r.desktopShot.replace("docs/", "")}) | [PNG](${r.mobileShot.replace("docs/", "")}) |\n`;
}

const bad = rows.filter((r) => !(r.matchesDesktop && r.matchesMobile && r.languagesOk));
md += `\n**${rows.length - bad.length} / ${rows.length} pages fully pass** (desktop + mobile + 11 languages).\n`;

if (bad.length) {
  md += `\n### Remaining issues\n\n`;
  for (const r of bad) {
    md += `- **${r.label}** — desktop issues ${r.desktopIssues}, mobile issues ${r.mobileIssues}, language issues: ${r.langIssues.join(", ") || "none"}\n`;
  }
}

md += `\n## Design-token audit\n\n${json.tokenAudit.ok
  ? "No legacy gold/panel tokens in page-owned files (frozen home components are the reference)."
  : `Legacy tokens remaining in: ${json.tokenAudit.files.join(", ")}`}

Screenshots: \`assets/verification/*-desktop.png\` / \`*-mobile.png\`.
Machine-readable report: \`qa/page-matrix.json\`.
`;

fs.writeFileSync("docs/design-verification.md", md);
console.log(`wrote docs/design-verification.md (${rows.length} rows)`);