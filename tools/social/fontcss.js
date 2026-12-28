// Generates @font-face CSS pointing at locally-served woff2 files,
// used to replace the blocked fonts.googleapis.com stylesheet.
const FAMILIES = [
  { css: 'Fraunces', file: 'fraunces', weights: [300, 400, 500, 600, 700, 900] },
  { css: 'Inter', file: 'inter', weights: [400, 500, 600, 700, 800] },
  { css: 'JetBrains Mono', file: 'jetbrains-mono', weights: [400, 500, 700] },
];

function fontCss(base = '/fonts') {
  let out = '';
  for (const fam of FAMILIES) {
    for (const w of fam.weights) {
      out += `@font-face{font-family:'${fam.css}';font-style:normal;font-weight:${w};font-display:block;src:url('${base}/${fam.file}-latin-${w}-normal.woff2') format('woff2');}\n`;
    }
  }
  return out;
}

module.exports = { fontCss };
