# 거버넌스 기계 검사 변경

## MODIFIED Requirements

### Requirement: Accept the strict version 3 check request

직접 CLI는 Node.js 22.18 이상에서 stdin으로 JSON 요청 한 건을 받아야 한다(MUST).
검사기는 Git 후보를 읽을 때 Git을 사용해야 한다(MUST).
요청은 `schemaVersion: 3`, `operation: "check"`, `check`, `sources`, `context`를 사용해야 한다(MUST).
`context`에는 `repository`, `bundlePath`, `productPath`, `baseRef`만 지정할 수 있다.

#### Scenario: 규칙에 맞는 Source를 제공

- **WHEN** 호출자가 다음 표에 맞는 Source를 제공한다.
- **THEN** 검사기는 해당 규칙에 필요한 자료를 선택한다.
- **AND** `text`는 문자열 `text`를, `file`은 `path`를, `revision`은 `revision`을 요구하며 `index`에는 별도 값이 필요 없다.

| 검사 | 허용하는 Source |
| --- | --- |
| `name`, `description`, `branch` | `text` 한 개 |
| `readme` | `text`, `file`, `index` 중 한 개 |
| `commit-message` | `text` 또는 `file` 한 개 |
| `pull-request` | `pr` 또는 `pr-create` 한 개 |
| `file-scope` | `index`나 `revision` 한 개 또는 `file` 목록 |

#### Scenario: 직접 검사에 PR 자료를 제공

- **WHEN** 입력이 `pr` 또는 `pr-create`다.
- **THEN** 검사기는 두 형식 모두에 전체 `headOid`, `baseOid`, 문자열 `title`, `body`를 요구한다.
- **AND** `pr`은 양의 정수 `number`를, `pr-create`는 base 저장소의 GitHub `owner/repo`인 `repository`, 전체 `refs/heads/…` 형태의 `headRef`·`baseRef`, 불리언 `draft`를 요구한다.
- **AND** 관측값은 호출자가 제공한 PR 자료와 그 식별값을 나타낸다.

#### Scenario: 생성 후보의 head와 base가 서로 다른 저장소에 있음

- **WHEN** 호출자가 `pr-create`에 `repository`로 `upstream/app`을, 선택 필드 `headRepository`로 `contributor/app`을 제공한다.
- **THEN** 검사기는 `headRepository`를 GitHub `owner/repo` 형식으로 검증한다.
- **AND** `observed`의 `pr-head`는 `contributor/app`, 전체 `headRef`, 전체 `headOid`를 식별하고 `pr-base`는 `upstream/app`, 전체 `baseRef`, 전체 `baseOid`를 식별한다.

#### Scenario: 기존 생성 후보가 head 저장소를 생략함

- **WHEN** 호출자가 `headRepository` 없이 이전 형식의 `pr-create`를 제공한다.
- **THEN** 검사기는 `repository`를 head와 base의 저장소로 사용하고 각 ref와 전체 OID를 관측값에 기록한다.

#### Scenario: PR 생성 후보의 저장소나 ref 형식이 잘못됨

- **WHEN** 호출자가 `headRepository`에 `owner/repo` 형식이 아닌 값을 제공하거나 생성 후보의 ref 또는 OID 형식이 잘못됐다.
- **THEN** 검사기는 `error`와 종료 코드 `1`을 반환한다.

#### Scenario: 필수 값이 빠진 지원 요청

- **WHEN** 호출자가 bundle을 지정해야 하는 경로에서 생략하거나 지원하는 요청에 필수 값이 빠져 있다.
- **THEN** 검사기는 부족한 자료를 보고하고 `needs-context`와 종료 코드 `3`을 반환한다.

#### Scenario: 제품 입력이 빠져 있다

- **WHEN** 제품 입력을 사용하는 검사기가 지정한 파일을 찾을 수 없거나 해당 검사의 필수 제품 필드가 빠져 있다.
- **THEN** 검사기는 빠진 파일 또는 필드를 보고하고 `needs-context`와 종료 코드 `3`을 반환한다.

