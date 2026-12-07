## MODIFIED Requirements

### Requirement: Accept the strict version 3 check request

직접 CLI는 Node.js 22.18 이상에서 stdin으로 JSON 요청 한 건을 받아야 한다(MUST).
검사기는 Git 후보를 읽을 때 Git을 사용해야 한다(MUST).
요청은 `schemaVersion: 3`, `operation: "check"`, `check`, `sources`, `context`를 사용해야 한다(MUST).
`context`의 공통 필드는 `repository`, `bundlePath`, `productPath`, `baseRef`다.
`repo-identity`는 이름 검사용 `context.repositoryNameRule`을 지원해야 한다(MUST).
`repositoryNameRule`은 규칙의 출처인 `source`와 이름 전체에 적용할 정규식 문자열 `pattern`을 포함한다.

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
- **AND** `pr`은 양의 정수 `number`를, `pr-create`는 GitHub `repository`의 `owner/repo`, 전체 `refs/heads/…` 형태의 `headRef`·`baseRef`, 불리언 `draft`를 요구한다.
- **AND** 관측값은 호출자가 제공한 PR 자료와 그 식별값을 나타낸다.

#### Scenario: 필수 값이 빠진 지원 요청

- **WHEN** 호출자가 bundle을 지정하지 않거나 지원하는 요청에 필수 값이 빠져 있다.
- **THEN** 검사기는 부족한 자료와 `needs-context`를 반환한다.

#### Scenario: 중복 옵션이나 지원하지 않는 계약

- **WHEN** 호출자가 `--bundle`, `--repository`, `--product` 중 하나를 반복하거나 대응하는 JSON 필드와 함께 지정한다.
- **THEN** 검사기는 `error`를 반환한다.
- **AND** 알 수 없는 필드, 지원하지 않는 Source 조합 또는 구형 요청에도 `error`를 반환한다.

### Requirement: Apply the published name and description mechanical conditions

`name`은 요청의 `context.repositoryNameRule`, 제품 설정의 `repositoryNameRule`, 공개 기본안 순서로 적용할 규칙을 선택해야 한다(MUST).
대상 규칙이 선택되면 이름 전체를 해당 규칙의 `pattern`에 대조해야 한다(MUST).
기본안은 저장소 이름의 케밥 케이스와 다섯 분류를 검사한다.
유효하게 선언한 플랫폼 이름 예외와 후보가 정확히 일치하면 해당 후보는 이름 검사에 통과한다.
`description`은 한 줄 제한과 작성용 자리표시자 유무를 확인해야 한다(MUST).

#### Scenario: 잘못된 표기와 분류를 구분

- **GIVEN** 대상 명명 규칙이 지정되지 않았다.
- **WHEN** 이름이 소문자 영숫자 케밥 케이스의 최소 두 단어 조건을 어기거나 그 표기를 만족하지만 첫 분류가 허용 목록 밖에 있다.
- **THEN** 검사기는 각각 `name-format`, `name-category`를 보고한다.
- **AND** 유효한 제품 예외의 정확한 이름과 일치하면 이름의 기계 조건을 통과한다.

#### Scenario: 대상 규칙으로 후보를 검사한다

- **GIVEN** 제품 설정에서 한 단어를 허용하고 요청에서 `svc_`로 시작하는 스네이크 케이스를 지정했다.
- **WHEN** `svc_order_history`와 `product-inventory-api`를 검사한다.
- **THEN** 검사기는 요청의 명명 규칙을 선택해 `svc_order_history`에 `pass`를 반환한다.
- **AND** 선택한 규칙에 맞지 않는 `product-inventory-api`에 `name-convention` 위반을 반환한다.

#### Scenario: 선택한 규칙에 필수 값이 빠지거나 정규식이 올바르지 않음

- **WHEN** 선택한 규칙에 필수 값이 빠졌거나 정규식이 올바르지 않다.
- **THEN** 검사기는 각각 `needs-context`와 `error`를 반환한다.

#### Scenario: 마침표만 다른 두 설명

- **WHEN** 같은 비어 있지 않은 한 줄 설명을 끝 마침표 유무만 바꿔 검사한다.
- **THEN** 두 설명은 같은 판정을 받는다.
- **AND** 빈 설명, 줄바꿈이나 알려진 작성용 자리표시자는 위반으로 보고한다.
