#!/usr/bin/env node
// 同步 src/world/ud/*.js 到 index.html 的 <!-- UD:BEGIN --> ... <!-- UD:END --> 区块。
// 不运行 _dev/build.mjs，不改动其它 script 块；自动校验每块语法、归一 CRLF、递增 GAME_BUILD 并同步 sw.js。
// 用法：node _dev/sync-ud.mjs [--no-bump]
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const ROOT = process.cwd();
const SRC_DIR = path.join(ROOT, "src/world/ud");
const IDX = path.join(ROOT, "index.html");
const SW = path.join(ROOT, "sw.js");
const noBump = process.argv.includes("--no-bump");

function normCrlf(s) { return s.replace(/\r\n/g, "\n").replace(/\n/g, "\r\n"); }

const files = fs.readdirSync(SRC_DIR).filter(f => f.endsWith(".js")).sort();
if (!files.length) throw new Error("src/world/ud 下没有 .js 文件");

let rawIdx = fs.readFileSync(IDX, "utf8");
let lf = rawIdx.replace(/\r\n/g, "\n");

const parts = [];
for (const f of files) {
  const code = fs.readFileSync(path.join(SRC_DIR, f), "utf8").replace(/\r\n/g, "\n").trim();
  new vm.Script(code, { filename: "ud/" + f }); // 语法不过直接抛错，不写半成品
  const tag = f.replace(/\.js$/, "");
  parts.push('<script data-build="ud:' + tag + '">\n' + code + '\n</script>');
}
const block = "<!-- UD:BEGIN -->\n" + parts.join("\n") + "\n<!-- UD:END -->";

if (lf.includes("<!-- UD:BEGIN -->") && lf.includes("<!-- UD:END -->")) {
  lf = lf.replace(/<!-- UD:BEGIN -->[\s\S]*?<!-- UD:END -->/, () => block);
} else {
  // 必须定位文件末尾真正的 </body>：游戏内导出/打印代码的字符串里也含 "</body>"，绝不能替换第一处！
  const pos = lf.lastIndexOf("</body>");
  if (pos < 0 || lf.slice(pos).includes("function ")) throw new Error("末尾 </body> 定位异常，拒绝写入");
  lf = lf.slice(0, pos) + block + "\n" + lf.slice(pos);
}

// 长字段纳入 SAVE_PACK_FIELDS（整档超阈值自动 LZW 打包 + IndexedDB 兜底）
lf = lf.replace(/var SAVE_PACK_FIELDS=\[([\s\S]*?)\];/, (m, inner) => {
  if (inner.includes('"hxStrife"')) return m;
  return 'var SAVE_PACK_FIELDS=["hxStrife",' + inner + "];";
});

// 递增 GAME_BUILD：2027-01-01.179 -> 2027-01-01.180
const bm = lf.match(/var GAME_BUILD="([^"]+)\.(\d+)";/);
if (!bm) throw new Error("未找到 GAME_BUILD");
let newBuild = bm[1] + "." + bm[2];
if (!noBump) {
  newBuild = bm[1] + "." + (parseInt(bm[2], 10) + 1);
  lf = lf.replace(bm[0], 'var GAME_BUILD="' + newBuild + '";');
}
fs.writeFileSync(IDX, normCrlf(lf), "utf8");

let sw = fs.readFileSync(SW, "utf8");
if (sw.includes("build ")) sw = sw.replace(/build \d{4}-\d{2}-\d{2}\.\d+/, "build " + newBuild);
fs.writeFileSync(SW, normCrlf(sw), "utf8");

console.log("UD synced: " + files.length + " files (" + files.join(", ") + "), build=" + newBuild + ", noBump=" + noBump);
