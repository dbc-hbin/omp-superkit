# omp-superkit

[English](README.md) | 한국어 | [简体中文](README.zh-CN.md)

[Oh My Pi(OMP)](https://github.com/can1357/oh-my-pi)에서 하나의 목표를 맡길 때는 `/super`를, 요청마다 알맞은 작업 절차를 선택하게 하려면 `/superstack`을 사용합니다. 계획 작성, 계획 실행, 출처를 갖춘 조사 보고서 작성, 의존 순서에 따른 작업도 각각 명령 하나로 시작할 수 있습니다.

## 시작하기

Git, Bun, OMP를 설치한 환경에서 저장소를 복제하고 프런트엔드 참고 자료를 생성합니다.

```sh
git clone --recurse-submodules https://github.com/dbc-hbin/omp-superkit.git
cd omp-superkit
bun upstream/frontend-source-pins.mjs
bun run build
omp -e .
```

다른 프로젝트에서 작업하려면 해당 디렉터리에서 `omp -e /absolute/path/to/omp-superkit`으로 OMP를 실행합니다.

**`/agents`에 `moonshot-task`가 안 보이면:** `-e`에 `index.ts`가 아니라 Superkit 디렉터리를 넘깁니다. `index.ts`만 로드하거나 `~/.omp/agent/extensions/` 아래에 디렉터리를 심볼릭 링크하면 `/superstack`은 작동해도 OMP는 패키지의 `agents/`를 탐색하지 않습니다. 매번 `-e`를 쓰지 않으려면 `omp plugin link /absolute/path/to/omp-superkit`을 실행한 뒤 새 OMP 세션을 시작합니다.

대화형 터미널에서 다음과 같이 요청할 수 있습니다.

```text
/super 중복 알림을 고치고 재시도해도 알림이 한 번만 가는지 확인해 줘.
/superstack 재시도하면 왜 알림이 두 번 가는지 조사해 줘. 코드는 수정하지 마.
/super-research 두 공급자의 재시도 보장 범위를 비교하고 각 공급자의 문서를 인용해 줘.
```

## 워크플로 선택

| 명령 | 결과 | 담당 범위 |
| --- | --- | --- |
| `/super <작업>` | 한 목표에 대해 검증한 결과 | 대화형 터미널에서 OMP의 기본 목표 기능을 사용합니다. 일시 정지한 목표를 포함해 기존 목표가 우선합니다. |
| `/superstack [작업]` | 장애 원인 분석이나 변경 검토 등 요청에 맞는 절차 | Superstack이 현재 세션 브랜치에서 pstack/Poteto 절차와 스킬을 선택합니다. |
| `/super-plan <요청>` | 결정 사항, 단계, 검증 방법을 담은 계획 | 터미널의 OMP 계획 모드가 읽기 전용 제한, 계획 파일, 승인을 관리합니다. 모드 전환을 지원하지 않는 환경에서는 계획을 텍스트로 반환합니다. |
| `/super-run <계획>` | 선택한 계획의 실행 및 검증 결과 | OMP가 기본 할 일 목록과 오케스트레이션으로 진행 상황을 관리합니다. |
| `/super-research <질문>` | 주장별 근거와 반증을 검토하고 출처를 명시한 답변 또는 보고서 | Research가 조사 일지, 목표, 증거, 결과를 실행 디렉터리 하나에서 관리합니다. |
| `/super-graph <작업>` | 의존 순서에 따라 실행하고 단계 간 산출물 전달을 확인한 결과 | Graph가 `doc/super-graph/<run-id>/` 아래의 `graph.json`에 노드 상태를, `ledger.jsonl`에 상태 변경 이력을 기록합니다. |

명령은 입력 맨 앞에 씁니다. 위 여섯 명령은 `super-plan <요청>`처럼 앞의 슬래시를 빼도 됩니다. `/super`만 쓰면 전문 워크플로를 자동 선택하지 않습니다. RPC 클라이언트는 OMP의 목표 API로 기본 목표를 생성하고 제어합니다.

명령에 적용되는 OMP 기본 키워드는 Plan이 `ultrathink`, Run이 `orchestrate`, Research와 Graph가 `workflowz`입니다. 직접 지정한 OMP 키워드가 우선합니다. 키워드 사용 가능 여부와 도구 권한 및 실행은 OMP가 관리합니다. [OMP 워크플로 규약](skills/super/references/omp-contract.md)

## 조사 기록

새 조사는 작업 중인 프로젝트의 `doc/super-research/<host-session-id>/`에 기록합니다. 조사 개요, 목표와 진행 이력, 출처 기록, 주장별 검증 결과, `outcome.json`이 모두 여기에 있습니다. 초기화 시 `outcome.json`의 `startedAt` 필드에 시작 시각을 기록합니다. 호스트 세션 ID 없이 수동으로 실행할 때는 고유한 실행 ID를 정해 디렉터리 이름으로 사용합니다. [Research 워크플로](skills/super-research/SKILL.md)

조사를 진행한 프로젝트에서 다음 명령으로 모든 목표의 검증 기준과 최종 결과를 다시 확인할 수 있습니다. 확장 경로와 실행 ID를 실제 값으로 바꿉니다.

```sh
bun /absolute/path/to/omp-superkit/skills/super-research/scripts/verify-state.mjs doc/super-research/RUN_ID/goals.json --final
```

## Superstack과 전문 스킬

`/superstack`을 켜면 현재 브랜치의 후속 요청에도 작업 절차를 선택합니다. 위의 읽기 전용 조사 후 “이제 수정하고 재시도 결과까지 확인해 줘”라고 요청하면 수정을 시작할 수 있습니다. `/superstack off`로 끕니다. 한 번만 적용하려면 “이번 재시도 변경을 superstack 모드로 검토해 줘”처럼 키워드를 문장 안에 독립된 단어로 씁니다.

Superstack은 기본으로 꺼져 있습니다. 기본값을 바꾸려면 OMP 사용자 설정(`~/.omp/agent/config.yml` 또는 사용 중인 `config.yaml`)에 다음을 추가합니다. 브랜치에 저장된 선택이 우선합니다. 하위 에이전트는 부모가 작업을 넘길 때의 Superstack 상태를 따릅니다. 한 요청에만 켠 경우도 포함합니다. 이 설정은 SUPER 목표를 시작하거나 하위 에이전트의 권한을 바꾸지 않습니다.

```yaml
superstack:
  defaultEnabled: true
```

Superstack을 켜면 `/refactor`, `/skill:trace-forensics`, `/skill:skill-authoring` 등 pstack에서 가져온 38개 워크플로 스킬을 사용할 수 있습니다. 성능 문제 조사, 반복 최적화, 비교, PR 검증은 각각 `/skill:perf-issue`, `/skill:hillclimb`, `/skill:compare-approaches`, `/skill:verify-pull-requests`로 직접 호출합니다.

Superstack이 꺼져 있어도 이 스킬들은 OMP의 슬래시 명령 추천 목록과 `skill://` 자동 완성 후보에 표시됩니다. 스킬 파일은 직접 읽을 수 있지만, 명령이나 별칭으로 실행하려면 먼저 현재 브랜치에서 `/superstack`을 켜야 합니다.

24개 판단 원칙은 명령이 아니라 필요할 때 읽는 참조입니다. TypeScript 규칙과 벤치마크 검사는 Programming과 Debugging의 참조에 있습니다. 카탈로그에서 원래 이름과 현재 위치를 확인할 수 있습니다. [pstack 카탈로그](skills/superstack/references/pstack-catalog.md) · [Poteto 절차와 출처](skills/superstack/ATTRIBUTION.md)

진입부에 판단 기준이 있으므로 카탈로그를 먼저 열 필요가 없습니다. 필요한 절차만 읽고, 대화에 최신 전문이 남아 있으면 다시 읽지 않습니다. 답변에는 요청한 형식에 맞춰 실제 판단에 쓰인 원칙과 그에 따른 선택을 밝힙니다. 읽은 스킬 목록은 생략합니다.

다음 스킬은 독립적으로 사용할 수 있습니다.

- 결함 원인은 `/debugging`으로 조사하고, 변경은 `/skill:programming`으로 구현하며, 결과는 `/review-work`로 검토합니다.
- `/frontend`로 UI를 만들거나 다듬고, `/visual-qa`로 실제 화면을 확인합니다. 디자인은 요청 사항, 실제 콘텐츠, 기존 디자인 시스템을 기준으로 정합니다. [디자인 지침](skills/frontend/references/design/anti-slop.md)
- 기능 구현, 동작/계약 변경, 모듈 간 리팩터링 전에는 Superstack이 모델에 `spec-driven-development`를 먼저 읽도록 안내합니다. 일반 수정, 기계적 편집, 읽기 전용 작업에는 사용하지 않습니다. `/skill:spec-driven-development`는 Superstack 없이도 직접 실행됩니다. 변경을 작게 유지하고 기존 동작을 보존하며 요청과 대조해 확인하고, 별도 계획이나 생성된 스펙을 요구하지 않습니다.
- 브라우저 조작은 `/web-browser`, 데이터 분석은 `/data-scientist`, 측정 가능한 도전적 엔지니어링 목표는 `/skill:moonshot`을 사용합니다. [스킬 목록](skills/)

## 실행 제어

| 명령 또는 옵션 | 동작 |
| --- | --- |
| `/stop-continuation`, `/resume-continuation` | SUPER의 자동 진행을 멈추거나 재개할 수 있는 작업을 명시적으로 이어갑니다. 터미널에서는 이 세션의 `/super`가 시작한 OMP 목표도 일시 정지하거나 재개할 수 있습니다. |
| `--super-disabled` | SUPER 활성화와 대화형 터미널에서 OMP 목표로 자동 연결하는 기능을 끕니다. |
| `--super-workflows-disabled` | 워크플로 자동 선택과 Superstack의 절차 선택을 끕니다. |
| `--super-continuation-disabled` | Superkit이 제공하는 자동 진행을 끕니다. OMP 자체 목표 모드는 OMP가 관리합니다. |

Superkit은 지원하는 메인·하위 세션에 모델별 프롬프트를 적용합니다. 세션 중 모델 선택자에 `gpt`가 포함되면 편집에 `apply_patch`를 사용하고 그 외에는 `replace`를 사용합니다. 사용할 수 있는 도구, 편집 제한, 승인은 OMP 설정을 따릅니다. [모델 프로필](prompts/models/)

평가는 [Agent evals](skills/agent-evals/SKILL.md), 반복 개선은 [Hillclimb](skills/hillclimb/SKILL.md)을 사용합니다. Superkit은 OMP의 `ratchet.enabled` 설정을 변경하지 않습니다. Ratchet을 명시적으로 요청할 때만 해당 승인 절차를 사용합니다.

## 업데이트와 개발

Git으로 설치했다면 OMP의 대화형 메인 세션에서 `/superkit-update`를 실행하세요. `bun link`는 필요 없습니다. Git이 추적하는 파일에 변경 사항이 있으면 업데이트가 중단됩니다. OMP가 불러온 Superkit 체크아웃 경로와 최신 안정 버전을 확인한 뒤 업데이트를 승인하세요. 명령이 릴리스 태그를 체크아웃하고(detached HEAD) 프런트엔드 참고 자료를 다시 생성합니다. 완료되면 OMP를 재시작하세요.

ZIP으로 설치했다면 명령 대신 [최신 릴리스 ZIP](https://github.com/dbc-hbin/omp-superkit/releases/latest)을 내려받으세요.

수동으로 업데이트하려면 Git 체크아웃을 갱신한 뒤 아래 명령으로 고정된 버전의 프런트엔드 원본을 받아 참고 자료를 다시 생성하세요. 완료되면 OMP를 재시작하세요.

[프런트엔드 upstream 워크플로](.github/workflows/frontend-upstreams.yml)는 매일 각 upstream의 기본 브랜치를 확인하고, 참고 자료 빌드와 관련 테스트가 통과한 경우에만 Git에 새 커밋을 기록합니다. 로컬 빌드는 기록된 커밋을 사용하며 원격에서 가져오지 않습니다.

```sh
git submodule update --init --recursive
bun upstream/frontend-source-pins.mjs
bun run build
```

개발 환경에서는 저장소 루트에서 의존성을 설치한 뒤 로컬 검사와 OMP 통합 검사를 실행합니다.

```sh
bun install
bun run check
bun run test:host
```

`check`는 테스트 코드 린트, TypeScript 타입 검사, Bun 테스트를 실행합니다. `test:host`는 macOS, Linux 또는 Windows용(arm64, x64) OMP 최신 안정 릴리스를 내려받아 SHA-256을 확인한 뒤 통합 검사를 실행합니다. Windows에서 Go 규칙 테스트는 Git for Windows의 Bash로 검사기를 실행합니다. 대화형 터미널은 Superkit 새 릴리스도 알려 줍니다. 이 확인을 끄려면 `--offline`으로 실행하거나 `startup.checkUpdate`를 `false`로 설정합니다.

## 라이선스

Superkit 자체 코드와 문서는 [MIT 라이선스](LICENSE)를 따릅니다. 제3자 자료에는 각 라이선스 및 출처 표기 파일에 명시된 라이선스가 그대로 적용됩니다.
