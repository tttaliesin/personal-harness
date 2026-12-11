# 읽기 전용 검사

Node.js 22.18 이상과 Git을 사용한다.
스킬의 루트에서 검사 명령에 요청 JSON 한 건을 표준 입력으로 전달한다.

| 검사 | 명령 파일 |
| --- | --- |
| 커밋 메시지 | [check-commit-message.mjs](../guides/repo-commit/scripts/check-commit-message.mjs) |
| 브랜치 | [check-branch.mjs](../guides/repo-branch/scripts/check-branch.mjs) |
| PR | [check-pull-request.mjs](../guides/repo-pull-request/scripts/check-pull-request.mjs) |

대상별 명령에서는 `check`를 생략할 수 있다.
공용 `scripts/check.mjs`로 실행할 때는 `check`를 명시한다.
파일이나 Git 후보를 읽으려면 `context.repository` 또는 `--repository <path>`로 실제 worktree를 지정한다.
제품별 값이 필요하면 `context.productPath` 또는 `--product <path>`로 파일을 지정한다. [제품 입력](repository-policy.md)
같은 값을 JSON 필드와 명령 옵션으로 중복 지정하면 입력 오류를 반환한다.
현재 스킬의 공통 정책을 사용하면 응답의 `source-policy` 관찰값에 정책의 경로와 해시가 들어간다.

PowerShell 7에서 공통 형식의 커밋 메시지를 검사할 수 있다.

```powershell
'{"schemaVersion":3,"operation":"check","sources":[{"kind":"text","text":"fix: 결제 검증을 보완한다"}],"context":{}}' |
    node guides/repo-commit/scripts/check-commit-message.mjs
```

## 요청 필드

| 필드 | 값 |
| --- | --- |
| `schemaVersion` | 정수 `3` |
| `operation` | `"check"` |
| `check` | `"commit-message"`, `"branch"`, `"pull-request"` 중 하나다. 대상별 명령에 지정할 때는 해당 명령의 검사 종류를 쓴다. |
| `sources` | 검사에 맞는 Source 한 개를 담은 배열 |
| `context` | `{repository?:string,bundlePath?:string,productPath?:string,baseRef?:string}` 형태의 객체다. 별도 값이 없으면 `{}`를 전달한다. |

| Source | 필드 |
| --- | --- |
| text | `{kind:"text",text:string}` |
| file | `{kind:"file",path:string}` |
| pr | `{kind:"pr",number:integer,headOid:string,baseOid:string,title:string,body:string}` |
| pr-create | `{kind:"pr-create",repository:string,headRepository?:string,headRef:string,baseRef:string,headOid:string,baseOid:string,title:string,body:string,draft:boolean}` |

| 검사 | 허용 Source | 기계 확인 | 작업 에이전트가 확인할 근거 |
| --- | --- | --- | --- |
| `commit-message` | text 또는 file | 공통 형식과 적용되는 `upstream-area` 형식의 제목, 구분자, 조건부 본문과 참조 표기 | 실제 diff, 대상 형식, 적용 언어, 영향과 임시 메시지 정리 계획 |
| `branch` | text | 최종 이름의 대상 규칙 또는 기본 형식, 선언한 접두어, Git ref 유효성, 로컬 시작점과 동명 브랜치 | 작업 목적, 시작점과 실제 원격, 기존 브랜치와 worktree의 사용 상태, 계약 근거 |
| `pull-request` | pr 또는 pr-create | 제목·본문의 자리표시자, 한 줄 제목, 코드 블록과 후보 식별값 형식 | 실제 원격 ref와 OID, 현재 비교 범위, 언어 지시, 검증·리뷰·머지 조건 |

파일 Source를 읽거나 브랜치 시작점과 동명 ref를 확인할 때는 `context.repository` 또는 `--repository`를 제공한다.
브랜치 시작점은 `context.baseRef` 또는 제품의 `baseRef`로 전달한다.
검사기는 지정한 worktree에서 이 값이 커밋을 가리키는지 확인한다.
`fixup!`·`squash!`·`amend!` 형식을 사용하면 에이전트가 대상 커밋, 허용된 작업 범위, 정리 계획과 최종 메시지를 확인한다.

### PR 후보 입력

기존 `pr`의 `number`는 양의 정수다.
생성 후보인 `pr-create`는 `draft`에 불리언을 쓴다.
`repository`는 base가 있는 GitHub 저장소의 `owner/repo`다.
head가 포크에 있으면 `headRepository`에 그 GitHub 저장소의 `owner/repo`를 적는다.
`headRepository`를 생략하면 head도 `repository`에 속한다.
생성 후보의 `headRef`와 `baseRef`에는 전체 `refs/heads/...` 이름을 사용한다.
두 Source 모두 전체 head·base OID를 사용한다.

호출자는 각 ref와 OID를 해당 원격 저장소의 실제 값과 대조한 뒤 검사에 전달한다.
검사기는 전달받은 식별값의 형식과 제목·본문을 읽는다.
에이전트는 호스트에서 현재 후보의 원격 상태와 필요한 리뷰·검증을 확인한다.
PR 본문은 함께 배포하는 `markdown-it` 15.0.3으로 구문을 읽는다. [MIT 라이선스](../checks/shared/vendor/markdown-it.LICENSE)

