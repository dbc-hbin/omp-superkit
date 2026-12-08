import { expect, test } from "bun:test";
import { ALL_RULES, hasFailures, lintSnapshot, lintSources, parseConfig, type PageSnapshot } from "../../skills/frontend/scripts/detect/index";

test("frontend source lint permits design choices while retaining missing-image checks", () => {
  const styles = [ "Inter", "Roboto", "Arial", "Helvetica", "Geist" ].map(font => ({
    path: font + ".css",
    text: ".chosen { font-family: " + font + "; color: gray; background: linear-gradient(90deg, violet, cyan); border-left: 4px solid purple; border-radius: 16px; }",
  }));
  expect(lintSources(styles)).toEqual([]);

  const findings = lintSources([
    { path: "broken.tsx", text: 'export const screen = <img src="" alt="Required chart" />;' },
    { path: "valid.tsx", text: 'export const screen = <img src={chartUrl} alt="Required chart" />;' },
    { path: "comment.tsx", text: '/* <img src="" /> */ export const label = "Ready";' },
  ]);
  expect(findings.map(({ ruleId, location }) => ({ ruleId, location }))).toEqual([{
    ruleId: "broken-image",
    location: { kind: "source", file: "broken.tsx", line: 1, column: 23 },
  }]);
  expect(hasFailures(findings)).toBe(true);
});

test("frontend config keeps explicit design tokens and rejects removed taste allowlists", () => {
  const config = { designTokens: { fonts: ["Inter"], colors: ["#fff"], radii: [8], fontSizes: [16] }, rules: { "broken-image": "error" as const } };
  expect(parseConfig(config)).toEqual(config);
  expect(parseConfig({ allowFonts: ["Inter"] })).toBe("unknown config key 'allowFonts'");
  expect(parseConfig({ allowEasings: ["ease"] })).toBe("unknown config key 'allowEasings'");
});

function copySnapshot(text: string, lang: string, lineCount = 1): PageSnapshot {
  const rect = { x: 20, y: 20, width: 600, height: 120 };
  const height = rect.height / lineCount;
  const lineRects = Array.from({ length: lineCount }, (_, index) => ({ ...rect, y: rect.y + index * height, height }));
  return {
    viewport: { width: 1440, height: 900 }, url: "http://localhost/copy", title: "Copy", lang,
    document: { scrollWidth: 1440, clientWidth: 1440, scrollHeight: 900 },
    cssText: [], scriptErrors: [], scriptErrorsCaptured: true,
    elements: [{
      index: 0, parent: null, children: [], tag: "p", selector: "p", attributes: {}, rect,
      ownText: text, textRuns: [text], text, lineRects,
      style: { display: "block", "text-transform": "uppercase", opacity: "1" },
      before: null, after: null, placeholder: null, modal: false, motion: [],
      scroll: { scrollWidth: 600, clientWidth: 600, scrollHeight: 120, clientHeight: 120 },
    }],
  };
}

test.each([
  ["ko", "SKU 재고 현황을 확인하고 필요한 품목을 선택하세요. ", 0],
  ["ja", "現在の在庫を確認して必要な商品を選んでください。", 0],
  ["zh", "请检查当前库存并选择需要的商品，然后确认详细信息。", 0],
  ["ar", "يرجى التحقق من المخزون الحالي واختيار العناصر المطلوبة. ", 0],
  ["ar", "SKU: يرجى التحقق من المخزون الحالي واختيار العناصر المطلوبة. ", 0],
  ["he", "SKU: יש לבחור את המוצר הרצוי מתוך רשימת הפריטים. ", 0],
  ["ar", "Check current inventory and select the items needed for your next shipment. ", 1],
  ["en", "Check current inventory and select the items needed for your next shipment. ", 1],
] as const)("uppercase body detection respects the actual script: %s", (lang, copy, expected) => {
  const rules = ALL_RULES.filter(rule => rule.meta.id === "all-caps-body");
  const findings = lintSnapshot(copySnapshot(copy.repeat(6), lang), { rules });
  expect(findings).toHaveLength(expected);
});

test.each([
  ["Latin", "Check the available stock and request a shipment. ", "warning"],
  ["Japanese", "現在の在庫を確認して必要な商品を選んでください。", "advisory"],
  ["mixed", "SKU 재고 현황을 확인하고 필요한 품목을 선택하세요. ", "advisory"],
] as const)("long rendered lines in %s copy respect script and severity overrides", (_script, copy, expected) => {
  const rules = ALL_RULES.filter(rule => rule.meta.id === "line-length");
  const snapshot = copySnapshot(copy.repeat(10), "en", 2);
  expect(lintSnapshot(snapshot, { rules }).map(hit => hit.severity)).toEqual([expected]);
  expect(lintSnapshot(snapshot, { rules, config: { rules: { "line-length": "error" } } }).map(hit => hit.severity)).toEqual(["error"]);
});
