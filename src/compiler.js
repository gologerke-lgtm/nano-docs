const fs = require("node:fs");
const path = require("node:path");

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseInline(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, "<a href=\"$2\">$1</a>");
  return out;
}

function markdownToHtml(md) {
  const lines = String(md).replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let inCode = false;
  let codeLang = "";
  let codeLines = [];
  let inList = false;
  let inTable = false;

  const closeList = () => { if (inList) { html.push("</ul>"); inList = false; } };
  const closeTable = () => { if (inTable) { html.push("</tbody></table>"); inTable = false; } };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      closeList();
      closeTable();
      if (!inCode) {
        inCode = true;
        codeLang = line.trim().slice(3).trim() || "text";
        codeLines = [];
      } else {
        inCode = false;
        html.push("<div class=\"code-wrap\"><div class=\"code-head\"><span>" + escapeHtml(codeLang) + "</span><button onclick=\"copyCode(this)\">Copy</button></div><pre><code>" + escapeHtml(codeLines.join("\n")) + "</code></pre></div>");
      }
      continue;
    }

    if (inCode) { codeLines.push(line); continue; }
    if (!line.trim()) { closeList(); closeTable(); continue; }

    const hMatch = line.match(/^(#{1,4})\s+(.+)$/);
    if (hMatch) {
      closeList();
      closeTable();
      const level = hMatch[1].length;
      const slug = hMatch[2].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      html.push("<h" + level + " id=\"" + slug + "\">" + parseInline(hMatch[2]) + "</h" + level + ">");
      continue;
    }

    if (line.startsWith("> ")) {
      closeList();
      closeTable();
      html.push("<blockquote>" + parseInline(line.slice(2)) + "</blockquote>");
      continue;
    }

    if (line.trim().startsWith("|") && line.trim().endsWith("|")) {
      closeList();
      const cells = line.trim().slice(1, -1).split("|").map((c) => c.trim());
      if (cells.every((c) => /^:?-+:?$/.test(c))) continue;
      if (!inTable) {
        inTable = true;
        html.push("<table><thead><tr>" + cells.map((c) => "<th>" + parseInline(c) + "</th>").join("") + "</tr></thead><tbody>");
      } else {
        html.push("<tr>" + cells.map((c) => "<td>" + parseInline(c) + "</td>").join("") + "</tr>");
      }
      continue;
    } else {
      closeTable();
    }

    const liMatch = line.match(/^\s*[-*]\s+(.+)$/);
    if (liMatch) {
      if (!inList) { inList = true; html.push("<ul>"); }
      html.push("<li>" + parseInline(liMatch[1]) + "</li>");
      continue;
    } else {
      closeList();
    }

    html.push("<p>" + parseInline(line) + "</p>");
  }

  closeList();
  closeTable();
  return html.join("\n");
}

