# 거버넌스 계약 해석 변경

## MODIFIED Requirements

### Requirement: Validate the product schema while retaining compatible local contracts

선택한 제품 입력은 UTF-8 JSON 객체와 공통 `schemaVersion: 1`을 사용해야 한다(MUST).
단독 검사에서 브랜치는 `baseRef`, `branchNamespace`, `branchNameRule`을, 커밋은 `commitConvention`을 사용할 때 검증해야 한다(MUST).
PR의 기계 판정은 전달한 후보에 근거해야 한다(MUST).
공유 제품 파일에는 해당 검사와 무관한 최상위 필드를 포함할 수 있다.
명시적으로 선택한 기존 번들과 함께 쓰는 제품 입력은 호환 가능한 `bundle.version`과 `bundle.sha256`을 읽을 수 있어야 한다(MUST).
기존 제품 입력의 `readmeProfile`도 호환 필드로 허용한다.

#### Scenario: 이전 bundle 식별자가 든 설정으로 호환 갱신

- **WHEN** 현재 배포물의 무결성이 유효하고 이전 worktree 설정에 올바른 형식의 기존 bundle 식별자가 있다.
- **THEN** 연결부는 새 배포물의 공통 규칙과 기존의 제품별 값을 함께 사용한다.
- **AND** 기존 기록과 제품 파일은 설치 갱신 후에도 도입의 근거로 유효하다.

#### Scenario: 명시적으로 선택한 기존 bundle과 제품 입력을 함께 검사함

- **WHEN** 호출자가 기존 bundle과 제품 파일을 명시했고 제품 파일에 `bundle`이 있다.
- **THEN** 검사기는 `bundle.version`과 SHA-256 형태의 `bundle.sha256`을 함께 검증한다.
- **AND** 선택한 배포물의 무결성은 해당 배포물의 manifest에서 확인한다.

#### Scenario: 제품이 고유 기준과 좁은 예외를 선언

- **WHEN** 제품 입력이 `sources`, `baseRef`, `outputBoundaries` 또는 지원하는 예외를 선언하고 해당 계약의 소비자가 그 값을 읽는다.
- **THEN** 소비자는 사용하는 필드의 형식과 값의 범위를 확인한다.
- **AND** 출력 경계는 저장소 상대 `path`, `purpose`, `lifetime`을 요구한다.
- **AND** 이름·커밋·브랜치 예외는 각각 정확한 이름, `upstream-area`와 실제 영역 목록, 정확한 접두어를 사용한다.
- **AND** 예외 출처에 필요한 `source`, `scope`, `expires`를 요구하고 내용의 효력은 에이전트가 현재 근거로 확인한다.

#### Scenario: 브랜치의 명명 규칙을 제품에서 읽음

- **WHEN** 브랜치 검사에 `branchNameRule`이 담긴 제품을 지정한다.
- **THEN** 검사기는 출처를 나타내는 비어 있지 않은 문자열 `source`와 이름 전체에 적용할 유효한 정규식 문자열 `pattern`을 요구한다.
- **AND** 필수 값의 누락은 `needs-context`로, 잘못된 형식이나 해석할 수 없는 정규식은 `error`로 보고한다.

#### Scenario: 공유 제품 설정을 서로 다른 검사에서 사용함

- **GIVEN** `schemaVersion: 1`인 제품 파일에 브랜치 규칙, 커밋 규칙과 다른 스킬의 설정이 함께 들어 있다.
- **WHEN** 호출자가 같은 파일로 브랜치와 커밋을 각각 검사한다.
- **THEN** 브랜치 검사는 커밋 규칙의 형식과 무관하게 브랜치 필드를 검증한다.
- **AND** 커밋 검사는 브랜치 규칙의 형식과 무관하게 `commitConvention`을 검증한다.
- **AND** 두 검사에는 저장소 이름, README와 파일 편입용 제품 필드를 함께 둘 수 있다.

#### Scenario: PR 후보와 공유 제품 설정을 함께 전달함

- **WHEN** 호출자가 형식에 맞는 PR 후보와 `schemaVersion: 1`인 제품 파일을 제공하고, 파일에 브랜치·커밋용 값이 들어 있다.
- **THEN** 검사기는 공통 제품 스키마를 확인하고 제공한 PR 후보의 형식으로 판정한다.
- **AND** PR 후보만 전달한 요청도 제품 파일 없이 검사할 수 있다.
