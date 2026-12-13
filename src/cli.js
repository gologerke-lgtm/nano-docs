#!/usr/bin/env node
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { buildSite } = require("./compiler");

const args = process.argv.slice(2);
const cmd = args[0] || "serve";
const inputDir = path.resolve(args[1] || "docs");
const outputDir = path.resolve(args[2] || "dist");
const port = Number(process.env.PORT || 4600);

const res = buildSite({ inputDir, outputDir, siteTitle: process.env.SITE_TITLE || "NanoDocs" });
console.log(`Built ${res.pagesCount} documentation page(s) -> ${res.outputDir}`);

if (cmd === "serve") {
  const mime = { ".html": "text/html", ".css": "text/css", ".js": "application/javascript", ".json": "application/json" };
  const server = http.createServer((req, res) => {
    const reqPath = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    const filePath = path.join(outputDir, reqPath);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath);
      res.writeHead(200, { "Content-Type": `${mime[ext] || "text/plain"}; charset=utf-8` });
      return fs.createReadStream(filePath).pipe(res);
    }
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("404 Not Found");
  });

  server.listen(port, () => {
    console.log(`NanoDocs live server running on http://localhost:${port}`);
  });
}
