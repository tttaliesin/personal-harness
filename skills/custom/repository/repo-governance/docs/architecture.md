# 작업별 검사 구조

작업 에이전트는 사용자 지시와 저장소 규칙을 우선한다.
요청에 맞는 스킬은 작성 지침과 사례를 제공한다.
작업에 해당하는 검사 명령은 필요할 때 전달받은 Source를 읽고 `findings`와 의미 판단에 필요한 질문을 반환한다.
요청된 실제 변경은 에이전트가 저장소의 절차에 따라 기존 도구로 수행한다.

```mermaid
sequenceDiagram
    participant A as 작업 에이전트
    participant R as 스킬·저장소 자료
    participant C as 해당 작업의 검사 명령
    participant T as 기존 작업 도구
    A->>R: 규칙과 근거 읽기
    opt 검사가 유용하거나 요청받음
        A->>C: 확인할 후보 전달
        C-->>A: 기계 판정과 확인한 대상
    end
    opt 사용자가 실제 변경을 요청함
        A->>T: 저장소 절차에 따라 변경
        T-->>A: 실제 결과
    end
```

## 구성 파일

| 경로 | 책임 |
|---|---|
| `guides/`·`specs/` | 작업별 지침과 규약·템플릿 |
| `guides/<작업>/scripts/` | 커밋 메시지, 브랜치, PR의 독립 CLI |
| `checks/shared/contracts.mjs`·`inputs.mjs`·`runner.mjs` | 공통 JSON 계약, 자료를 읽는 방법, stdin·stdout과 종료 코드 처리 |
| `checks/shared/placeholders.mjs`·`markdown.mjs` | 자리표시자 판정과 Markdown 구문 읽기 |
| `checks/shared/vendor/` | Markdown 파서와 라이선스 |
| `scripts/check.mjs` | 검사 종류를 선택하는 공용 CLI와 `runCheck` |
| `assets/policy.json`·`assets/product.example.json` | 기계 규칙과 선택형 제품 입력 예시 |

경로는 스킬 루트 기준이다.
공용 CLI는 요청에서 지정한 검사 모듈을 호출한다.
저장소 이름·설명·GitHub Topics는 `repo-identity`, README는 `create-readme`, 파일 편입은 `repository-artifacts`에서 검사한다.
각 검사는 필요한 스킬의 실행 파일에 요청을 전달한다.
검사 명령은 전달된 자료와 Git 후보를 읽는다.
공용 제품 설정을 전달하면 선택한 검사에 필요한 필드를 검증한다.

## 결과의 범위

[검사기](checker.md)가 반환하는 내용 해시와 OID는 실제 읽은 후보를 식별한다.
PR의 head와 base 커밋은 호출자가 원격 자료와 대조해 전달한다.
내용·worktree·기준 ref가 달라졌다면 현재 작업에 필요한 근거를 다시 확인한다.
검사 결과는 읽은 후보의 상태를 설명한다.
실제 변경과 저장소에서 요구하는 조건은 Git과 호스트가 처리한다.
