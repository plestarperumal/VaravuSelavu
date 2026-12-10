/**
 * Safe arithmetic expression evaluator for the 3-tap entry calculator keypad.
 * Supports +, -, × (*), ÷ (/), and decimal numbers with standard operator precedence.
 */
export function evaluateExpression(raw: string): number | null {
  const normalized = raw
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/\s+/g, '')
    // Strip trailing operators so partial expressions like "100+" evaluate cleanly on "="
    .replace(/[+\-*/.]+$/, '');

  if (!normalized) return null;

  // Tokenize numbers and operators
  const tokens: string[] = [];
  let i = 0;
  while (i < normalized.length) {
    const ch = normalized[i];
    if (
      (ch >= '0' && ch <= '9') ||
      ch === '.' ||
      (ch === '-' && (tokens.length === 0 || '+-*/'.includes(tokens[tokens.length - 1])))
    ) {
      let numStr = ch;
      i++;
      while (i < normalized.length && ((normalized[i] >= '0' && normalized[i] <= '9') || normalized[i] === '.')) {
        numStr += normalized[i];
        i++;
      }
      const parsed = Number(numStr);
      if (!Number.isFinite(parsed)) return null;
      tokens.push(numStr);
    } else if ('+-*/'.includes(ch)) {
      tokens.push(ch);
      i++;
    } else {
      return null;
    }
  }

  if (tokens.length === 0) return null;

  // First pass: handle * and /
  const addSubStack: (number | string)[] = [];
  let idx = 0;
  while (idx < tokens.length) {
    const token = tokens[idx];
    if (token === '*' || token === '/') {
      const prev = addSubStack.pop();
      const next = Number(tokens[idx + 1]);
      if (typeof prev !== 'number' || !Number.isFinite(next)) return null;
      if (token === '/') {
        if (next === 0) return null;
        addSubStack.push(prev / next);
      } else {
        addSubStack.push(prev * next);
      }
      idx += 2;
    } else if (token === '+' || token === '-') {
      addSubStack.push(token);
      idx += 1;
    } else {
      addSubStack.push(Number(token));
      idx += 1;
    }
  }

  // Second pass: handle + and -
  let result = addSubStack[0];
  if (typeof result !== 'number') return null;

  for (let j = 1; j < addSubStack.length; j += 2) {
    const op = addSubStack[j];
    const rhs = addSubStack[j + 1];
    if (typeof rhs !== 'number') return null;
    if (op === '+') result += rhs;
    else if (op === '-') result -= rhs;
    else return null;
  }

  return Number.isFinite(result) ? Math.round(result * 100) / 100 : null;
}
