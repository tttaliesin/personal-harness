---
name: repo-governance
description: 저장소 규약에 맞춰 브랜치와 worktree를 다루거나 커밋 메시지와 PR을 작성·검토할 때 사용한다. 브랜치, 커밋 메시지, PR 후보의 규칙 준수 여부를 읽기 전용으로 확인할 때도 사용한다.
---

# 저장소 작업 기준

사용자 지시와 저장소의 기준을 먼저 확인한다.
요청에 맞는 지침을 읽고, 해당 기능이나 변경을 보여 주는 코드·문서·Git 후보를 확인한다.

| 요청 | 지침 |
| --- | --- |
| 브랜치 이름 | [브랜치](guides/repo-branch/guide.md) |
| 커밋 메시지 | [커밋 메시지](guides/repo-commit/guide.md) |
| PR 제목과 본문 | [PR](guides/repo-pull-request/guide.md) |

후보에 기계 검사가 필요하면 [검사 명령과 요청 형식](docs/checker.md)을 사용한다.
검사 결과의 관찰 범위와 에이전트가 판단할 항목을 각각 확인한다.
저장소 이름과 설명은 `repo-identity`, README는 `create-readme`, 파일 편입은 `repository-artifacts`의 지침을 사용한다.
