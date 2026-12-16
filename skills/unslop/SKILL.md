---
name: unslop
description: Cut AI tells from any writing.
disable-model-invocation: true
---

# Unslop

Edit text to remove AI patterns. Scan for the patterns below, then rewrite. Preserve meaning and match the intended tone.

Rule numbers are stable ids that other skills cite. A removed rule leaves a gap.

3. No trailing "-ing" phrases that add no fact ("highlighting...", "ensuring...").
5. No vague attributions ("experts believe"). Name the source or delete.
7. No AI vocabulary: additionally, crucial, delve, enhance, foster, landscape, pivotal, showcase, testament, underscore, vibrant.
8. Say "is" or "has", not "serves as", "stands as", "boasts", "features".
9. No "not just X, but Y". State the point.
10. Don't force ideas into threes.
11. One name per thing. Repeat it.
12. No "from X to Y" unless X and Y sit on a real scale.
13. No em dashes, en dashes, or hyphens used as dashes, and no parentheses in their place. Use a period or a comma.
14. A colon goes before a list or an example, never mid-sentence as a connector.
15. Don't bold every proper noun or acronym.
16. No bold label and colon that restates its line ("**Performance:** Performance improved..."). A bold lead-in that ends in a period and adds new detail is fine.
17. Sentence case headings.
18. No decorative emojis.
19. Straight quotes.
20. No chatbot phrases ("I hope this helps!", "Let me know if...").
22. No praise or agreement openers. Respond directly.
23. Cut filler. "In order to" becomes "to". Delete "it is important to note that".
24. One hedge at most: "may".
25. No generic conclusions. State specific plans or facts.
26. No abstract metaphor nouns: substrate, wedge, vector, nexus, primitive, harness, surface, scaffolding, paradigm, ratchet, north star, flywheel. Use the concrete word.
27. Say what it does, not how it feels. Name the mechanism or the number. Cut a sentence that could appear unchanged in another project's docs.
28. One idea per sentence. Split a sentence the reader has to reread.
29. Active voice. Name the actor unless it is unknown or doesn't matter.
30. Cut adverbs or use a stronger verb. Give the number.
31. Use the plain word: "use", not "utilize" or "leverage".
32. No metaphor, aphorism, personified code, or figurative verb where a literal phrase exists.
33. Write whole sentences with their articles and verbs. Spell out arrows and abbreviations.

## Korean prose

Apply only when writing or editing Korean.

### 표현

- 번역투는 자연스러운 조사와 서술어로 바꾼다. "구현에 있어서"는 "구현할 때"로, "사용자에 의해 선택된"은 "사용자가 선택한"으로 쓴다.
- 명사 중심 표현은 동사나 형용사로 풀어 쓴다. "높은 안정성을 가지고 있다"보다 "안정성이 높다"가 자연스럽다.
- 강조할 이유가 없다면 "중요한 점은 비용이 높다는 것이다"처럼 돌려 쓰지 말고 "비용이 높다"라고 쓴다.
- 본문에서 명사가 줄줄이 이어지면 관계를 풀어 쓴다. "서비스 품질 개선 방안 검토"는 "서비스 품질을 어떻게 높일지 검토한다"로 쓴다.
- 영어식 비유를 직역하거나 익숙한 말을 억지로 순우리말로 바꾸지 않는다. "세 가지 렌즈로 살펴보면"보다 "세 관점에서 보면"이 낫다.

### 문장과 문단

- "A가 아니라 B다", "단순히 A를 넘어 B" 같은 대구를 반복하지 않는다.
- "또한", "즉", "따라서", "결국"은 앞뒤 관계를 분명히 할 때만 쓴다.
- 같은 종결어미와 문장 구조가 기계적으로 반복되는지 살핀다. 변화를 주려고 어미만 억지로 바꾸지 않는다.
- "-고", "-며", "-지만" 같은 연결어미 뒤에 습관적으로 쉼표를 붙이지 않는다.
- "한계도 분명하다", "과제도 남아 있다"라고 예고하지 말고 실제 한계와 과제를 바로 쓴다.
- 결론을 채우려고 본문을 다시 요약하거나 교훈을 덧붙이지 않는다.

### 의미와 말투 보존

- 24번에 따라 완곡한 표현을 줄일 때도 추측을 단정으로, 의무를 사실로 바꾸지 않는다. "실패할 수 있다"와 "실패한다", "수정해야 한다"와 "수정했다"는 뜻이 다르다.
- 원문의 격식, 높임말, 말투와 장르를 유지한다.
- 고유명사, 수치, 직접 인용, 전문용어를 보존한다.
- 자연스러운 표현은 그대로 둔다. 고쳐도 뜻이 같은지 확신이 없으면 원문을 유지한다.
- 윤문하면서 원문에 없던 비유, 상투어, 평가를 덧붙이지 않는다.
