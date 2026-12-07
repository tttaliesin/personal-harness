# 읽기 전용 검사

Node.js 22.18 이상과 Git을 사용한다.
스킬의 루트에서 검사 명령에 요청 JSON 한 건을 전달한다.

| 검사 | 명령 파일 |
| --- | --- |
| 커밋 메시지 | [check-commit-message.mjs](../guides/repo-commit/scripts/check-commit-message.mjs) |
| 브랜치 | [check-branch.mjs](../guides/repo-branch/scripts/check-branch.mjs) |
| PR | [check-pull-request.mjs](../guides/repo-pull-request/scripts/check-pull-request.mjs) |

대상별 명령에서는 `check`를 생략할 수 있다.
요청에 `check`가 있으면 공용 `scripts/check.mjs`를 사용할 수 있다.
파일이나 Git 후보를 읽으려면 `context.repository` 또는 `--repository`로 대상 저장소를 지정한다.
별도 제품 기준이 필요하면 `context.productPath` 또는 `--product`를 사용한다.
결과의 `source-policy` 관찰값은 사용한 정책의 경로와 해시를 보여 준다.

저장소 이름과 설명은 단독 스킬 `repo-identity`에서 검사한다.

PowerShell에서 커밋 메시지 검사 예시를 실행한다.

```powershell
'{"schemaVersion":3,"operation":"check","sources":[{"kind":"text","text":"fix: 결제 검증을 보완한다"}],"context":{}}' |
    node guides/repo-commit/scripts/check-commit-message.mjs
```

## 요청 필드

| 필드 | 값 |
|---|---|
| `schemaVersion` | 정수 `3` |
| `operation` | `"check"` |
| `check` | 대상별 명령에서는 생략할 수 있다. 지정할 때는 그 명령의 검사 종류를 사용한다. 호환 명령에서는 아래 표의 검사 종류를 명시한다. |
| `sources` | 아래 Source 조합에 맞는 배열 |
| `context` | `{repository?:string,bundlePath?:string,productPath?:string,baseRef?:string}` 형태의 객체. 대상별 명령에는 별도 입력이 없을 때 `{}`를 전달할 수 있다. |

| Source | 정확한 필드 |
|---|---|
| text | `{kind:"text",text:string}` |
| file | `{kind:"file",path:string}` |
| pr | `{kind:"pr",number:integer,headOid:string,baseOid:string,title:string,body:string}` |
| pr-create | `{kind:"pr-create",repository:string,headRef:string,baseRef:string,headOid:string,baseOid:string,title:string,body:string,draft:boolean}` |

| 검사 | 허용 Source | 기계 확인 범위 | 작업 에이전트의 남은 판단 |
|---|---|---|---|
| `commit-message` | text 또는 file 한 개 | type·scope·구분자·빈 줄·참조 표기 | 실제 diff와 의미·한국어·영향·참조·정리 예외 |
| `branch` | text 한 개 | 이름 본문·Git ref 유효성·제공한 namespace와 실제 기준 | 작업 목적·기준 선택·기존 이름의 용도·host 필요성 |
| `pull-request` | pr 또는 pr-create 한 개 | 제목, 본문 코드 블록과 자리표시자, head·base·draft 입력 형식 | 실제 원격 대상, diff, 한국어 설명, 검증과 영향 |

실제 경로·Git 후보를 읽는 검사에는 `context.repository`가 필요하다.
필요한 제품 기준과 호스트 접두어는 [제품 입력](repository-policy.md)에서 제공한다.
입력 누락은 성공으로 대체하지 않는다.
`fixup!`·`squash!`·`amend!`의 표기 통과는 임시 예외의 성립을 뜻하지 않는다.
현재 작업 에이전트가 대상 커밋·허용된 작업 범위·정리 계획·최종 메시지를 확인해야 한다.
이 근거의 미확인을 기계 검사기의 의미 승인 필드로 대신하지 않는다.
PR Source에는 호출자가 실제 원격 대상과 대조한 자료를 담는다.
pr-create는 아직 번호가 없는 생성 후보다.
`repository`는 GitHub.com의 `owner/repo`, `headRef`와 `baseRef`는 전체 `refs/heads/...` 이름이다.
전체 head/base OID와 boolean `draft`를 명시하며 기존 pr 계약의 필수 번호를 완화하지 않는다.
호출자는 실제 조회한 원격 ref와 OID를 생성 후보에 넣는다.
PR 본문의 Markdown은 번들에 포함한 `markdown-it` 15.0.3으로 해석한다.
파서의 [MIT 라이선스](../checks/shared/vendor/markdown-it.LICENSE)를 함께 배포한다.
파서는 구문 구조를 읽으며 설명의 충분성이나 실제 업무 의미를 판단하지 않는다.

## 응답

stdout에는 JSON 한 줄을 출력한다.

```json
{
  "schemaVersion": 3,
  "rulesVersion": "0.2.0",
  "check": "commit-message",
  "scope": "mechanical",
  "decision": "pass",
  "observed": [],
  "findings": [],
  "semanticChecks": [
    {
      "ruleId": "K4",
      "question": "이 유형과 요약이 저장소 규약에 따라 실제 변경을 설명하는가?",
      "requiredEvidence": ["실제 변경 내용과 커밋 규약", "변경 목적과 영향"]
    }
  ]
}
```

위 예시의 `semanticChecks`는 실제 응답 필드의 모양과 의미를 한국어로 보여준다.
`ruleId`에는 검사기가 반환한 규약 식별자가 들어간다.
실제 응답의 `observed`에는 실제 읽은 대상만 들어간다.
실제 `semanticChecks`에는 검사 종류에 필요한 의미 질문이 남는다.

| 필드 | 항목 형식 |
|---|---|
| `observed` | `{kind:string,target:string,digestOrOid:string}` |
| `findings` | `{ruleId:string,code:string,message:string,target:string}` |
| `semanticChecks` | `{ruleId:string,question:string,requiredEvidence:string[]}` |

| decision | CLI 종료 코드 | 처리 |
|---|---|---|
| `pass` | 0 | 검사한 기계 조건을 충족한다.<br>작업 에이전트는 남은 의미를 직접 확인한다. |
| `violation` | 2 | 확인한 위반을 실제 후보와 대조하고 수정에 반영한다. |
| `needs-context` | 3 | 확인할 수 없었던 조건과 부족한 입력을 설명한다. |
| `error` | 1 | 잘못된 입력·리소스·실행 오류를 보고한다. |

## 대상 식별

텍스트는 UTF-8 원문, 파일은 실제 바이트의 SHA-256으로 식별한다.
대상·내용·기준이 바뀌었다면 현재 작업에 필요한 자료를 다시 확인한다.
