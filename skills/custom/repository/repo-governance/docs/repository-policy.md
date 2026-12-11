# 기준과 제품 설정

작업별 규약을 적용하고, 직접 검사에 제품별 값이 필요하면 제품 파일을 지정한다. [저장소 작업 명세](../SPEC.md)
공통 검사 정책은 스킬의 [policy.json](../assets/policy.json)에 있다.

## 제품별 최소 입력

제품 파일은 선택 사항이다.
지정하는 경우 JSON 객체의 `schemaVersion`은 정수 `1`로 유지한다.
검사기는 현재 검사에서 사용하는 필드의 타입과 조건을 확인한다.

| 검사 | 선택 필드 | 값과 조건 |
| --- | --- | --- |
| 브랜치 | `baseRef` | 비어 있지 않은 Git ref 또는 revision 문자열이다. 요청에 `context.baseRef`가 있으면 그 값을 우선한다. 작업에 맞는 시작점을 지정하고 선택한 worktree에서 커밋으로 해석되는지 확인한다. |
| 브랜치 | `branchNameRule` | `source`와 `pattern`이 있는 객체다. `source`는 실제 규칙을 찾을 수 있는 비어 있지 않은 문자열이다. `pattern`은 유니코드 모드에서 유효한 JavaScript 정규식 문자열이다. 패턴은 접두어를 포함한 최종 브랜치 이름 전체와 일치해야 한다. |
| 브랜치 | `branchNamespace` | `prefix`·`source`·`scope`·`expires`가 있는 객체다. `prefix`는 끝의 `/`를 포함한 정확한 접두어이며 공백이나 제어 문자를 넣을 수 없다. 선택 필드 `kind`는 `host` 또는 `automation`이며 생략하면 `host`로 본다. |
| 커밋 메시지 | `commitConvention` | `style: "upstream-area"`와 `areas`·`source`·`scope`·`expires`가 있는 객체다. `areas`는 비어 있지 않은 배열이다. 각 영역은 영문자나 숫자로 시작하고 영문자·숫자·`.`·`_`·`/`·`-`만 사용하는 고유 문자열이다. 검사기는 선언한 영역과 제목의 영역을 그대로 대조한다. |
| PR | 해당 없음 | 요청의 `pr` 또는 `pr-create` 후보에서 식별값과 문안을 확인한다. |

제품 파일에는 `sources`, `outputBoundaries`, `readmeProfile`, `repositoryNameRule`, `repositoryNameException`처럼 다른 작업이 쓰는 필드를 함께 둘 수 있다.
각 검사는 현재 작업에서 쓰는 필드를 검증하며 나머지 필드를 공유 입력으로 받는다.
대상 명명 규칙은 [제품 파일 예시](../assets/product.example.json)와 [브랜치 검사 요청](checker.md#브랜치-이름-검사-예시)에서 확인할 수 있다.

## 직접 검사에 제품 입력 제공

대상별 검사 명령에서 `context.productPath` 또는 `--product <path>`로 JSON 파일을 지정한다.
상대 제품 경로는 지정한 `context.repository` 또는 `--repository`를 기준으로 해석한다.
저장소 경로를 생략하면 명령을 실행한 현재 디렉터리가 기준이다.
검사기가 파일을 읽지 못하면 선택한 worktree와 실제 입력 경로를 확인한다. [읽기 전용 검사](checker.md)

## 외부 계약의 좁은 예외

`branchNamespace`와 `commitConvention`의 `source`·`scope`·`expires`는 비어 있지 않은 한 줄 문자열로 적는다.
에이전트는 원문에서 규칙이나 예외의 대상, 적용 범위와 유효 기간을 확인한다.
`approved: true` 같은 표시는 계약의 근거를 대신할 수 없다.
필요한 원문을 읽지 못했으면 일반 기준으로 가능한 초안이나 추가로 확인할 항목을 제시한다.

## 기존 번들 입력

기존 번들을 선택하려면 공용 명령에 매니페스트 경로를 명시한다. [기존 번들 선택](checker.md#기존-번들-선택)
이렇게 선택한 번들로 검사할 때 제품 파일에 `bundle`이 있으면 `version`과 `sha256`의 형식을 확인한다.
`version`은 비어 있지 않은 문자열이고 `sha256`은 소문자 16진수 64자리 문자열이다.
