---
name: repo-governance
description: 브랜치와 worktree의 생성·재사용·정리, 커밋 메시지 작성·검토와 편입 후보 확인, PR 작성·검토·등록·수정·머지에 사용한다. 브랜치 이름, 커밋 메시지, PR 후보의 형식을 읽기 전용으로 확인할 때도 사용한다.
---

# 저장소 작업 기준

사용자 지시와 대상 저장소의 규칙을 먼저 확인한다.
요청에 맞는 지침을 읽고 실제 변경과 검증 결과를 보여 주는 자료를 확인한다.

| 요청 | 지침 |
| --- | --- |
| 브랜치 이름 제안·검토, 브랜치 생성·이름 변경·재사용 | [이름과 ref](guides/repo-branch/guide.md#이름과-ref) |
| worktree 선택·배정·인계, 로컬 브랜치와 worktree 정리 | [작업 배정](guides/repo-branch/guide.md#작업-배정) · [로컬 정리](guides/repo-branch/guide.md#로컬-정리) |
| 커밋 메시지 작성·검토, 편입 후보 확인과 커밋 | [커밋](guides/repo-commit/guide.md) |
| PR 제목·본문 작성과 검토, PR 등록·수정·머지 | [PR](guides/repo-pull-request/guide.md) |

기계 검사가 유용하거나 요청받으면 실제 후보를 전달한다. [검사 명령과 요청 형식](docs/checker.md)
문안을 요청받으면 확인한 근거로 초안을 제공한다.
실제 변경을 요청받으면 확인한 대상에 Git이나 호스트 도구로 반영한다.

## 관련 작업

- 저장소 이름·설명과 GitHub Topics는 `repo-identity`를 사용한다.
- README 작성과 검사는 `create-readme`를 사용한다.
- 커밋과 머지에 들어갈 파일을 포함해 파일 배치·Git 편입·산출물을 판단할 때는 `repository-artifacts`를 사용한다.
