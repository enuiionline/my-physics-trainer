/* Убирает из JS все комментарии, не трогая остальной код.
   acorn разбирает код целиком и сообщает точные границы каждого комментария,
   поэтому строки вроде "https://..." не задеваются, а числа и отступы остаются как были. */
const fs = require('fs');
const acorn = require('acorn');
const src = fs.readFileSync(process.argv[2], 'utf8');
const comments = [];
acorn.parse(src, { ecmaVersion: 'latest', sourceType: 'script', allowHashBang: true, onComment: (block, text, start, end) => comments.push([start, end]) });
let out = '', pos = 0;
for (const [start, end] of comments){ out += src.slice(pos, start); pos = end; }
out += src.slice(pos);
out = out.split('\n').map(line => line.replace(/[ \t]+$/, '')).join('\n').replace(/\n{3,}/g, '\n\n');
acorn.parse(out, { ecmaVersion: 'latest', sourceType: 'script' });
fs.writeFileSync(process.argv[3], out);
console.error('comments removed:', comments.length);
