type Source = { readonly id: string; readonly lines: readonly string[]; readonly start: number };
const minChars = 160;
const minLines = 3;

// OMP brackets its notices. This also protects references inserted on earlier calls.
const notice = /^[ \t]*\[|\b(?:truncated|omitted|clipped|incomplete)\b|생략|누락|잘림|잘렸|local:\/\/|↺|…|\.{3}\s*\d+\s+more/im;
const diagnostic = /(?:errors?|exceptions?|warnings?)\b|\b(?:err|warn|fatal|panic|stderr|fail(?:ed|ures?)?|traceback)\b|경고|오류|에러|실패/i;
const missing = /ENOENT|no such file|not found|does not exist/i;

function protectedLine(line: string) {
  return notice.test(line) || diagnostic.test(line) || missing.test(line);
}

// Slide the shortest eligible whole-line window. Slice the existing text rather
// than joining overlapping copies of long lines for every source key.
function* prefixes(text: string, lines: readonly string[]) {
  let end = 0;
  let offset = 0;
  let limit = 0;
  let lastProtected = -1;
  for (let start = 0; start + minLines <= lines.length; start++) {
    while (end - start < minLines || limit - offset < minChars) {
      if (end === lines.length) return;
      if (protectedLine(lines[end])) lastProtected = end;
      limit += lines[end].length + (end === 0 ? 0 : 1);
      end++;
    }
    if (start > lastProtected) yield { start, end, key: text.slice(offset, limit) };
    offset += lines[start].length + 1;
  }
}

export function createSpanProjector(): (id: string, text: string) => string {
  const sources = new Map<string, Source>();
  return (id, text) => {
    if (text.length < minChars) return text;
    // Command help is a live contract. Keep descriptions and arguments together.
    if (/^[ \t]*usage:/im.test(text) && /^[ \t]*options:/im.test(text)) return text;
    const lines = text.split("\n");
    if (lines.length < minLines) return text;
    const output: string[] = [];
    let cursor = 0;
    for (const { start, end, key } of prefixes(text, lines)) {
      if (start < cursor) continue;
      const source = sources.get(key);
      if (!source) continue;
      let stop = end;
      let chars = key.length;
      while (stop < lines.length && lines[stop] === source.lines[source.start + stop - start] && !protectedLine(lines[stop])) {
        chars += lines[stop].length + 1;
        stop++;
      }
      const marker = `[Same as Eval call ${source.id}, lines ${source.start + 1}-${source.start + stop - start}]`;
      if (marker.length >= chars) continue;
      while (cursor < start) output.push(lines[cursor++]);
      output.push(marker);
      cursor = stop;
    }
    while (cursor < lines.length) output.push(lines[cursor++]);
    const visible = output.join("\n");
    // Only the final visible lines can be cited, and only by subsequent calls.
    for (const { start, key } of prefixes(visible, output)) {
      if (!sources.has(key)) sources.set(key, { id, lines: output, start });
    }
    return visible;
  };
}
