import { visibleSuperText } from "./super";
import type { superRequest } from "./super";

const lead = /^(?:(?:can|could|would|will) you\s+(?!mind\b)|I (?:want|need|would like)(?: you)? to\s+|I['’]d like you to\s+|let['’]s\s+)?(?:please\s+)?(?:help me\s+(?:to\s+)?)?(?:just\s+|only\s+)?/i;
const edit = /^(?:implement|fix|build|create|make|add|remove|delete|update|refactor|improve|change|modify|edit|patch|rename|replace|apply|wire up|set up|clean up)\b|^code\s+(?:an?|the|this|that|some|it)\b/i;
const write = /^write\s+(?:up\s+)?/i;
const document = /\b(?:design(?: proposal| document| doc| spec)?|plan|strategy|proposal|outline|report|summary|recap|brief|spec(?:ification)?|mock-?up|diagram|release notes?|documentation|docs?|readme(?:\.md)?|examples?|guides?|explanations?)$/i;
const correspondence = /\b(?:notes?|emails?|letters?|messages?|repl(?:y|ies))$/i;
const koreanDocument = /(?:설계(?:안|서|도| 문서)?|계획(?:안|서)?|제안서?|초안|개요|명세(?:서)?|사양(?:서)?|보고서|요약(?:본)?|비교표|다이어그램|목업)(?:만|부터|을|를)?\s*(?:먼저\s*)?(?:만들어|그려|써|줘|작성|정리|제안|생성|수립|준비|세워)/;
const koreanEdit = /(?:구현|수정|개선|추가|변경|리팩터링|정리|적용|반영|편집|제거|삭제|교체|연결|코딩|개발|제작)도?\s*(?:해(?!\s*(?:줘|주어|주셔)?야)(?=$|[\s.!?,;]|줄|주[시실세면]|줘|봐|라|요)|하여|하(?:자|라|세요|십시오)|부탁)|(?:고쳐|만들어|바꿔|붙여|넣어|빼|없애|지워|짜)(?=\s*(?:줄|주[시실세면]|줘|봐|라|요|[.!?,;]|$))|(?:만들|고칠|바꿀|붙일|넣을|지울|짤)\s+수\s+있어|(?:코드|테스트|스크립트|함수|모듈|설정)(?:를|을)?\s*(?:작성|생성)\s*(?:해|부탁)/;
const method = /^(?:(?:explain|show(?: me| us)?|describe|outline|tell (?:me|us)|plan|design|discuss|review)\s+)?(?:how|what|which|whether|when|where|why)\b|어떻게|방법(?:만|도|을|은)?\s*(?:설명|알려|말해|정리|얘기)/i;
const readOnly = /^(?:explain|investigate|research|review|plan|design|analy[sz]e)\b|(?:설명|분석|조사|연구|검토|리뷰|평가|설계)(?:만)?\s*해|(?:설계|계획)만|(?:원인|결과|이유)만\s*알려/i;
const noEdits = /\b(?:without|no)\s+(?:any\s+)?(?:(?:code|source)\s+)?(?:edits?|changes?|implementation)\b(?!\s+(?:to|in|outside|beyond|except)\b)|^(?:do\s+not|don['’]t|never)\s+(?:(?:edit|modify|change|implement|fix)(?:\s+(?:(?:any|the)\s+)?(?:code|files?|source(?:\s+code)?|anything|it|changes?))?|(?:write|touch)\s+(?:any\s+|the\s+)?(?:code|source(?:\s+code)?))(?=\s*(?:[.!?;,\n]|$|yet\b|please\b|at all\b|for now\b|right now\b|at this\b|in this\b|until\b|before\b|while\b|during\b))|^(?:(?:(?:코드|파일)(?:는|은|을|를)?|아직|지금은|당장은|현재는|절대)\s*)*(?:(?:수정|변경|구현|편집)(?:은|는|을|를)?\s*(?:하지\s*(?:말|마|않)|없이|금지)|(?:건드리지|바꾸지|고치지)\s*(?:말|마|않))/i;
const status = /^(?:status only\b|상태만\s*(?:알려|말)|(?:off|status|what(?:'s| is) (?:the )?(?:current )?status|상태(?:만)?(?:\s*알려줘)?|어디까지\s*(?:했어|됐어)|멈춰|(?:please\s+)?(?:pause|stop)(?:\s+(?:here|the (?:work|run|task)))?)[\s.!?]*$)/i;
const resume = /^(?:(?:continue|resume)(?:\s+from\s+(?:the\s+)?(?:active|current)\s+(?:checklist|checkpoint))?|review\s+(?:the\s+)?(?:active|current)\s+(?:checklist|checkpoint)|(?:(?:남은|기존|하던)\s+(?:작업|일)(?:을|은)?\s*)?계속(?:\s*진행)?(?:\s*해(?:\s*(?:줘|주(?:세요|십시오|실래요)))?|\s*하(?:세요|십시오))?)(?:[,\s]+(?:and\s+)?(?:(?:keep|leave|preserve|keeping)\b|without\s+(?:chang|modif|alter)[a-z]+)[^.!?;]*)?[\s.!?]*$/i;
const boundary = /(?<=[.!?;])\s+|\n+|,?\s+(?=(?:and|but)\s+(?:please\s+)?(?:do\s+not|don['’]t|never)\b)|,\s*(?=(?:but\s+)?(?:please\s+)?(?:verify|validate|prove|check|run|implement|build|fix|apply)\b)/i;
const connector = /^(?:(?<next>(?:and\s+)?then|afterwards?)|and|but)\s+/i;
const sequence = /(?:,?\s+(?:and\s+)?(?:then|afterwards?)\s+|(?<=(?:주|하|세우)고)\s+)(?=\S)/i;
const coordinate = /\band\s+(?=(?:please\s+)?(?:implement|execute|apply|fix|build|write|code|add|update|run|verify|validate|prove|check|review|delete|remove)\b)/i;
const carryOut = /\band\s+(?=(?:please\s+)?(?:implement|execute|apply)\s+(?:it|(?:the|this|that)\s+(?:plan|design|proposal))\b)/i;
const negative = /^(?:do\s+not|don['’]t|never)\b|(?:하지\s*말고|않고)/i;

function clauseKind(clause: string) {
  if (method.test(clause) || /^(?:plan|design)\s*[- ]only\b/i.test(clause)) return "advice";
  if (/^(?:implement|apply)\b/i.test(clause) || /^execute\s+(?:it|(?:the|this|that)\s+(?:plan|design|proposal))\b/i.test(clause)) return "edit";
  const object = clause.replace(write, "").split(/(?:^|\s+)(?:for|to|of|on|about|in|from|with|before|only|that|and|then)\b/i, 1)[0].replace(/[.!?]+$/, "");
  if (document.test(object) || koreanDocument.test(clause)) return "document";
  if (write.test(clause)) return !object ? "document" : correspondence.test(object) ? "correspondence" : "edit";
  return edit.test(clause) || koreanEdit.test(clause) ? "edit" : "action";
}

export function classifyRequest(input: ReturnType<typeof superRequest>) {
  const text = visibleSuperText(input.text.slice(input.invocationLength))
    .replace(/(?<!\w)'[^'\r\n]+'(?!\w)/g, "").replace(/\0+/g, " ").trim();
  const words = text.replace(lead, "");
  const scope = input.literalTask ? "restricted" : status.test(text) ? "status" : resume.test(words) ? "resume" : undefined;
  const clauses: string[] = [];
  const actions: string[] = [];
  let editing = false;
  let restricted = false;
  let sequencedEdit = false;
  const tasks = text.split(boundary).map(part => {
    const sentence = part.trim();
    const opening = connector.exec(sentence);
    return { sentence: sentence.slice(opening?.[0].length).replace(lead, ""), sequenced: Boolean(opening?.groups?.next) };
  });
  const fenced = tasks.some(({ sentence }) => noEdits.test(sentence));
  for (const { sentence, sequenced } of tasks) {
    const request = sentence.replace(/^(?:do not|don['’]t|never)\s+(?:just|only)\s+[^,;]+[,;]\s*/i, "")
      .replace(/^[^.!?;]*?(?:하지\s*말고|않고)\s*/, "")
      .replace(/^(?:would|do) you mind\s+(\w+?)ing\b/i, (_all, stem: string) => /^(?:creat|mak|chang|writ|cod)$/i.test(stem) ? `${stem}e` : stem)
      .replace(/\s+좀\s+(?=(?:해|하|부탁))/, " ");
    if (!request || negative.test(request)) continue;
    clauses.push(request);
    let prior = "";
    for (const [step, segment] of request.split(sequence).entries()) {
      const head = clauseKind(segment);
      // A plain conjunction can be inside an infinitive; explicit sequencing isn't.
      const topic = head === "document" && /\b(?:plan|strategy|design|proposal)\b.*\b(?:to|how|whether)\b/i.test(segment);
      const parts = head === "advice" ? [segment] : segment.split(topic ? carryOut : coordinate);
      for (const [index, part] of parts.entries()) {
        const clause = part.replace(lead, "");
        if (negative.test(clause)) continue;
        const kind = parts.length === 1 ? head : clauseKind(clause);
        if (kind === "action" || kind === "edit" && !fenced) {
          // Keep a referenced test target available to the principle rules.
          const subject = prior.match(/\b(?:tests?|assertions?)\b|테스트/gi)?.at(-1);
          actions.push(subject && kind === "edit"
            ? clause.replace(/\b(?:it|them)(?=[.!?]?$)/i, subject).replace(/^(?:실제로도?|직접)\s+/, `${subject} `)
            : clause);
          if (kind === "edit") {
            editing = true;
            sequencedEdit ||= step > 0 || index > 0 || sequenced;
          }
        }
        restricted ||= kind === "document" || readOnly.test(clause) ||
          kind === "advice" && !/^(?:what|which|whether|when|where|why)\b/i.test(clause);
        prior = clause;
      }
    }
  }
  const planning = input.workflow === "super-plan" || input.workflow === "super-research";
  return {
    text, clauses, actions, workflow: input.workflow, literal: input.literalTask === true,
    scope: scope ?? (fenced || planning && !sequencedEdit ? "restricted"
      : editing ? "implementation" : restricted ? "restricted"
      : input.workflow === "super-run" || input.workflow === "refactor" ? "implementation" : undefined),
  } as const;
}

export type TaskRequest = ReturnType<typeof classifyRequest>;
