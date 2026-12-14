// Сборка: node build.js  →  dist/index.html (один файл: артефакт и APK)
//                        →  dist-web/ + release/bump-web.zip (для игровых порталов, с Playgama Bridge)
//                        →  dist-web-en/ + release/bump-web-en.zip (то же, но всегда на английском)
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const rd = f => fs.readFileSync(path.join(__dirname, f), "utf8");
const FONTS = path.join(__dirname, "../prizma/fonts");
const fonts = JSON.parse(fs.readFileSync(path.join(FONTS, "fonts.json"), "utf8"));
const seen = new Set(), faces = [];
for (const f of fonts) {
  const key = f.fam === "Manrope" ? f.fam + f.file.split("-").pop() : f.file;   // Manrope — один переменный файл на все толщины
  if (seen.has(key)) continue; seen.add(key);
  const b64 = fs.readFileSync(path.join(FONTS, f.file)).toString("base64");
  const wt = f.fam === "Manrope" ? "500 800" : f.wt;
  faces.push(`@font-face{font-family:"${f.fam}";font-weight:${wt};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2");unicode-range:${f.range}}`);
}
const html = rd("src/index.html").replace("/*FONTS*/", () => faces.join("\n")).replace("/*GAME*/", () => rd("src/game.js"));
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist/index.html"), html);
console.log("dist/index.html", (html.length / 1024).toFixed(0) + " KB");

function webBuild(dir, zipName, page) {
  const web = path.join(__dirname, dir);
  fs.rmSync(web, { recursive: true, force: true }); fs.mkdirSync(web, { recursive: true });
  fs.writeFileSync(path.join(web, "index.html"), page);
  for (const f of ["playgama-bridge.js", "playgama-bridge-config.json"]) fs.copyFileSync(path.join(__dirname, "web", f), path.join(web, f));
  const zip = path.join(__dirname, "release", zipName);
  fs.mkdirSync(path.dirname(zip), { recursive: true }); fs.rmSync(zip, { force: true });
  execSync(`zip -q -X -r "${zip}" index.html playgama-bridge.js playgama-bridge-config.json`, { cwd: web });
  console.log("release/" + zipName, (fs.statSync(zip).size / 1024).toFixed(0) + " KB");
}
const bridgeTag = '<script src="./playgama-bridge.js"></script>';
webBuild("dist-web", "bump-web.zip", html.replace("<head>", "<head>\n" + bridgeTag));
const en = html.replace('<html lang="ru">', '<html lang="en">').replace("<title>Толкай!</title>", "<title>Bump Island</title>")
  .replace("<head>", '<head>\n<script>window.FORCE_LANG = "en";</script>\n' + bridgeTag);
webBuild("dist-web-en", "bump-web-en.zip", en);
