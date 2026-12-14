// Сборка в один файл: node build.js  →  dist/index.html
const fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, f), "utf8");
const fonts = JSON.parse(rd("fonts/fonts.json"));
const seen = new Set(), faces = [];
for (const f of fonts) {
  const key = f.fam + f.file.split("-").pop();           // Manrope — один переменный файл на все толщины
  if (seen.has(f.fam === "Manrope" ? key : f.file)) continue;
  seen.add(f.fam === "Manrope" ? key : f.file);
  const b64 = fs.readFileSync(path.join(__dirname, "fonts", f.file)).toString("base64");
  const wt = f.fam === "Manrope" ? "500 800" : f.wt;
  faces.push(`@font-face{font-family:"${f.fam}";font-weight:${wt};font-display:swap;src:url(data:font/woff2;base64,${b64}) format("woff2");unicode-range:${f.range}}`);
}
const levels = JSON.parse(rd("src/levels.json"));
const html = rd("src/index.html")
  .replace("/*FONTS*/", () => faces.join("\n"))
  .replace("/*ENGINE*/", () => rd("src/engine.js"))
  .replace("/*LEVELS*/", () => JSON.stringify(levels))
  .replace("/*GAME*/", () => rd("src/game.js"));
fs.mkdirSync(path.join(__dirname, "dist"), { recursive: true });
fs.writeFileSync(path.join(__dirname, "dist/index.html"), html);
console.log("dist/index.html", (html.length / 1024).toFixed(0) + " KB,", faces.length, "fonts");