## 브랜치 이름 검사 예시

제품 파일에 선언한 명명 규칙으로 브랜치 후보를 검사한다.
예시 제품의 `CONTRIBUTING.md#branch-names`는 대상 규칙의 출처를 적는 자리다. 실제 작업에서는 확인한 출처를 사용한다. [제품 입력 예시](../assets/product.example.json)
아래 요청은 Git checkout에 들어 있는 스킬의 루트에서 실행하며 현재 checkout의 `HEAD`를 로컬 작업의 시작점으로 사용한다.

```powershell
$repositoryPath = git rev-parse --show-toplevel
$productPath = (Resolve-Path -LiteralPath 'assets/product.example.json').Path
'{"schemaVersion":3,"operation":"check","sources":[{"kind":"text","text":"fix/APP-123-prevent-expired-token-reuse"}],"context":{"baseRef":"HEAD"}}' |
    node guides/repo-branch/scripts/check-branch.mjs --repository $repositoryPath --product $productPath
```

## 포크 PR 생성 후보 검사 예시

이 요청에서 base는 `acme/app`에, head는 `contributor/app`에 속한다.
사용자와 대상 저장소 문서에 PR 언어 지정이 없는 예시다.
아래 OID는 형식을 보여 주는 값이다. 실제 검사에는 각 원격에서 확인한 ref와 OID를 넣는다.

```json
{
  "schemaVersion": 3,
  "operation": "check",
  "sources": [
    {
      "kind": "pr-create",
      "repository": "acme/app",
      "headRepository": "contributor/app",
      "headRef": "refs/heads/fix/APP-123-prevent-expired-token-reuse",
      "baseRef": "refs/heads/main",
      "headOid": "0123456789abcdef0123456789abcdef01234567",
      "baseOid": "89abcdef0123456789abcdef0123456789abcdef",
      "title": "Prevent expired token reuse",
      "body": "만료된 인증 토큰의 재사용을 차단한다. 연동 테스트는 아직 실행하지 않았다.",
      "draft": true
    }
  ],
  "context": {}
}
```

요청을 `fork-pr.json`에 저장했다면 스킬 루트에서 PowerShell 7로 읽어 전달한다.

```powershell
Get-Content -Raw -Encoding utf8 -LiteralPath 'fork-pr.json' |
    node guides/repo-pull-request/scripts/check-pull-request.mjs
```

## 기존 번들 선택

기존 번들의 정책을 명시적으로 선택할 때는 공용 `scripts/check.mjs`에 `context.bundlePath` 또는 `--bundle <path>`로 매니페스트 경로를 전달한다.
이 경로가 상대 경로이면 지정한 저장소 경로를 기준으로 읽는다. 저장소 경로가 없으면 현재 디렉터리를 기준으로 읽는다.
검사기는 선택한 매니페스트의 버전과 리소스 해시를 대조한다.
설치 리소스에 오류가 있으면 응답에 표시된 경로와 버전을 확인하고 검증한 리소스로 복구한 뒤 현재 후보를 다시 검사한다.

## 응답

표준 출력에는 JSON 한 줄을 반환한다.
`scope`는 `mechanical`이다.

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

위 예시는 응답 형식을 보여 준다.
실제 응답의 `observed`에는 검사에 사용한 정책과 읽은 후보의 식별값이 들어간다.

| 필드 | 항목 형식 |
| --- | --- |
| `observed` | `{kind:string,target:string,digestOrOid:string}` |
| `findings` | `{ruleId:string,code:string,message:string,target:string}` |
| `semanticChecks` | `{ruleId:string,question:string,requiredEvidence:string[]}` |

| `decision` | 종료 코드 | 처리 |
| --- | --- | --- |
| `pass` | 0 | 검사한 기계 조건을 충족했다. `semanticChecks`의 항목은 에이전트가 실제 근거를 읽고 판단한다. |
| `violation` | 2 | 확인한 위반을 실제 후보와 대조하고 수정에 반영한다. |
| `needs-context` | 3 | 확인하지 못한 조건과 부족한 입력을 설명한다. |
| `error` | 1 | 잘못된 입력, 읽을 수 없는 리소스나 실행 오류를 보고한다. |

복합 작업의 일부만 검사했으면 확인한 대상과 남은 입력을 기록한다.
판정은 확인한 후보의 관찰 범위에 적용한다.
실제 변경은 요청 범위와 저장소 절차에 따라 수행한다.

## 대상 식별

텍스트는 UTF-8 원문, 파일은 실제 바이트의 SHA-256으로 식별한다.
대상 브랜치 명명 규칙을 사용하면 `branch-name-rule` 관찰값에 선언한 출처와 규칙의 해시가 들어간다.
`pr-create`의 `pr-head`와 `pr-base` 관찰값에는 각각 호출자가 전달한 저장소와 ref를 `owner/repo@refs/heads/...` 형태로 적고 해당 OID를 기록한다.
포크 예시의 head 대상은 `contributor/app@refs/heads/fix/APP-123-prevent-expired-token-reuse`이고 base 대상은 `acme/app@refs/heads/main`이다.
대상·내용·worktree·기준이 바뀌었다면 현재 후보에서 관련 근거를 다시 확인한다.
