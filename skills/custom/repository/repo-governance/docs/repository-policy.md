# 기준과 제품 설정

스킬 루트의 [SPEC](../SPEC.md)에 업무별 규약과 기준 원본을 연결한다.
[policy.json](../assets/policy.json)에는 기계로 확인할 조건을 둔다.
제품에서 다른 값이 필요한 때만 이 문서의 설정을 사용한다.

## 정책 확인

[검사 명령](checker.md)은 현재 스킬의 정책을 읽는다.
기존 제품 입력의 형식과 선택 조건은 아래 표를 따른다.

## 제품별 최소 입력

제품별 값 없이도 스킬을 사용할 수 있다.
기본 출력 경계는 빈 배열이다.
설정이 필요한 경우 [제품 입력 예시](../assets/product.example.json)를 읽는다.

| 필드 | 사용할 때 |
| --- | --- |
| `schemaVersion` | 현재 값은 `1`이다. |
| `sources` | 제품이 실제로 유지하는 계약이나 작업 기준의 경로를 추가할 때 쓴다. |
| `baseRef` | 브랜치 작업의 기본 기준을 저장소에서 별도로 정할 때 쓴다. |
| `outputBoundaries` | 저장소 내부에 둘 로컬 출력 경로를 선언한다. 각 항목에는 `path`, `purpose`, `lifetime`을 쓴다. |
| `branchNamespace` | 호스트나 기존 자동화가 소비하는 정확한 접두어를 선언한다. |
| `repositoryNameRule` | `repo-identity`에서 대상 저장소나 조직의 명명 규칙을 검사할 때 쓴다. `source`에 규칙의 출처를, `pattern`에 이름 전체를 검사할 정규식 문자열을 적는다. |
| `repositoryNameException` | `repo-identity`에서 플랫폼이 요구하는 정확한 저장소 이름을 검사할 때 쓴다. |
| `commitConvention` | 외부 기여 대상이 사용하는 `upstream-area`와 실제 area 목록을 선언한다. |

기존 `readmeProfile`의 `default`와 `compact` 값은 호환 입력으로 읽는다.
README의 내용과 배치는 독자가 하려는 일에 맞춘다.
README의 기본 작성 지침과 예시는 단독 스킬 `create-readme`에서 읽는다.
README 기계 검사 안내도 `create-readme`에서 제공한다.

## 직접 검사에 제품 입력 제공

대상별 검사 명령에서 `context.productPath` 또는 `--product <path>`로 JSON 파일을 지정한다.
각 명령의 입력과 옵션은 [읽기 전용 검사](checker.md)에 있다.

## 선택과 예외

대상 저장소의 규칙과 플랫폼 계약에서 실제로 소비하는 값이 있는지 확인한다.
선택 항목에는 그 차이를 설명하는 데이터만 둔다.
한 사용자의 기록이나 출력은 실제 Git 제외 경로나 저장소 밖에 둔다.

### 외부 계약의 좁은 예외

- `commitConvention`에는 `style: "upstream-area"`와 실제 `areas`를 사용한다.
- `branchNamespace`에는 실제 `prefix`를 쓴다. `kind`는 `host` 또는 `automation`이며 생략하면 `host`다.

저장소의 정확한 이름에 대한 예외는 `repo-identity`의 검사 안내를 따른다.

각 예외의 `source`, `scope`, `expires`에 근거와 적용 범위를 적는다.
에이전트는 예외를 사용할 때 원문이 현재 대상에 적용되는지 확인한다.