function renderPage({ title, siteTitle, nav, contentHtml, searchIndexJson }) {
  const navHtml = nav
    .map((item) => "<a class=\"nav-link " + (item.active ? "active" : "") + "\" href=\"" + item.href + "\">" + escapeHtml(item.title) + "</a>")
    .join("\n");

  return [
    "<!DOCTYPE html>",
    "<html lang=\"en\"><head><meta charset=\"UTF-8\" /><meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\" />",
    "<title>" + escapeHtml(title) + " - " + escapeHtml(siteTitle) + "</title>",
    "<style>",
    ":root { --bg: #0f172a; --sidebar: #1e293b; --accent: #38bdf8; --text: #f8fafc; --muted: #94a3b8; --border: #334155; }",
    "* { box-sizing: border-box; }",
    "body { margin: 0; font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); display: flex; min-height: 100vh; }",
    "aside { width: 260px; background: var(--sidebar); border-right: 1px solid var(--border); padding: 20px 16px; flex-shrink: 0; }",
    ".brand { font-size: 1.15rem; font-weight: 800; color: var(--accent); margin-bottom: 14px; display: block; text-decoration: none; }",
    "input.search { width: 100%; padding: 8px 10px; border-radius: 8px; border: 1px solid var(--border); background: #0f172a; color: var(--text); margin-bottom: 14px; font-size: 0.85rem; }",
    ".nav-link { display: block; padding: 8px 10px; border-radius: 8px; color: var(--muted); text-decoration: none; font-size: 0.9rem; margin-bottom: 4px; }",
    ".nav-link:hover, .nav-link.active { background: #0f172a; color: var(--accent); font-weight: 600; }",
    "main { flex: 1; padding: 32px 40px; max-width: 860px; line-height: 1.65; }",
    "h1, h2, h3 { color: #f1f5f9; border-bottom: 1px solid var(--border); padding-bottom: 6px; }",
    "a { color: var(--accent); }",
    "code { background: #1e293b; padding: 2px 6px; border-radius: 5px; font-family: ui-monospace, Menlo, monospace; font-size: 0.86em; color: #7dd3fc; }",
    ".code-wrap { background: #020617; border: 1px solid var(--border); border-radius: 10px; margin: 14px 0; overflow: hidden; }",
    ".code-head { display: flex; justify-content: space-between; align-items: center; padding: 6px 12px; background: #1e293b; font-size: 0.75rem; color: var(--muted); }",
    ".code-head button { background: #334155; color: var(--text); border: none; border-radius: 6px; padding: 3px 8px; cursor: pointer; font-size: 0.72rem; }",
    "pre { margin: 0; padding: 14px; overflow-x: auto; }",
    "pre code { background: transparent; padding: 0; color: #e2e8f0; }",
    "blockquote { border-left: 4px solid var(--accent); margin: 14px 0; padding: 8px 16px; background: #1e293b; border-radius: 0 8px 8px 0; color: #cbd5e1; }",
    "table { width: 100%; border-collapse: collapse; margin: 16px 0; }",
    "th, td { border: 1px solid var(--border); padding: 9px 12px; text-align: left; }",
    "th { background: #1e293b; }",
    "#searchResults { display: none; background: #0f172a; border: 1px solid var(--border); border-radius: 8px; padding: 8px; margin-bottom: 14px; }",
    "#searchResults a { display: block; padding: 6px; font-size: 0.82rem; text-decoration: none; border-bottom: 1px solid #1e293b; }",
    "@media (max-width: 720px) { body { flex-direction: column; } aside { width: 100%; border-right: none; border-bottom: 1px solid var(--border); } main { padding: 20px; } }",
    "</style></head><body>",
    "<aside><a class=\"brand\" href=\"index.html\">" + escapeHtml(siteTitle) + "</a>",
    "<input class=\"search\" id=\"searchBox\" placeholder=\"Search docs...\" oninput=\"runSearch(this.value)\" />",
    "<div id=\"searchResults\"></div><nav>" + navHtml + "</nav></aside>",
    "<main>" + contentHtml + "</main>",
    "<script>",
    "const SEARCH_INDEX = " + searchIndexJson + ";",
    "function copyCode(btn) { const t = btn.closest(\".code-wrap\").querySelector(\"code\").textContent; navigator.clipboard.writeText(t); btn.textContent = \"Copied!\"; setTimeout(() => (btn.textContent = \"Copy\"), 1200); }",
    "function runSearch(q) { const box = document.getElementById(\"searchResults\"); const term = q.trim().toLowerCase(); if (!term) { box.style.display = \"none\"; return; } const hits = SEARCH_INDEX.filter(p => p.title.toLowerCase().includes(term) || p.text.toLowerCase().includes(term)); box.style.display = \"block\"; box.innerHTML = hits.length ? hits.map(h => \"<a href=\" + JSON.stringify(h.href) + \"><strong>\" + h.title + \"</strong></a>\").join(\"\") : \"<div style=\\\"font-size:0.8rem;color:#94a3b8;padding:4px;\\\">No matches</div>\"; }",
    "</script></body></html>"
  ].join("\n");
}

function buildSite({ inputDir, outputDir, siteTitle = "NanoDocs" }) {
  fs.mkdirSync(outputDir, { recursive: true });
  const files = fs.readdirSync(inputDir).filter((f) => f.endsWith(".md")).sort((a, b) => {
    if (a.toLowerCase() === "index.md" || a.toLowerCase() === "readme.md") return -1;
    if (b.toLowerCase() === "index.md" || b.toLowerCase() === "readme.md") return 1;
    return a.localeCompare(b);
  });

  const pages = files.map((file) => {
    const raw = fs.readFileSync(path.join(inputDir, file), "utf8");
    const h1 = raw.match(/^#\s+(.+)$/m);
    const base = file.replace(/\.md$/i, "");
    const outName = base.toLowerCase() === "readme" ? "index.html" : base.toLowerCase() + ".html";
    const title = h1 ? h1[1].trim() : base;
    return { file, outName, title, raw, contentHtml: markdownToHtml(raw) };
  });

  const searchIndexJson = JSON.stringify(pages.map((p) => ({ title: p.title, href: p.outName, text: p.raw.slice(0, 2000) })));

  for (const page of pages) {
    const nav = pages.map((p) => ({ title: p.title, href: p.outName, active: p.outName === page.outName }));
    fs.writeFileSync(path.join(outputDir, page.outName), renderPage({ title: page.title, siteTitle, nav, contentHtml: page.contentHtml, searchIndexJson }));
  }

  return { pagesCount: pages.length, outputDir };
}

module.exports = { markdownToHtml, buildSite, parseInline };
