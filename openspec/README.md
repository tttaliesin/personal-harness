# Personal Harness 명세

이 저장소는 [단독 스킬](../README.md#자체-스킬과-어댑터)을 제공한다.
아래 마켓플레이스 관련 명세는 이전 배포의 참고 기준이다.
[`specs/`](specs/)의 이전 배포 기준은 2026-11-23에 확인한 공개 `main`의 배포 파일과 사용 지침이다.
기준 커밋은 [`a0eca5178f9b58ad727debaf5686a38076014e9e`](https://github.com/tttaliesin/personal-harness/commit/a0eca5178f9b58ad727debaf5686a38076014e9e)다.
이 기준은 마켓플레이스가 제공하는 버전을 가리킨다.
각 PC의 설치 상태와 실제 모델 세션 결과는 해당 환경의 관찰로 판단한다.

| 영역 | 기준 명세 |
| --- | --- |
| 마켓플레이스와 배포 | [Codex 마켓플레이스](specs/codex-git-marketplace/spec.md) · [단독 스킬과 외부 리소스](specs/skill-and-plugin-distribution/spec.md) · [자체 플러그인](specs/owned-plugin-sources/spec.md) |
| Repo Governance `0.2.0` | [저장소 규약](specs/repository-conventions/spec.md) · [도입과 계약 해석](specs/governance-contract-resolution/spec.md) · [기계 검사](specs/governance-machine-checks/spec.md) · [훅](specs/governance-host-hooks/spec.md) · [변경 후보](specs/governance-mutation-verification/spec.md) · [선택형 CI](specs/governance-ci-checks/spec.md) |
| Windows Agent Devkit `0.3.5` | [진단 CLI](specs/windows-diagnostic-cli/spec.md) · [프로젝트 요구](specs/windows-project-tool-requirements/spec.md) · [호스트 조회](specs/windows-host-observation/spec.md) · [작업 실행기](specs/windows-task-runner-advice/spec.md) · [추가 진단](specs/windows-advanced-diagnostics/spec.md) |
| Worker Orchestrator `0.1.6` | [프로젝트 제어](specs/worker-project-control/spec.md) · [실행과 병렬 배정](specs/worker-run-lifecycle/spec.md) · [결과 평가](specs/worker-result-evaluation/spec.md) · [이벤트 전달](specs/worker-event-delivery/spec.md) |
| 자체 스킬 | [README 작성](specs/readme-authoring/spec.md) · [개발환경](specs/development-environment-guidance/spec.md) · [저장소 산출물](specs/repository-artifact-guidance/spec.md) · [한글 타이포그래피](specs/korean-web-typography/spec.md) |
| 도구 및 어댑터 | [CodeGraph와 OpenSpec](specs/development-tool-routing/spec.md) · [Context7과 Microsoft Learn](specs/library-documentation/spec.md) · [NuGet](specs/nuget-package-tools/spec.md) · [FSD](specs/feature-sliced-design-guidance/spec.md) · [한국어 개발 문서](specs/korean-development-writing/spec.md) · [Taste](specs/frontend-design-skill/spec.md) · [Taste Windows 실행](specs/taste-windows-runtime/spec.md) · [Windows Computer Use](specs/windows-app-automation/spec.md) |

## 스킬 지침 변경

[단독 스킬 지침 보완](changes/refine-standalone-skill-guidance/proposal.md)에서 README, 개발환경, 저장소 산출물과 한글 타이포그래피의 변경과 검증을 확인할 수 있다.

## 이력

변경안은 [changes/](changes/)에서 확인한다.
완료된 변경의 제안, 설계와 당시 검증 내용은 [archive/](changes/archive/)에서 확인한다.
