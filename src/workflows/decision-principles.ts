import { classifyRequest } from "./request-intent";
import type { TaskRequest } from "./request-intent";
import { superRequest } from "./super";

type DecisionEvidence = {
  readonly requests: readonly TaskRequest[];
  readonly proposal?: string;
  readonly previousRequest?: string;
  readonly checkpoint?: string;
  readonly contextPressure?: boolean;
};

const verification = /\b(?:verify|validate|prove|check)\b.{0,60}\b(?:behavior|end.to.end|real (?:consumer|caller)|contract|flow|result|completion)\b|\b(?:run|execute)\b.{0,45}\b(?:end.to.end|verification|acceptance) (?:checks?|tests?)\b|실제\s*(?:사용자|소비자|호출자|동작)|동작을?\s*검증|검증\s*(?:기준|방법|단계)/i;
const testDesign = /\b(?:add|write|create|make|design|update|change|rewrite|remove|keep|review|replace|retire)\b.{0,45}\b(?:tests?|assertions?)\b|\btests?\b.{0,25}\b(?:design|assertions?|coverage)\b|테스트.{0,20}(?:추가|수정|작성|만들|생성|설계|변경|삭제|유지|검토|짜(?=\s*(?:줘|주시|주세|주실|줄|봐|라|요|[.!?,;]|$)))|(?:추가|수정|작성|설계|변경|삭제|유지|검토).{0,12}테스트/i;
const bug = /\b(?:diagnos(?:e|is)|debug(?:ging)?|root cause|regression|bug|reproduce the (?:crash|failure)|why (?:it |this )?(?:fails|crashes))\b|(?:오류|버그|장애|실패|회귀).{0,24}(?:원인|재현|고쳐|수정)|(?:원인|문제).{0,20}(?:추적|진단|조사)/i;
const migration = /\b(?:migrat(?:e|ion|ing)|rewrite)\b.{0,65}\b(?:to|from|towards?|plan|target|cutover|contract|callers?|database|schema|api)\b|(?:마이그레이션|이관|재작성).{0,45}(?:계획|전환|목표|계약)|(?:전환|이관)\s*계획/i;

function sharedPremise(text: string): boolean {
  return /\b(?:(?:two|2|both) (?:\w+ ){0,3}(?:fixes|changes)|(?:different|distinct|separate) (?:fixes|attempts|changes))\b|(?:두|2)\s*(?:번의\s*)?(?:서로\s*다른\s*|다른\s*)?(?:수정|시도)/i.test(text) &&
    /\b(?:fail(?:ed|s|ing)?|failure)\b|실패/i.test(text) &&
    /\b(?:same|shared|identical) (?:\w+ ){0,2}(?:check|test|assertion|failure)\b|같은\s*(?:검사|테스트|확인)|동일한\s*(?:검사|테스트|실패)/i.test(text) &&
    /\b(?:same|shared|identical) (?:\w+ ){0,2}(?:assumption|premise)\b|(?:같은|공통|동일한)\s*(?:가정|전제)/i.test(text) &&
    !/\b(?:same command|rerun|without (?:any )?(?:code )?changes|(?:different|unrelated) (?:checks?|tests?|premises?|assumptions?))\b|명령.{0,10}반복|(?:다른|별개)\s*(?:검사|전제|가정)/i.test(text);
}

function effectReplay(text: string): boolean {
  return /\b(?:retr(?:y|ies|ied|ying)|replay(?:s|ed|ing)?|resum(?:e|es|ed|ing))\b|재시도|재생|재개/i.test(text) &&
    /\b(?:state.chang(?:e|es|ing)|side effects?|writes?|writing|commits?|committed|mutat(?:es?|ing|ions?)|creat(?:e|es|ing) (?:an? )?(?:order|job|records?))\b|상태.{0,12}(?:변경|쓰는)|(?:기록|저장|쓰기|커밋|부작용)/i.test(text) &&
    !/\b(?:pure (?:function|computation)|does not (?:write|change state)|read.only operation)\b|순수\s*(?:계산|함수)|상태를?\s*바꾸지\s*않/i.test(text);
}

