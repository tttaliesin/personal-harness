# 저장소 이름과 설명 검사

Node.js 22.18 이상에서 스킬 폴더의 검사 명령에 JSON 한 건을 전달한다.

| 검사 | 명령 |
| --- | --- |
| 대상 명명 규칙의 형식 또는 기본안의 케밥 케이스와 첫 분류 | [check-name.mjs](../scripts/check-name.mjs) |
| 설명의 빈 값, 줄바꿈과 자리표시자 | [check-description.mjs](../scripts/check-description.mjs) |
| 요청의 `check`로 검사 선택 | [check.mjs](../scripts/check.mjs) |

## 검사 요청

```json
{
  "schemaVersion": 3,
  "operation": "check",
  "check": "name",
  "sources": [{ "kind": "text", "text": "product-inventory-api" }],
  "context": {}
}
```

대상별 명령에서 `check`는 생략할 수 있다.
공용 명령에는 `name` 또는 `description`을 지정한다.
PowerShell에서 [정상 이름 예제](../assets/examples/name-valid.json)를 실행한다.

```powershell
Get-Content -Raw -Encoding utf8 assets/examples/name-valid.json | node scripts/check-name.mjs
```

스킬 폴더 밖에서 실행할 때는 검사 스크립트의 절대 경로를 사용한다.
별도 배포 번들을 지정해야 하는 경우 그 배포본에 포함된 검사기를 사용한다.

## 대상 명명 규칙

대상 저장소나 조직의 명명 규칙을 확인하고 기계로 검사할 형식을 `context.repositoryNameRule`에 전달한다.
`source`에는 규칙의 출처를 적고, `pattern`에는 이름 전체와 대조할 JavaScript 정규식 문자열을 적는다.
기존 제품 설정을 사용하는 경우 `schemaVersion: 1`인 제품 입력의 `repositoryNameRule`에도 같은 두 항목을 둘 수 있다.
요청의 규칙을 제품 설정의 규칙보다 우선한다. 둘 다 없으면 기본 케밥 케이스와 다섯 분류를 검사한다.

```json
{
  "schemaVersion": 3,
  "operation": "check",
  "check": "name",
  "sources": [{ "kind": "text", "text": "svc_order_history" }],
  "context": {
    "repositoryNameRule": {
      "source": "조직의 서비스 저장소 명명 규약",
      "pattern": "svc_[a-z0-9]+(?:_[a-z0-9]+)*"
    }
  }
}
```

대상 규칙에 어긋난 이름은 `name-convention`으로 보고한다.
정규식으로 표현하기 어려운 조건은 에이전트가 규칙 원문과 후보를 직접 대조한다.

## 정확한 이름 예외

플랫폼 계약이 정확한 이름을 요구하면 `context.productPath` 또는 `--product <path>`로 제품 설정을 지정한다.
상대 경로에는 `context.repository` 또는 `--repository <path>`를 기준으로 사용한다.
저장소를 지정하지 않으면 현재 디렉터리를 기준으로 한다.
제품 설정은 `schemaVersion: 1`을 사용한다.
`repositoryNameException`의 `name`, `source`, `scope`, `expires`에 정확한 이름과 계약의 출처, 적용 범위, 효력을 적는다.
실제 이름을 적용하기 전에는 원문을 읽고 예외가 현재 대상에 적용되는지, 이름 충돌이 있는지 확인한다.

## 결과

명령은 JSON 한 줄을 반환한다.
종료 코드는 `pass`가 0, `error`가 1, `violation`이 2, `needs-context`가 3이다.
`observed`에서 입력과 스킬 정책을 확인하고, `semanticChecks`에서 작업 에이전트가 확인할 근거를 읽는다.
