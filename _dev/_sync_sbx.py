# -*- coding: utf-8 -*-
# 把 src/world/sandbox.js 同步进 index.html 的 <script data-build="world/sandbox.js"> 块（临时工具，第六章完成后删）
import io
P = 'index.html'
s = io.open(P, 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n')
mod = io.open('src/world/sandbox.js', 'r', encoding='utf-8', newline='').read().replace('\r\n', '\n').rstrip('\n')
assert '</script' not in mod
a = s.find('<script data-build="world/sandbox.js">\n'); assert a >= 0
b = s.find('\n</script>', a); assert b > a
s = s[:a] + '<script data-build="world/sandbox.js">\n' + mod + s[b:]
io.open(P, 'w', encoding='utf-8', newline='').write(s.replace('\n', '\r\n'))
print('synced', len(mod.split('\n')), 'lines')