function sharedWrite(text: string): boolean {
  return /\b(?:workers|writers|processes|tasks|writes)\b|작업자|프로세스/i.test(text) &&
    /\b(?:concurren(?:t|tly|cy)|parallel|simultaneous(?:ly)?|overlap(?:ping)?|race|contention|conflicts?)\b|동시|병렬|충돌|경합/i.test(text) &&
    /\b(?:writ(?:e|es|ers|ing)|overwrit(?:e|es|ing)|updat(?:e|es|ing)|mutat(?:e|es|ing))\b|쓰(?:는|기|고|는지)|덮어쓰|갱신/i.test(text) &&
    /\b(?:same|shared|single) (?:\w+ ){0,3}(?:file|target|destination|key|record|object|row)\b|(?:같은|동일한|공용|공유)\s*.{0,14}(?:파일|대상|키|레코드|행)/i.test(text) &&
    !/\b(?:(?:different|independent|separate|distinct) (?:\w+ ){0,2}(?:files|targets|keys|outputs|destinations)|only after|one at a time|sequentially)\b|각각.{0,14}(?:파일|출력)|(?:다른|별도)\s*(?:파일|키|출력)/i.test(text);
}

// Each match describes a decision, not a capability. Run against one attributed
// request or one active checkpoint at a time, not a concatenation of old turns.
const decisions = {
  "attack-the-premise": sharedPremise,
  "validate-system-boundaries": /\b(?:pars(?:e|ing)|validat(?:e|ing|ion)|design|adapt)\b.{0,65}\b(?:external input|untrusted (?:input|data|\w+ json)|system boundary|api boundary|adapter boundary|ingress|incoming (?:json|payloads?)|request payloads?)\b|\b(?:external input|untrusted data|ingress)\b.{0,35}\b(?:parse|validate|validation)\b|(?:외부|신뢰할 수 없는)\s*(?:입력|데이터).{0,20}(?:파싱|검증)|(?:어댑터|경계).{0,15}(?:설계|검증)/i,
  "build-rerunnable-tools": /\b(?:reusable|repeatable|rerunnable|reproducible)\b.{0,35}\b(?:tool|script|codemod|generator|check|transformation|validation)\b|\b(?:automat(?:e|ing)|script)\b.{0,30}\b(?:repeated|repetitive|batch)\b|(?:재사용|반복 실행|재현).{0,15}(?:스크립트|도구|검증)|반복.{0,15}(?:작업|변환).{0,15}자동화/i,
  "enforce-recurring-rules": /\b(?:prevent|stop|enforce|catch)\b.{0,45}\b(?:recurr(?:ence|ing)|repeat(?:ed|ing)?|happening again|from happening again|next time)\b|\b(?:keeps happening|same (?:mistake|violation) (?:again|repeatedly))\b|재발\s*(?:방지|막)|(?:반복되는|되풀이되는)\s*(?:실수|위반).{0,20}(?:막|검사|강제)|다시.{0,14}(?:실수|발생).{0,12}(?:막|않게)/i,
  "exhaust-the-design-space": /\b(?:design|compare|prototype|explore)\b.{0,55}\b(?:novel|new|competing|alternative|no (?:existing|local) precedent)\b.{0,28}\b(?:designs?|architectures?|interactions?|prototypes?|approaches?)\b|\b(?:compare|prototype) (?:two|three|several|competing|alternative) (?:\w+ ){0,3}(?:designs?|approaches?|interactions?|architectures?|prototypes?)\b|(?:새로운|선례가 없는).{0,20}(?:설계|아키텍처|상호작용).{0,22}(?:비교|대안|프로토타입)|(?:두|세)\s*가지.{0,16}(?:설계|대안).{0,12}비교/i,
  "experience-first": /\b(?:usability|user experience|user workflow|user friction)\b.{0,75}\b(?:trade.off|conflicts?|versus|vs\.?|implementation (?:ease|convenience|complexity)|(?:easiest|cheapest) implementation)\b|\bimplementation convenience\b.{0,65}\b(?:usability|user experience|user workflow)\b|(?:사용자 경험|사용 흐름|사용성).{0,35}(?:구현 편의|충돌|트레이드오프)|구현 편의.{0,35}(?:사용성|사용자 경험)/i,
  "justify-measurements": /^(?:please\s+)?benchmark\b|\b(?:measure|audit|interpret|compare|run|design)\b.{0,35}\b(?:benchmark(?:s|ing)?|noise floor|latency|throughput|performance (?:results?|numbers?|measurements?)|eval(?:uation)? (?:results?|scores?)|measurements?)\b|벤치마크.{0,22}(?:측정|실행|검토|비교|감사)|(?:지연|처리량|성능|평가).{0,16}(?:측정|수치|결과 비교)|(?:측정|비교).{0,16}(?:지연|처리량|성능)/i,
  "fix-root-causes": bug,
  "design-core-structure-first": /\b(?:design|choose|define|choosing|settle)\b.{0,45}\b(?:core (?:types?|data structures?|model)|state ownership|foundational (?:types?|model)|shared state representation)\b|(?:핵심\s*(?:타입|자료 구조|데이터 구조)|상태\s*소유권).{0,20}(?:설계|정해|선택)/i,
  "guard-the-context-window": /\b(?:context (?:budget|window|pressure)|large (?:tool output|transcripts?|logs?|files?)|bulk (?:output|retrieval|reads?)|bounded (?:read|output|context)|large (?:batch|parallel) (?:handoff|delegation))\b|컨텍스트\s*(?:한도|예산|압축)|대량.{0,14}(?:출력|로그|조회|위임)/i,
  "prefer-smallest-complete-change": /\b(?:smallest complete change|minimal (?:edit|patch|change)|avoid a new abstraction)\b|최소\s*(?:수정|변경)|변경\s*범위.{0,12}(?:축소|좁혀)/i,
  "make-operations-idempotent": effectReplay,
  "migrate-callers-then-delete-legacy-apis": /\b(?:replace|retire|remove|cut over|rename)\b.{0,45}\b(?:internal|legacy|old|obsolete) (?:\w+ ){0,2}(?:api|interface|function|entry point)\b|\b(?:migrate|move|update) (?:all |existing )?callers\b.{0,40}\b(?:delete|remove|retire|replace)\b|(?:구|기존|레거시)\s*(?:내부\s*)?(?:API|인터페이스).{0,25}(?:교체|제거|폐기)|호출자.{0,15}(?:이전|마이그레이션).{0,20}(?:제거|삭제)/i,
  "minimize-reader-load": /\b(?:readability|reader load|tracing burden|forwarding layers?|pass.through (?:layers?|wrappers?)|hidden mutable state|tracing indirection)\b|가독성|읽기\s*부담|(?:불필요한|단순 전달).{0,15}(?:래퍼|계층)|숨은\s*(?:가변\s*)?상태/i,
  "model-the-domain": /\b(?:repeated|duplicated|synchronized) (?:\w+ ){0,3}(?:booleans|state conditions|state checks|shape checks|domain assumptions)\b|\b(?:impossible|invalid) state combinations\b|\bmodel (?:the )?(?:\w+ )?(?:states? (?:and|with)|state transitions|domain states)\b|(?:반복|중복|동기화).{0,15}(?:상태 조건|상태 검사|불리언)|불가능한\s*상태\s*조합/i,
  "use-reversible-defaults": /\b(?:reversible|easy to revert|routine and reversible)\b.{0,28}\b(?:default|choice|option|decision)\b|\b(?:pick|use|choose) (?:the |an? )?(?:existing |project |local )?default\b|되돌릴 수 있는.{0,20}(?:기본값|선택)|프로젝트\s*(?:기본값|관례).{0,17}(?:선택|따라|사용)/i,
  "converge-on-verified-target": migration,
  "verify-at-real-consumer": verification,
  "redesign-from-first-principles": /\b(?:new|changed) (?:\w+ )?requirement\b.{0,80}\b(?:breaks?|invalidates?|challenges?|no longer fits?|changes?)\b.{0,38}\b(?:assumption|invariant|contract|(?:existing|old) design)\b|\b(?:existing|old) design\b.{0,45}\b(?:cannot accommodate|does not fit|no longer fits)\b|\b(?:assumption|invariant|contract)\b.{0,20}\bno longer holds\b.{0,42}\b(?:new|changed) (?:[\w-]+ )?requirement\b|(?:새|새로운|변경된)\s*요구.{0,35}(?:기존|현재).{0,18}(?:전제|불변식|설계).{0,18}(?:깨|바뀌|맞지)/i,
  "separate-before-serializing-shared-state": sharedWrite,
  "sequence-verifiable-units": /\b(?:dependent (?:steps|tasks|units|changes)|dependency order|phase boundaries|verified checkpoints|order (?:the )?(?:migration|cutover|dependent work)|verifiable (?:steps|units|phases))\b|\border\b.{0,30}\b(?:by|according to) (?:their |the )?dependencies\b|의존\s*(?:단계|작업).{0,18}(?:순서|계획)|(?:마이그레이션|전환)\s*(?:순서|단계)|검증\s*가능한\s*단위/i,
  "test-behavior-not-implementation": testDesign,
  "type-system-discipline": /\b(?:choose|design|define|model|change)\b.{0,45}\b(?:domain types?|function signatures?|branded (?:ids?|types?)|discriminated unions?)\b|\b(?:make|prevent|reject)\b.{0,30}\b(?:impossible|invalid) states?\b.{0,24}\b(?:types?|compiler)\b|(?:도메인 타입|함수 시그니처|구분된 타입).{0,20}(?:설계|정해|선택)|타입.{0,20}(?:잘못된|불가능한)\s*상태/i,
} as const;

