# 제안

## Why

브랜치·커밋·PR 작업에 공통 형식을 적용하면 대상 저장소가 실제로 쓰는 규칙과 작업 후보를 놓칠 수 있다.
단독 스킬의 작업 범위를 안내하고, 작업 에이전트가 확인할 근거와 읽기 전용 검사로 판정할 형식을 명시한다.

## What Changes

- `repo-governance`의 `SKILL.md`와 `SPEC.md`에서 브랜치·worktree, 커밋 메시지, PR을 안내한다.
  저장소 이름·설명·GitHub Topics, README, 파일 편입은 각 담당 스킬에 연결한다.
- 새 브랜치 이름 전체에 제품의 `branchNameRule`을 적용할 수 있게 한다.
  Git ref와 호스트·자동화의 필수 접두어를 확인하고, 로컬 작업과 원격 통합에 맞춰 시작점을 고르며, 사용 중인 worktree의 담당자를 보존한다.
- 커밋 요약·본문과 PR 본문의 언어는 사용자 지정, 대상 저장소 규칙, 한국어 순으로 정한다.
  PR 제목은 실제 변경을 식별하게 쓰고, 제목에 적용되는 언어 지시를 따른다.
- 커밋은 실제 편입 diff를, PR은 현재 head·base의 변경 파일과 비교 결과를 근거로 쓴다.
- PR 생성 후보의 `repository`를 base 저장소로 유지하고, 선택 필드 `headRepository`로 포크의 head를 지정할 수 있게 한다.
  호출자는 원격 ref와 전체 OID를 확인하고, 검사기는 전달된 형식과 문구를 판정한다.
- 제품 입력은 `schemaVersion: 1`을 사용한다.
  각 검사기는 자신이 사용하는 필드를 검증하고, 명시적으로 선택한 기존 번들의 `bundle.version`과 `bundle.sha256`을 계속 처리한다.

## Capabilities

### New Capabilities

### Modified Capabilities

- `repository-conventions`의 작업 지침 경로, 브랜치·worktree 선택과 커밋·PR 작성 근거를 구체화한다.
- `governance-machine-checks`의 브랜치 명명 검사, PR 생성 입력과 관측값, 읽기 전용 판정 범위를 구체화한다.
- `governance-contract-resolution`의 공통 제품 스키마, 검사별 소비 필드와 기존 번들 입력의 호환 조건을 구체화한다.

## Impact

단독 `repo-governance`의 `SKILL.md`, `SPEC.md`, 작업별 가이드, 검사기와 제품 입력 문서에 적용한다.
문안 작성 흐름은 스킬 사례로 확인하고, 입력·판정·관측값은 직접 검사 호출로 확인한다.
