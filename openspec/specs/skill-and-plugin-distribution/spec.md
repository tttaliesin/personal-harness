# 단독 스킬과 외부 리소스 배포

## Purpose

이 저장소가 유지하는 단독 스킬을 표준 `skills` CLI로 설치할 수 있게 한다.
외부 리소스는 원본과 갱신 기준을 확인할 수 있게 기록한다.

## Requirements

### Requirement: Install standalone skills and their resources

자체 스킬은 `skills/custom/<category>/<name>/`에, 외부 도구와 규격을 연결하는 어댑터는 `skills/adapters/<category>/<name>/`에 유지해야 한다(MUST).
작업 분류는 `repository`, `development`, `workflow`, `korean-writing`, `frontend` 중에서 선택한다.
스킬 실행에 필요한 참조·스크립트와 런타임 선언은 해당 `SKILL.md`와 같은 스킬 폴더에 둬야 한다(MUST).

#### Scenario: 표준 CLI로 단독 스킬 설치

- **WHEN** 사용자가 `skills/`를 표준 `skills` CLI의 설치 원본으로 지정한다.
- **THEN** CLI에서 작업 분류 아래의 자체 스킬과 어댑터를 찾아 설치할 수 있다.
- **AND** 사용자는 CLI가 지원하는 에이전트와 설치 범위를 선택할 수 있다.

#### Scenario: 개별 스킬 선택

- **WHEN** 사용자가 `--skill <name>`으로 스킬 하나를 선택한다.
- **THEN** 선택한 스킬의 지침과 동반 파일을 설치할 수 있다.

### Requirement: Record external resource sources and update criteria

외부 스킬, 참조 자료, 플러그인, MCP 서버와 CLI의 공식 출처와 선택 기준은 `external-resources.toml`에서 확인할 수 있어야 한다(MUST).
각 리소스는 해당 출처의 설치 및 갱신 절차를 사용해야 한다(MUST).

#### Scenario: 외부 리소스 또는 어댑터의 의존성 확인

- **WHEN** 사용자가 외부 리소스의 원본 또는 어댑터의 선행 도구를 확인한다.
- **THEN** 매니페스트와 외부 리소스 안내에서 해당 원본, 설치에 필요한 경로 또는 패키지 식별자와 갱신 기준을 찾을 수 있다.
- **AND** 외부 원본의 파일과 각 환경의 접속·사용자 설정은 해당 원본 및 환경에서 관리한다.

### Requirement: Verify publicly distributed content from the repository

저장소 루트의 검사는 각 스킬의 폴더 이름과 `SKILL.md`의 이름을 대조해야 한다(MUST).
직접 실행하는 스킬은 해당 폴더의 스크립트와 참조를 사용해야 한다(MUST).

#### Scenario: 단독 스킬의 설치 구조 검증

- **WHEN** 저장소 루트에서 `npm test`를 실행한다.
- **THEN** 검사는 두 스킬 그룹에서 단독 스킬을 확인하고 Repo Identity, Repo Governance와 Worker Orchestrator의 진입점을 실행한다.

## 근거

[설치 안내](../../../README.md#설치) · [외부 리소스 목록](../../../external-resources.toml) · [스킬 검사](../../../tests/distribution.test.mjs)
