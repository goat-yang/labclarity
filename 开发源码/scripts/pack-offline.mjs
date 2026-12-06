import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
let html = await readFile("dist/index.html", "utf8");
const script = html.match(/<script[^>]+src="([^"]+)"[^>]*><\/script>/);
const style = html.match(/<link[^>]+href="([^"]+\.css)"[^>]*>/);
if (!script || !style) throw new Error("Expected one bundled JS and CSS entry");
const js = await readFile(resolve("dist", script[1]), "utf8");
const css = await readFile(resolve("dist", style[1]), "utf8");
if (/import\s*\(['"]\.\//.test(js))
  throw new Error("Offline bundle must not have dynamic chunk imports");
// A UTF-8 payload avoids HTML tokenizer edge cases in third-party strings
// containing script tags or HTML comments. No eval or external request is used.
const payload = Buffer.from(js, "utf8").toString("base64");
const bootstrap = `const bytes=Uint8Array.from(atob("${payload}"),c=>c.charCodeAt(0));const entry=document.createElement("script");entry.type="module";entry.textContent=new TextDecoder().decode(bytes);document.head.append(entry);`;
html = html
  .replace(
    script[0],
    () =>
      '<script type="module">' +
      bootstrap +
      "</script>",
  )
  .replace(style[0], () => "<style>" + css + "</style>");
await writeFile("启动实验明鉴.html", html);
await writeFile("启动证格.html", html);
console.log("已生成独立离线版：启动实验明鉴.html（无需 Node 或联网）");
