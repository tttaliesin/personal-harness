# README 작성 지침

## Purpose

`create-readme`는 저장소나 Gist에서 확인한 기능과 자료를 소개하고 설치·실행·복사·접속 방법을 안내한다.
스킬은 공통 판단 순서, 배치 조건, 결과물에 가져다 쓸 README 블록을 제공한다. [스킬 본문](../../../skills/custom/repository/create-readme/SKILL.md) · [배치 가이드](../../../skills/custom/repository/create-readme/references/readme-layout.md) · [통합 템플릿](../../../skills/custom/repository/create-readme/assets/README.md)

## Requirements

### Requirement: Select guidance for a project README

저장소나 Gist의 소개 README를 새로 작성하거나 기존 README의 첫 사용 경로·문서 구조·시각 배치를 개편하거나 검토할 때 `create-readme`를 선택할 수 있어야 한다(MUST).

#### Scenario: New project landing page

- **WHEN** 사용자가 프로젝트의 첫 README를 작성해 달라고 요청한다.
- **THEN** 저장소와 관련 작업 문서에서 프로젝트가 제공하는 기능과 자료, 명령·파일·접속 주소와 준비 조건을 확인한다.
- **AND** 사용자와 저장소가 위치를 지정하지 않은 경우 저장소 루트에 README를 둔다.

#### Scenario: Reviewing part of an existing README

- **WHEN** 사용자가 기존 README의 사용 안내나 배치 중 일부를 검토해 달라고 요청한다.
- **THEN** 요청한 범위와 연결된 문서 또는 사용 절차를 대조하고 문제 위치, 근거와 수정안을 제시한다.

### Requirement: Describe the project and guide the reader's first action

README는 프로젝트 이름과 구체적인 목적을 먼저 밝히고 독자가 첫 행동에 필요한 안내를 앞부분에서 찾을 수 있게 해야 한다(MUST).
README는 실제 사용 경로에 맞춰 첫 작업과 그 결과를 확인할 방법을 안내해야 한다(MUST).
선택한 대상에 따라 첫 명령·필수 인자·파일·접속 주소가 달라지면 선택 기준을 각 절차 앞에 제공해야 한다(MUST).
도구나 파이프라인의 소개에는 입력, 처리, 결과를 설명해야 한다(MUST).
사용법, 배지와 주장의 근거는 저장소에서 확인할 수 있어야 한다(MUST).

#### Scenario: Choosing between supported entry points

- **WHEN** 첫 명령, 필수 인자, 사용할 파일 또는 접속 주소가 선택한 대상에 따라 달라진다.
- **THEN** README는 선택 기준과 대상별 절차를 연결한다.
- **AND** 개요나 시각자료의 사용 여부와 배치는 독자가 이해해야 하는 내용에 맞춰 정한다.

#### Scenario: Common first action

- **WHEN** 독자가 공통 경로로 시작한 뒤 기능이나 작업을 고른다.
- **THEN** README는 공통 시작 경로를 앞에 두고 이후의 선택에 필요한 정보를 해당 위치에 둔다.

#### Scenario: Runnable project

- **GIVEN** 저장소에 실행할 수 있는 소프트웨어가 있다.
- **WHEN** README의 소개와 퀵스타트를 작성한다.
- **THEN** 지원하는 경로 가운데 가장 짧은 설정과 사용 예를 제시한다.
- **AND** 결과가 대상 환경이나 입력에 따라 달라지면 독자가 자신의 결과에서 확인할 항목을 안내한다.

#### Scenario: Project in design

- **WHEN** 프로젝트가 설계 중인 기능을 README에 소개한다.
- **THEN** 해당 기능을 계획 상태로 표시하고 계획 문서를 연결한다.
- **AND** 상세 결정과 진행 목록은 연결된 문서에 둔다.

#### Scenario: Published package, plugin, or release bundle

- **WHEN** 공개 패키지, 플러그인 또는 릴리스 번들의 퀵스타트를 작성한다.
- **THEN** 해당 배포물에 포함되는 파일을 기준으로 설치 명령과 사용 예를 확인한다.
- **AND** 기여자용 설정이나 빌드 절차의 독자가 다르면 해당 문서를 별도로 연결한다.

### Requirement: Use a readable README format

README의 언어와 표시 형식은 사용자 요청을 우선하고, 따로 지정하지 않으면 대상 README의 독자와 저장소 문서 규약을 따라야 한다(MUST).
확인한 자료로 독자가 필요로 하는 콘텐츠 역할을 구성하고 각 역할을 읽는 위치에 배치해야 한다(MUST).
제목 계층, 강조와 표현 형식은 대상 렌더러에서 독자가 주요 정보와 행동을 찾을 수 있도록 정해야 한다(MUST).

#### Scenario: README checker provides authoring guidance

- **WHEN** 독립 README 검사기가 후보를 검사하고 작성 지침을 반환한다.
- **THEN** 작성 지침은 사용자 요청이나 대상 README의 언어를 따르도록 안내한다.
- **AND** 기계 판정은 Markdown 구조와 링크로 결정한다.

#### Scenario: Relevant visuals and companion documents

- **WHEN** 프로젝트를 소개할 README의 표현 방식과 링크를 고른다.
- **THEN** 프로젝트를 식별하는 데 도움이 되면 기존 로고나 아이콘을 사용할 수 있다.
- **AND** 기존 대표 화면이 용도를 설명하면 소개 가까이에, 특정 동작이나 결과를 보여주는 자료는 해당 사용법 가까이에 둘 수 있다.
- **AND** 관련 라이선스, 기여 안내, 변경 이력은 해당 문서로 연결한다.

#### Scenario: Existing files as the starting point

- **GIVEN** 독자가 스킬이나 다른 파일을 골라 설치하거나 읽고 복사할 수 있다.
- **WHEN** 해당 프로젝트의 소개 문서를 작성한다.
- **THEN** 확인한 파일과 용도를 연결하고 실제 설치·읽기·복사 경로를 안내한다.
- **AND** 자료가 없는 시각자료나 데모 블록과 그 탐색 항목은 생략한다.

#### Scenario: Comparing paths in the target renderer

- **WHEN** 독자가 여러 사용 경로나 자료를 빠르게 비교해야 한다.
- **THEN** 비교 기준을 훑기 쉬운 문장, 목록 또는 표로 제시한다.
- **AND** 선택에 필요한 표의 설명이나 링크를 대상 렌더러의 좁은 화면에서 훑기 어려우면 작업별 제목과 목록으로 나눈다.

### Requirement: Verify README links and usage

README의 상대 링크는 README의 위치를 기준으로 해석하고 대상이 있는지 확인해야 한다(MUST).
명령, 예시, 시각자료가 실제 사용 경로와 일치하는지 확인하고 수행한 검사를 보고해야 한다(MUST).

#### Scenario: README has local links and usage instructions

- **WHEN** 로컬 문서를 연결하고 실행 방법을 제시하는 README를 검토한다.
- **THEN** README가 있는 디렉터리를 기준으로 상대 링크의 대상이 있는지 확인한다.
- **AND** 해당 진입점이 명령 옵션과 경로를 지원하는지 확인한다.
- **AND** 시각자료가 동작을 예시하면 실제 기능과 일치하는지 확인한다.

#### Scenario: Rendered preview is available

- **WHEN** 수정한 README의 렌더링을 미리 볼 수 있다.
- **THEN** 확인 대상의 배치와 가독성을 검토하고 렌더링 확인 범위를 보고한다.
