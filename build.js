// Joins everything in src/ into one self-contained index.html. No dependencies: node build.js
const fs = require('fs'), path = require('path');
const src = f => fs.readFileSync(path.join(__dirname, 'src', f), 'utf8');
const font = (name, file, weights) => `@font-face{font-family:"${name}";font-weight:${weights};font-display:swap;src:url(data:font/woff2;base64,${fs.readFileSync(path.join(__dirname, 'src/fonts', file)).toString('base64')}) format("woff2")}`;
const ORDER = ['data_concepts_core.js', 'data_concepts.js', 'data_quiz.js', 'ui.js', 'engine.js', 'labs.js', 'play.js', 'recall.js', 'home.js', 'app.js'];

function build() {
  const js = ORDER.map(src).join('\n').replace(/^if\(typeof module.*$/gm, '').replace(/<\/script/gi, '<\\/script');
  const fonts = [font('Red Hat Text', 'red-hat-text.woff2', '300 700'), font('Red Hat Display', 'red-hat-display.woff2', '300 900'), font('Red Hat Mono', 'red-hat-mono.woff2', '300 700')].join('\n');
  return src('shell.html').replace('/*FONTS*/', () => fonts).replace('/*CSS*/', () => src('style.css')).replace('/*JS*/', () => js);
}
if (require.main === module) {
  const html = build();
  fs.writeFileSync(path.join(__dirname, 'index.html'), html);
  console.log(`index.html written, ${(html.length / 1024).toFixed(0)} KB`);
}
module.exports = { build, ORDER };
