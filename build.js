"use strict";
// All paths in the source templates are relative to src/.
async function assemble(read, options = {}) {
  const standalone = options.standalone !== false;
  const files = new Map();
  const dataUriToken = /data:[^"')\s]+;base64,\{\{base64:([a-zA-Z0-9_.\/-]+)\}\}/g;
  const token = /\{\{(base64:)?([a-zA-Z0-9_.\/-]+)\}\}/g;
  async function load(name, binary = false, parents = []) {
    if (name.startsWith("/") || name.includes("..") || parents.includes(name))
      throw Error("Invalid include: " + name);
    const cacheKey = (binary ? "b:" : "t:") + name;
    if (files.has(cacheKey)) return files.get(cacheKey);
    const bytes = await read(name);
    if (!bytes) throw Error("Missing file: " + name);
    let content;
    if (binary) {
      let raw = "";
      for (let i = 0; i < bytes.length; i += 16384)
        raw += String.fromCharCode(...bytes.subarray(i, i + 16384));
      content = btoa(raw);
    } else {
      content = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
      if (!standalone) {
        content = content.replace(dataUriToken, (_, assetPath) => "src/" + assetPath);
      }
      const refs = new Map();
      for (const [key, kind, child] of content.matchAll(token))
        refs.set(key, await load(child, !!kind, parents.concat(name)));
      if (refs.size) content = content.replace(token, key => refs.get(key));
      if (name.endsWith(".json")) {
        try { JSON.parse(content); } catch (e) { throw Error(name + ": " + e.message); }
        if (name !== "data/associations.json")
          content = content.replace(/"(?:[^"\\]|\\.)*"|\s+/g, v => v[0] === '"' ? v : "");
        content = content.replace(/<\/script/gi, v => "<\\/" + v.slice(2));
      }
    }
    files.set(cacheKey, content);
    return content;
  }
  return load("template.html");
}

if (typeof module !== "undefined" && module.exports) {
  module.exports = assemble;
  if (require.main === module) {
    const fs = require("node:fs/promises"), path = require("node:path");
    const version = data => require("node:crypto").createHash("sha256").update(data).digest("hex").slice(0,12);
    const readSrc = name => fs.readFile(path.join(__dirname, "src", name));
    (async () => {
      // 1. Always build the self-contained single-file archive (PROPEL_Cancer.html)
      const standaloneHtml = await assemble(readSrc, { standalone: true });
      await fs.writeFile(path.join(__dirname, "PROPEL_Cancer.html"), standaloneHtml);

      if (process.argv.includes("--standalone")) {
        await fs.writeFile(path.join(__dirname, "index.html"), standaloneHtml);
        return;
      }

      // 2. Build the fast, modular web version (index.html + src/data/web-bundle.js)
      let webHtml = await assemble(readSrc, { standalone: false });
      const dataBlocks = {};
      const jsonTagRe = /<script id="([^"]+)" type="application\/json">([\s\S]*?)<\/script>/g;
      webHtml = webHtml.replace(jsonTagRe, (_, id, jsonText) => {
        dataBlocks[id] = jsonText.trim();
        return "";
      });
      const bundleJs = "window.__PROPEL_DATA__={" +
        Object.entries(dataBlocks).map(([k, v]) => JSON.stringify(k) + ":" + JSON.stringify(v)).join(",") +
        "};\n";
      await fs.writeFile(path.join(__dirname, "src", "data", "web-bundle.js"), bundleJs);

      // Vercel caches these static paths as immutable across site updates.
      const workflow = "assets/study-design.png";
      webHtml = webHtml.replace("src/" + workflow, "src/" + workflow + "?v=" + version(await readSrc(workflow)));
      const d3Text = await fs.readFile(path.join(__dirname, "src", "vendor", "d3.v7.min.js"), "utf-8");
      webHtml = webHtml.replace(
        "<script>" + d3Text + "</script>",
        '<script src="src/data/web-bundle.js?v=' + version(bundleJs) + '"></script><script src="src/vendor/d3.v7.min.js"></script>'
      );
      await fs.writeFile(path.join(__dirname, "index.html"), webHtml);
    })().catch(e => { console.error(e.message); process.exitCode = 1; });
  }
} else {
  const input = document.getElementById("files"), link = document.getElementById("save");
  const statusBox = document.getElementById("status");
  input.onchange = async () => {
    if (link.href) URL.revokeObjectURL(link.href);
    link.hidden = true;
    const list = new Map(Array.from(input.files, f => [f.webkitRelativePath.split("/").slice(1).join("/"), f]));
    statusBox.textContent = "正在合并…";
    try {
      const html = await assemble(async name => {
        const file = list.get(name) || list.get("src/" + name);
        if (file) return new Uint8Array(await file.arrayBuffer());
      }, { standalone: true });
      link.href = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
      link.hidden = false;
      statusBox.textContent = "已生成";
    } catch (e) { statusBox.textContent = e.message; }
    input.value = "";
  };
}
