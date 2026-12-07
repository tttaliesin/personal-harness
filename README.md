# Personal Harness

Codex 등 에이전트에 설치해 **저장소 관리, 개발환경 점검, 변경 명세 작성, 한국어 문서와 UI 검토**에 쓰는 스킬 모음입니다.
자체 스킬은 작업 절차와 점검 기준을 제공하고, 어댑터는 OpenSpec·STE-KO·humanize-korean·Taste를 연결합니다.

[작업 지도](#자체-스킬과-어댑터) · [설치](#설치) · [수정과 검증](#수정과-검증)

## 자체 스킬과 어댑터

하려는 작업을 찾고, 그 아래에 표시된 스킬 이름을 선택합니다.

![Personal Harness 작업 지도. 다섯 작업 분야에 자체 스킬 8개와 어댑터 4개를 연결합니다.](docs/assets/personal-harness-skill-map.png)

<details>
<summary>스킬 정의와 사용 조건 12개</summary>

- **저장소 관리**
  - [create-readme](skills/custom/repository/create-readme/SKILL.md) · README 작성·개편·검토
  - [repo-identity](skills/custom/repository/repo-identity/SKILL.md) · 저장소 이름·한 줄 설명 정하기
  - [repo-governance](skills/custom/repository/repo-governance/SKILL.md) · 브랜치·워크트리·커밋·PR 작업
  - [repository-artifacts](skills/custom/repository/repository-artifacts/SKILL.md) · 산출물 위치·Git 편입 판단
- **개발환경**
  - [development-environment](skills/custom/development/development-environment/SKILL.md) · 실행·통합 테스트 환경 구성·복구
  - [environment-doctor](skills/custom/development/environment-doctor/SKILL.md) · Windows 도구·요구 버전·작업 실행기 점검
- **명세·작업 운영**
  - [openspec-workflow](skills/adapters/workflow/openspec-workflow/SKILL.md) · OpenSpec 변경안 작성·구현·검증
  - [worker-orchestrator](skills/custom/workflow/worker-orchestrator/SKILL.md) · Codex Desktop 워커 배정·결과 확인
- **한국어 문서**
  - [ste-ko](skills/adapters/korean-writing/ste-ko/SKILL.md) · 한국어 기술 문서에 STE-KO 적용
  - [humanize-windows-runtime](skills/adapters/korean-writing/humanize-windows-runtime/SKILL.md) · Windows에서 humanize-korean 윤문 실행
- **프런트엔드**
  - [korean-typography](skills/custom/frontend/korean-typography/SKILL.md) · 한국어 UI 서체·줄바꿈·글리프 확인
  - [taste-windows-runtime](skills/adapters/frontend/taste-windows-runtime/SKILL.md) · Windows에서 Taste 브라우저 검사

</details>

## 설치

`skills` CLI를 실행하려면 Node.js 22.20 이상이 필요합니다. [skills CLI 요구 사항](https://github.com/vercel-labs/skills/blob/main/README.md#install-a-skill)

### 체크아웃에서 설치

이 저장소의 체크아웃 루트에서 다음 명령을 실행하면 `repo-identity`를 Codex 사용자 범위에 설치합니다.

```sh
npx skills@latest add ./skills --skill repo-identity -a codex -g
```

다른 스킬은 `--skill` 뒤의 이름을 바꿉니다.
사용자 범위에 설치된 스킬은 `npx skills@latest list -g`로 확인합니다.

### 공개 저장소에서 설치

스킬을 사용할 프로젝트 폴더에서 다음 명령을 실행합니다.

```sh
npx skills@latest add https://github.com/tttaliesin/personal-harness/tree/main/skills -a codex
```

`--list`로 설치할 수 있는 스킬을 확인하고 `--skill`로 하나를 고를 수 있습니다.
사용자 범위에 설치하려면 `-g`를 붙이고, 대상 에이전트를 고를 때는 `-a` 뒤에 이름을 지정합니다. [설치와 갱신](docs/deployment.md)

## 수정과 검증

스킬은 `skills/<그룹>/<작업 분류>/<스킬 이름>/`에 있습니다.
수정할 스킬의 `SKILL.md`에서 실행 명령과 참조를 확인합니다.
저장소 루트에서 Node.js 24 이상으로 `npm test`를 실행합니다.
Windows 진단 테스트는 [런타임 준비](skills/custom/development/environment-doctor/docs/diagnostic-cli.md#실행-전제조건)를 마친 뒤 루트에서 `npm run test:doctor`로 실행합니다.

- 파일을 둘 위치와 검증 절차를 확인합니다. [개발과 검증](docs/repository-workflows.md)
- 어댑터가 연결하는 도구와 규격의 출처를 확인합니다. [외부 리소스 목록](external-resources.toml)
