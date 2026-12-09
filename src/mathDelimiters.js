// The markdown renderer (remark-math) draws formulas written between $ signs, but models often write LaTeX as \( ... \)
// and \[ ... \], which would otherwise show up as raw text.

/**
 * Turns \( ... \) into $...$. Models sometimes also use \( and \) as set braces inside a formula, e.g.
 * \(\Omega = \(1,2,3\)\). A \( met while a formula is already open is therefore read as a literal brace \{ and the
 * matching \) as \}, which gives $\Omega = \{1,2,3\}$. Text with unbalanced delimiters is returned unchanged.
 */
function convertInline(text) {
  let out = "";
  let depth = 0;
  for (let i = 0; i < text.length; ) {
    const pair = text.slice(i, i + 2);
    if (pair === "\\(") {
      out += depth === 0 ? "$" : "\\{";
      depth += 1;
      i += 2;
    } else if (pair === "\\)" && depth > 0) {
      depth -= 1;
      out += depth === 0 ? "$" : "\\}";
      i += 2;
    } else {
      out += text[i];
      i += 1;
    }
  }
  return depth === 0 ? out : text;
}

export function normalizeMathDelimiters(text) {
  if (typeof text !== "string" || !text) return text;
  const display = text.replace(/\\\[([\s\S]*?)\\\]/g, (_, inner) => `$$${inner}$$`);
  return convertInline(display);
}