#### Scenario: 지원하지 않는 제품 스키마 버전을 읽는다

- **WHEN** 검사기가 필드 구성을 확인한 제품 입력에서 지원하지 않는 `schemaVersion`을 읽는다.
- **THEN** 검사기는 지원하는 버전을 보고하고 `needs-context`와 종료 코드 `3`을 반환한다.

#### Scenario: 제품 입력의 형식이 잘못됨

- **WHEN** 제품 입력의 JSON을 해석할 수 없거나 선택한 검사 계약에서 사용하는 필드의 형식 검증에 실패한다.
- **THEN** 검사기는 해당 문제를 보고하고 `error`와 종료 코드 `1`을 반환한다.
- **AND** 다른 소비자가 사용하는 최상위 제품 필드는 이 오류의 근거에서 제외한다.

#### Scenario: 중복 옵션이나 지원하지 않는 계약

- **WHEN** 호출자가 `--bundle`, `--repository`, `--product` 중 하나를 반복하거나 대응하는 JSON 필드와 함께 지정한다.
- **THEN** 검사기는 `error`를 반환한다.
- **AND** 요청이나 Source에 알 수 없는 필드가 있거나 지원하지 않는 Source 조합 또는 구형 요청에도 `error`를 반환한다.

### Requirement: Check commit and branch mechanics for the selected input

`commit-message`는 지원하는 커밋 메시지의 문법을 확인해야 한다(MUST).
`branch`는 `refs/heads/…`의 Git 유효성, 제공받은 기준과 동명 로컬 ref, 선언한 `branchNamespace`의 정확한 접두어를 확인해야 한다(MUST).
제품이 `branchNameRule`을 선언하면 검사기는 접두어를 포함한 브랜치 이름 전체를 `pattern`에 대조해야 한다(MUST).
별도 규칙이 없으면 영문 소문자·숫자 케밥 케이스를 검사하고, 선언된 접두어가 있으면 그 뒤의 이름에 이 기본 형식을 적용해야 한다(MUST).

#### Scenario: 조건부 본문과 이슈 표기

- **WHEN** 최종 커밋 메시지에서 호환성을 깨는 변경이나 `revert`의 본문이 빠졌거나 관련 작업 표기가 잘못됐다.
- **THEN** 검사기는 해당 본문·참조 위반을 보고한다.
- **AND** 임시 메시지 접두어와 선언한 외부 영역 형식을 검사한 경우에도 실제 대상과 외부 관례의 증거 질문을 남긴다.

#### Scenario: 공통 제목 형식의 문안 언어를 바꿈

- **WHEN** 호출자가 공통 제목 형식에 맞는 메시지의 요약을 한국어 또는 영어로 제공한다.
- **THEN** 검사기는 두 입력에 같은 형식 조건을 적용한다.
- **AND** 실제 diff와 대상에 적용되는 문안 언어는 에이전트가 확인할 근거로 남긴다.

#### Scenario: 이름은 유효하나 기준이나 사용 상태를 확정해야 함

- **WHEN** 새 이름의 전체 Git ref와 선언된 접두어가 유효하지만 기준 commit을 찾지 못했거나 동명 로컬 브랜치가 있다.
- **THEN** 확인된 다른 위반이 없으면 검사기는 `needs-context`를 반환한다.
- **AND** 명시한 `context.baseRef`가 있으면 제품의 기본 기준보다 우선 사용한다.

#### Scenario: 기본 형식으로 브랜치 이름을 검사함

- **GIVEN** 별도 명명 규칙이 없으며 필요한 로컬 Git 근거를 제공했다.
- **WHEN** 후보를 `update-setup-guide`로 제공한다.
- **THEN** 검사기는 기본 이름 형식에 적합한 후보로 판정한다.
- **AND** 같은 조건에서 `Update_Setup_Guide`는 이름 형식 위반으로 판정한다.

