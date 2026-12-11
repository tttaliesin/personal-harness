# 설계

## Context

단독 `repo-governance`는 작업별 가이드와 읽기 전용 검사 명령을 제공한다.
작업 에이전트는 대상 저장소의 규칙을 읽어 문안을 작성하고, Git·호스트 도구로 실제 후보를 확인한다.
이 변경의 배경과 대상 기능은 제안서에 있다. [제안](proposal.md)

## Goals / Non-Goals

`SKILL.md`와 `SPEC.md`에서 브랜치·worktree, 커밋, PR의 지침과 검사 명령을 찾을 수 있게 한다.
저장소 이름·설명·Topics, README, 파일 배치와 Git 편입은 각각 `repo-identity`, `create-readme`, `repository-artifacts`의 지침에 연결한다.
`assign-worker-worktree`는 워커 배정, 실제 체크아웃 확인과 보관을 맡는다.
이 설계에서는 브랜치를 준비하거나 이어갈 에이전트가 시작점과 현재 담당자를 확인하는 흐름을 다룬다. [선행 변경](../assign-worker-worktree/proposal.md)

## Decisions

### 브랜치 시작점과 이름

에이전트는 먼저 사용자와 저장소가 지정한 시작점을 찾는다.
원격에 통합할 작업이면 통합 대상 저장소의 현재 ref와 전체 OID를 확인하고, 시작점 지정이 없으면 그 커밋에서 시작한다.
원격이 없는 저장소에서는 선택한 로컬 ref나 `HEAD`가 가리키는 커밋을 확인해 시작점으로 쓸 수 있다.
브랜치를 만들거나 이름을 바꾸기 전에는 실제 worktree, 동명 로컬 ref의 용도와 현재 담당자를 대조한다.
같은 작업이 이미 진행 중이면 해당 담당자와 변경을 보존하고, 명시적으로 인계했으면 기존 브랜치와 worktree에서 이어간다.

검사기에 넘길 시작점은 `context.baseRef`에 지정할 수 있으며 이 값이 제품의 `baseRef`보다 우선한다.
별도 `branchNameRule`이 있으면 `pattern`을 `refs/heads/`를 붙이기 전의 이름 전체에 맞춘다.
선언된 호스트·자동화 접두어가 있으면 이름의 처음을 `branchNamespace.prefix`와 대조하고, 기본 형식을 적용할 때는 접두어 뒤의 작업 이름에 소문자 케밥 케이스를 검사한다.
Git에는 접두어를 포함한 전체 `refs/heads/…`를 전달해 ref의 유효성을 확인한다.
검사기는 입력에서 확인한 형식과 로컬 근거를 보고하고, 에이전트는 `source`가 가리키는 저장소 규칙과 접두어의 실제 적용 범위를 확인한다. [브랜치 명세](specs/repository-conventions/spec.md), [검사 명세](specs/governance-machine-checks/spec.md)

### 커밋과 PR 문안의 근거

일반 커밋의 제목과 본문은 현재 HEAD와 index의 실제 편입 diff에서 작성한다.
amend나 squash는 최종 커밋에 들어갈 비교 범위를 사용한다.
공통 검사기가 지원하지 않는 형식을 확인해야 할 때는 대상 저장소가 제공하는 검사 도구를 사용한다.

PR 문안은 호스트가 보여 주는 변경 파일 또는 같은 후보의 로컬 `git diff <base-oid>...<head-oid>`에서 작성한다.
호스트에 적용할 때 호출자가 현재 원격 head와 base의 실제 저장소·ref·전체 OID를 각각 확인한다.
비교 후보가 바뀌면 변경 파일과 검증 기록을 현재 후보에 대조한다.

커밋 요약과 본문, PR 본문의 일반 문장은 사용자 지정, 대상 저장소 규칙, 한국어 순으로 작성한다.
PR 제목은 실제 변경을 식별해야 한다.
제목에도 적용되는 언어 지시가 있으면 사용자 지정과 대상 저장소 규칙 순으로 적용한다.
두 곳 모두 제목 언어를 정하지 않으면 변경을 식별하기 좋은 언어를 고를 수 있다.
언어와 설명의 근거는 에이전트가 읽고, 검사기는 제목·본문과 입력 식별값의 형식을 판정한다. [커밋과 PR 명세](specs/repository-conventions/spec.md)

### PR 후보의 저장소와 관측값

`pr`에는 번호와 head/base 전체 OID 및 제목·본문을 담는다.
`pr-create`의 `repository`는 base 저장소이고, 선택 필드 `headRepository`는 head 저장소다.
`headRepository`를 생략한 기존 입력은 두 ref의 저장소로 모두 `repository`를 사용한다.
Source의 저장소는 GitHub `owner/repo`이고, `context.repository`는 로컬 경로다.

생성 후보의 `pr-head`와 `pr-base` 관측값에서 `target`은 각각의 `owner/repo@refs/heads/…`, `digestOrOid`는 각각의 전체 OID다.
포크와 업스트림에서 같은 브랜치 이름을 써도 두 관측값을 구별할 수 있다.
이 판정의 효력은 전달한 후보의 형식과 문구에 한정된다. [검사 명세](specs/governance-machine-checks/spec.md)

### 제품 입력의 소비 범위

명시한 제품 파일은 공통 `schemaVersion: 1`을 확인한 뒤 검사에 필요한 값만 읽는다.
브랜치에는 `baseRef`, `branchNamespace`, `branchNameRule`이, 커밋에는 `commitConvention`이 해당한다.
PR 판정의 자료는 제공한 후보이며 제품 설정 없이도 호출할 수 있다.
공유 제품 파일의 최상위 필드는 그 값을 소비하는 도구에서 검증한다.
명시적으로 선택한 기존 번들과 제품 파일을 함께 쓰면 `bundle.version`과 `bundle.sha256`의 형식도 확인한다.
배포 파일의 무결성은 선택한 번들의 manifest로 확인한다. [제품 계약 명세](specs/governance-contract-resolution/spec.md)

## Risks / Trade-offs

- 원격 확인 뒤 ref가 이동할 수 있다 → 등록·수정·머지에 쓸 현재 후보의 ref와 OID를 대조하고 달라진 비교를 다시 확인한다.
- 문서 사례와 검사 결과는 서로 다른 근거를 제공한다 → 가이드에서는 선택 기준과 문안을 확인하고, 런타임에서는 입력·종료 코드·판정·관측값을 확인한다.
- 대기 중인 이름 규칙·Topics 변경도 공통 v3 요청 요구사항을 수정한다 → 게시 순서에 맞춰 같은 요구사항을 병합할 때 각 변경의 입력 계약을 함께 반영한다. [대상 명명 규칙](../use-target-repository-naming-rules/specs/governance-machine-checks/spec.md), [GitHub Topics](../add-github-topics-to-repo-identity/specs/governance-machine-checks/spec.md)

## Migration Plan

기존 `schemaVersion: 1` 제품 파일을 그대로 사용할 수 있다.
별도 명명 규칙이 필요한 제품만 출처와 정규식을 `branchNameRule`에 추가한다.
포크에서 PR을 만들 때는 `pr-create`의 `headRepository`에 실제 head 저장소를 지정한다.
문서 사례와 검사 계약을 검증한 결과는 작업 목록에 반영한다. [작업 목록](tasks.md)
