// Сборка игры: node build.js <папка>  →  <папка>/dist/index.html (один файл, без рекламы)
//                                      →  <папка>/dist-web/ + <папка>/release/<папка>-web.zip (с Playgama Bridge, для сайтов)
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const name = process.argv[2]; if (!name) throw new Error("usage: node build.js <game>");
const G = path.join(__dirname, name), KIT = path.join(__dirname, "kit");
const FONTS = path.join(__dirname, "../prizma/fonts");
const fonts = JSON.parse(fs.readFileSync(path.join(FONTS, "fonts.json"), "utf8")).filter(f => f.file.includes("latin"));
const seen = new Set(), faces = [];
for (const f of fonts) {
  const key = f.fam === "Manrope" ? "Manrope" : f.file;
  if (seen.has(key)) continue; seen.add(key);
  const b64 = fs.readFileSync(path.join(FONTS, f.file)).toString("base64");
  faces.push(`@font-face{font-family:"${f.fam}";font-weight:${f.fam === "Manrope" ? "500 800" : f.wt};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2");unicode-range:${f.range}}`);
}
const rd = f => fs.readFileSync(path.join(G, f), "utf8");
// игры с import (например, 3D на three.js) собираются esbuild в один скрипт
const gameCode = () => {
  const src = rd("src/game.js");
  if (!/^import /m.test(src)) return src;
  return require("esbuild").buildSync({ entryPoints: [path.join(G, "src/game.js")], bundle: true, minify: true, format: "iife", target: "es2020", write: false, legalComments: "eof" }).outputFiles[0].text;
};
const html = rd("src/index.html").replace("/*FONTS*/", () => faces.join("\n"))
  .replace("/*KIT*/", () => fs.readFileSync(path.join(KIT, "kit.js"), "utf8")).replace("/*GAME*/", () => gameCode().replace(/<\/script/gi, "<\\/script"));
fs.mkdirSync(path.join(G, "dist"), { recursive: true });
fs.writeFileSync(path.join(G, "dist/index.html"), html);
console.log(name + "/dist/index.html", (html.length / 1024).toFixed(0) + " KB");
const web = path.join(G, "dist-web");
fs.rmSync(web, { recursive: true, force: true }); fs.mkdirSync(web, { recursive: true });
fs.writeFileSync(path.join(web, "index.html"), html.replace("<head>", '<head>\n<script src="./playgama-bridge.js"></script>'));
// файл из games/<игра>/web/ важнее общего из kit/
for (const f of ["playgama-bridge.js", "playgama-bridge-config.json"]) { const own = path.join(G, "web", f); fs.copyFileSync(fs.existsSync(own) ? own : path.join(KIT, f), path.join(web, f)); }
const zip = path.join(G, "release", name + "-web.zip");
fs.mkdirSync(path.dirname(zip), { recursive: true }); fs.rmSync(zip, { force: true });
execSync(`zip -q -X -r "${zip}" index.html playgama-bridge.js playgama-bridge-config.json`, { cwd: web });
console.log(name + "/release/" + name + "-web.zip", (fs.statSync(zip).size / 1024).toFixed(0) + " KB");
