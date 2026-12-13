const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { markdownToHtml, buildSite } = require("../src/compiler");

test("markdownToHtml converts headings, bold, code, lists, and tables", () => {
  const md = "# Title\n\nHello **world** with `code`.\n\n- Item A\n- Item B\n\n| Col1 | Col2 |\n| --- | --- |\n| Val1 | Val2 |";
  const out = markdownToHtml(md);
  assert.match(out, /<h1 id="title">Title<\/h1>/);
  assert.match(out, /<strong>world<\/strong>/);
  assert.match(out, /<code>code<\/code>/);
  assert.match(out, /<li>Item A<\/li>/);
  assert.match(out, /<td>Val1<\/td>/);
});

test("buildSite generates HTML pages with navigation and search index", () => {
  const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), "nanodocs-"));
  try {
    const res = buildSite({
      inputDir: path.join(__dirname, "../docs"),
      outputDir: tmpOut,
      siteTitle: "TestDocs"
    });
    assert.equal(res.pagesCount, 2);
    const indexHtml = fs.readFileSync(path.join(tmpOut, "index.html"), "utf8");
    assert.match(indexHtml, /NanoDocs Overview/);
    assert.match(indexHtml, /ecosystem\.html/);
  } finally {
    fs.rmSync(tmpOut, { recursive: true, force: true });
  }
});