#### Scenario: 대상 정규식을 브랜치 이름 전체에 적용함

- **GIVEN** `branchNameRule.pattern`이 `task/[A-Z]+_[0-9]+`이고 필요한 로컬 Git 근거를 제공했다.
- **WHEN** 후보를 `task/APP_12`로 제공한다.
- **THEN** 검사기는 `pass`를 반환한다.
- **AND** 같은 규칙에서 `task/APP_12-extra`는 패턴에 일부분만 일치하므로 이름 형식 위반으로 판정한다.

#### Scenario: 정규식에 맞는 이름이 Git ref 또는 호스트 접두어 조건을 위반함

- **GIVEN** `branchNamespace.prefix`가 `workspace-42/`이고 별도 정규식은 여러 접두어를 허용한다.
- **WHEN** 정규식에 맞고 Git에서 유효한 후보가 `workspace-42/`로 시작하지 않는다.
- **THEN** 검사기는 접두어 위반을 반환한다.
- **AND** 정규식과 접두어를 충족한 이름이라도 Git이 해당 전체 ref를 거부하면 Git ref 위반을 반환한다.

### Requirement: Check PR prose and declared output boundaries mechanically

`pull-request`는 제공받은 PR 후보의 입력 형식과 문구를 검사해야 한다(MUST).
PR의 기계 판정은 후보의 형식에 한정되며 실제 원격 저장소·ref·OID의 일치, diff나 검증 결과는 호출자가 확인해야 한다(MUST).
`file-scope`는 경로 상태 또는 Git 편입 후보를 검사해야 한다(MUST).

#### Scenario: 짧은 PR 본문과 미완성 문구

- **WHEN** 본문에 고정 소제목이 없으나 한 줄 제목과 본문의 기계 조건을 충족한다.
- **THEN** 검사기는 `pass`를 반환한다.
- **AND** 제목이 비어 있거나 여러 줄일 때, 알려진 자리표시자나 열린 코드 블록이 있을 때는 위반을 보고한다.

#### Scenario: 로컬 객체나 원격 조회 없이 PR 후보를 검사함

- **WHEN** 호출자가 로컬 Git 저장소와 제품 입력을 제공하지 않고 형식이 맞는 PR 후보를 전달한다.
- **THEN** 검사기는 후보의 제목·본문과 식별값의 형식으로 판정한다.
- **AND** 관측값은 전달받은 비교를 식별하며 실제 원격 상태와 변경 내용의 확인은 `semanticChecks`에 남긴다.

#### Scenario: 선언한 출력 경계의 쓰기와 편입

- **WHEN** `file` 후보가 실제 추적 경로와 충돌하거나 유효하게 제외되지 않은 선언 출력이다.
- **THEN** 검사기는 추적 충돌 또는 제외 위반을 보고한다.
- **AND** `index`나 `revision` 후보에 선언 출력의 추가·수정이 들어 있으면 편입 위반을 보고한다.

#### Scenario: 경로 해석으로 출력 경계 포함 여부가 바뀜

- **WHEN** `file` 후보의 요청 경로와 해석한 실제 경로 중 정확히 한쪽만 선언한 출력 경계에 속한다.
- **THEN** 검사기는 `aliased-boundary` 위반을 보고한다.

#### Scenario: 직접 검사에서 index와 revision을 각각 읽음

- **WHEN** 호출자가 `file-scope`에 실제 저장소와 `index` 또는 `revision`을 각각 제공한다.
- **THEN** 직접 `index` 검사는 현재 HEAD와 index 후보를 비교한다.
- **AND** `revision` 검사는 명시하거나 제품에서 선택한 기준 ref를 사용한다.
- **AND** 기준을 지정하지 않은 `revision` 검사는 첫 부모를 기준으로 쓰고 실제 루트 커밋이면 전체 변경을 사용한다.
- **AND** 읽을 수 없는 Git 객체가 확인에 필요하면 부족한 근거를 보고한다.
