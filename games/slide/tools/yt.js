// Сборка для YouTube Playables: dist-yt/index.html (+ SDK, без рекламы Playgama) и release/slide-youtube.zip
// Запуск после build.js:  node slide/tools/yt.js
const fs = require("fs"), path = require("path"), { execSync } = require("child_process");
const G = path.join(__dirname, ".."), out = path.join(G, "dist-yt");
const html = fs.readFileSync(path.join(G, "dist/index.html"), "utf8");
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
// SDK подключаем первым скриптом, до кода игры
fs.writeFileSync(path.join(out, "index.html"), html.replace("<head>", '<head>\n<script src="https://www.youtube.com/game_api/v1"></script>'));
const zip = path.join(G, "release/slide-youtube.zip"); fs.rmSync(zip, { force: true });
execSync(`zip -q -X -r "${zip}" index.html`, { cwd: out });
console.log("slide/release/slide-youtube.zip", (fs.statSync(zip).size / 1024).toFixed(0) + " KB");
