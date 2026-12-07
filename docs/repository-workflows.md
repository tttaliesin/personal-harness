# 개발환경과 저장소 산출물

이 가이드는 스킬을 개발할 때 사용할 환경과 산출물의 보관 위치를 설명한다.

## 역할과 선택

| 담당 | 역할 |
|---|---|
| [`development-environment`](../skills/custom/development/development-environment/SKILL.md) | 기존 스택에서 실행·테스트 환경을 구성하고 필요한 의존성이나 시뮬레이터를 검증 |
| [`repository-artifacts`](../skills/custom/repository/repository-artifacts/SKILL.md) | 파일 위치, Git 편입·제외와 산출물 보관·정리·반출 증거 확인 |
| 대상 저장소의 규칙 | 해당 저장소의 문서 경로, Git 추적 제약과 필수 검증 절차를 정의 |
| 대상 저장소 | 실제 환경 설정, 실행 파일, 테스트와 CI 설정을 관리 |

스킬은 작업 목적에 따라 선택한다.
사용자 지시와 대상 저장소의 규칙을 우선한다.
`repository-artifacts`는 Repo Governance 활성화 여부와 관계없이 같은 기준을 사용한다. [파일 편입 규약](../skills/custom/repository/repository-artifacts/references/file-inclusion.md)

```mermaid
flowchart LR
    E["실행·테스트 환경 작업"] --> D["development-environment"]
    A["파일 위치·Git 편입·산출물 정리"] --> F["repository-artifacts"]
    G["대상 저장소의 규칙"] --> D
    G --> F
    D --> I["기존 환경에서 실행과 검증"]
    F --> C["파일 편입 규약"]
```

## 개발환경과 테스트

기존 실행·테스트 명령으로 충분하면 그 명령을 사용한다.
개발환경을 보완할 때는 런타임, 잠금 파일, 지원 프레임워크와 배포 경로부터 확인한다.
Windows 서비스의 호스트 동작은 실제 Windows에서 필요한 범위를 검증한다.
Deployment Simulator는 검증할 외부 경계나 장애 시나리오에 필요할 때 선택한다.

이 저장소의 루트에서는 `npm test`로 스킬의 배치와 실행을 확인한다.
Windows 개발환경 진단은 [런타임 준비](../skills/custom/development/environment-doctor/docs/diagnostic-cli.md#실행-전제조건)를 마친 뒤 루트에서 `npm run test:doctor`로 검사한다.

## 문서와 테스트 자산

| 자료 | 이 저장소에서 보관할 위치 |
|---|---|
| 유지하는 배포·개발 가이드 | `docs/`에서 Git 추적 |
| OpenSpec 제안·설계·명세·진행 상태 | `openspec/`의 기존 규약에 따라 Git 추적 |
| 공유할 검증 보고서 | `docs/history/`에서 Git 추적 |
| 로컬 검토 초안과 원시 진단 결과 | Git에서 무시하는 `.local/reviews/` 또는 `.local/artifacts/` |
| 스킬 테스트, 픽스처와 승인된 기준 데이터 | `tests/`에서 Git 추적 |
| 공개 배포를 검사하는 공통 테스트 | [`tests/distribution.test.mjs`](../tests/distribution.test.mjs)에서 Git 추적 |
| 생성한 테스트 보고서, 커버리지와 추적 로그 | Git에서 무시하는 도구의 출력 경로 또는 로컬 경로 |

추적하지 않는 출력 경로의 제외 여부는 `git check-ignore -q -- <path>`의 종료 코드로 확인한다.
종료 코드 `0`은 제외를, `1`은 제외되지 않았음을 뜻한다.
적용된 규칙과 예외를 찾을 때는 `git check-ignore -v -- <path>`를 사용한다.
커밋할 때는 staged 파일 목록과 diff를 확인한다.
추적 중인 파일을 정리할 때는 현재 트리와 과거 커밋을 각각 확인한다. [Git의 제외 규칙](https://git-scm.com/docs/gitignore)