type ClassifiedPrinciple = keyof typeof decisions;
export type PrincipleId = ClassifiedPrinciple | "subtract-before-you-add";

const byWorkflow: Readonly<Record<string, readonly PrincipleId[]>> = {
  "correct": ["enforce-recurring-rules"],
  "debugging": ["fix-root-causes"],
  "design-code-architecture": ["design-core-structure-first"],
  "eval-integrity": ["justify-measurements"],
  "hillclimb": ["justify-measurements"],
  "perf-issue": ["justify-measurements", "fix-root-causes"],
  "refactor": ["prefer-smallest-complete-change"],
  "test-first-bug-fix": ["fix-root-causes", "test-behavior-not-implementation"],
  "verify-pull-requests": ["verify-at-real-consumer"],
};
const bareEdit = /^(?:(?:please )?(?:fix|edit|apply|implement|change|update)(?: (?:this|that|it))?|(?:수정|구현|반영|적용)(?:해|해줘|해주세요)|고쳐(?:줘|주세요)?)[\s.!?]*$/i;
const assent = /^(?:go ahead|do (?:it|that)|proceed with (?:it|that)|(?:(?:그대로|그렇게)\s*)?진행해|(?:그대로|그렇게)\s*해)[\s.!?]*$/i;
const editProposal = /\b(?:recommend|propose|suggest|plan is)\s+(?:to\s+)?(?:add|implement|fix|change|update|replace|edit|patch)(?:s|ing|e?s)?\b|\bsmallest (?:fix|change)\b|(?:이렇게 바꾸|수정(?:안|하겠습니다)|변경(?:안|하겠습니다))/i;
const narrowing = /\b(?:only (?:touch|change|edit|modify|apply|keep)|(?:keep|leave) (?:everything|the rest) (?:else )?unchanged|minimal (?:patch|change|edit))\b|(?:최소\s*(?:변경|수정)|(?:만|에만)\s*(?:적용|수정|바꿔|변경)|나머지.{0,15}(?:그대로|건드리지))/i;

