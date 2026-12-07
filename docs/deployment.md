# 단독 스킬 설치

## 설치와 갱신

표준 `skills` CLI로 이 저장소의 `skills/`를 지정한다. [설치 명령](../README.md#설치)

자체 스킬의 원본은 `skills/custom/`에 있고, 외부 도구와 규격을 연결하는 어댑터는 `skills/adapters/`에 있다.
각 그룹에서 [작업 분류](../README.md#자체-스킬과-어댑터) 아래에 스킬 폴더를 둔다.
변경한 스킬을 다시 설치할 때 같은 원본 경로와 스킬 이름을 선택한다.

## 개발 중인 스킬 사용

개발 중에는 사용할 스킬 폴더의 실제 경로를 확인한다.
스킬이 제공하는 실행 명령과 참조는 해당 폴더의 `SKILL.md`를 따른다.
시스템이나 에이전트 프로필에 연결한 스킬이 있으면 사용할 사본을 먼저 확인한다.

- [Repo Governance](../skills/custom/repository/repo-governance/SKILL.md)
- [Windows 개발환경 진단](../skills/custom/development/environment-doctor/SKILL.md)
- [Worker Orchestrator](../skills/custom/workflow/worker-orchestrator/SKILL.md)

## 이전 배포 기록

기존 Codex 마켓플레이스의 경로와 배포본 해시는 당시 공개 커밋의 배포 문서에 있다. [2026-11-24 배포 기록](https://github.com/tttaliesin/personal-harness/blob/283bcb24f11bfa020c83d829b6f1a67eafb41e9d/docs/deployment.md)