export function selectDecisionPrinciples(evidence: DecisionEvidence): ReadonlyMap<PrincipleId, "request" | "followup"> {
  const selected = new Map<PrincipleId, "request" | "followup">();
  const { requests } = evidence;
  const latest = requests.at(-1);
  if (!latest?.text || latest.literal || latest.scope === "status") return selected;
  const resuming = latest.scope === "resume";
  if (resuming && !evidence.checkpoint) return selected;

  const { text } = latest;
  const workflow = requests.findLast(request => request.workflow)?.workflow;
  if (!resuming && workflow && Object.hasOwn(byWorkflow, workflow)) {
    for (const id of byWorkflow[workflow]) selected.set(id, "request");
  }
  const proposal = evidence.proposal && (bareEdit.test(text) || assent.test(text))
    ? classifyRequest({ text: evidence.proposal, invocationLength: 0 }) : undefined;
  const boundProposal = proposal && proposal.scope !== "restricted" && editProposal.test(proposal.text) ? proposal : undefined;
  const restricted = latest.scope === "restricted";
  const edits = !resuming && !restricted && (requests.some(request => request.scope === "implementation") ||
    (narrowing.test(text) && evidence.previousRequest && classifyRequest(superRequest(evidence.previousRequest)).scope === "implementation") ||
    (assent.test(text) && boundProposal));
  if (edits) {
    selected.set("prefer-smallest-complete-change", "request");
    selected.set("subtract-before-you-add", "request");
    selected.set("verify-at-real-consumer", "request");
  }

  const match = (request: TaskRequest, timing: "request" | "followup") => {
    for (const id of Object.keys(decisions) as ClassifiedPrinciple[]) {
      if (selected.has(id) || (id === "prefer-smallest-complete-change" && restricted)) continue;
      const rule = decisions[id];
      const candidates = id === "attack-the-premise" ? [request.text]
        : id === "test-behavior-not-implementation" || id === "verify-at-real-consumer" ? request.actions : request.clauses;
      if (candidates.some(candidate => typeof rule === "function" ? rule(candidate) : rule.test(candidate))) selected.set(id, timing);
    }
  };
  if (!resuming) {
    for (const request of requests) match(request, "request");
    if (boundProposal) match(boundProposal, "request");
  }
  if (evidence.contextPressure && !selected.has("guard-the-context-window")) selected.set("guard-the-context-window", "followup");
  if (evidence.checkpoint) match(classifyRequest({ text: evidence.checkpoint, invocationLength: 0 }), "followup");
  return selected;
}
