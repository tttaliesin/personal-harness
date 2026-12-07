# README 검사

## README 후보 검사

검사기는 Markdown 제목, 빈 절과 표, 닫히지 않은 코드 블록, 알려진 작성용 자리표시자, 상대 링크와 앵커를 확인한다.
검사할 저장소에서 Node.js로 검사기를 실행하고 JSON 요청 한 건을 표준 입력으로 전달한다.
예시의 스크립트 경로는 설치한 스킬 폴더의 절대 경로로 바꾼다. [check-readme.mjs](../scripts/check-readme.mjs)
Git 인덱스를 검사할 때는 Git도 필요하다.

```sh
node "/path/to/create-readme/scripts/check-readme.mjs" < request.json
```

```powershell
Get-Content -Raw -Encoding utf8 -LiteralPath request.json | node 'C:/path/to/create-readme/scripts/check-readme.mjs'
```

```json
{
  "schemaVersion": 3,
  "operation": "check",
  "sources": [{ "kind": "file", "path": "README.md" }],
  "context": { "repository": "." }
}
```

| 검사할 내용 | `sources` 항목 |
| --- | --- |
| 초안 | `{ "kind": "text", "text": "# 프로젝트\n\n소개" }` |
| 저장한 문서 | `{ "kind": "file", "path": "README.md" }` |
| 스테이징한 변경 | `{ "kind": "index" }` |

`sources`에는 항목 한 개를 넣는다.
검사 종류를 명시하려면 `"check": "readme"`를 추가한다.
상대 링크, 저장한 파일 또는 Git 인덱스를 검사하려면 `context.repository`와 `--repository <path>` 중 하나로 저장소를 지정한다.
초안의 구조와 문서 안 앵커만 확인할 때는 `"context": {}`를 쓸 수 있다.
초안의 기본 위치는 지정한 저장소 디렉터리의 `README.md`다.
다른 위치에 놓을 초안은 `text` 항목의 `path`에 해당 디렉터리 기준 상대 경로를 넣는다.
초안과 저장한 문서의 상대 링크는 README 위치를 기준으로 작업 트리에서 찾는다.
인덱스 검사는 변경된 README와 링크 대상을 같은 Git 인덱스에서 읽는다.

## 검사 결과 읽기

검사기는 v3 JSON 한 줄을 출력한다.
`observed`에서 검사에 사용한 근거를 확인하고 `findings`에서 지적 사항과 대상을 확인한다.

| 종료 코드 | `decision` | 의미 |
| --- | --- | --- |
| `0` | `pass` | 검사 범위에서 Markdown 구조와 링크 위반이 발견되지 않았다. |
| `1` | `error` | 입력 형식이나 파일 접근 등에서 실행 오류가 발생했다. |
| `2` | `violation` | 확인한 후보에서 위반을 찾았다. |
| `3` | `needs-context` | 검사에 필요한 근거가 부족하다. 예를 들어 초안의 상대 링크를 확인할 저장소 위치가 필요하다. |

## 자료에서 직접 확인할 항목

`semanticChecks`의 질문은 사용자 요청과 대상 README의 언어·규약, 실제 사용 경로를 근거로 검토한다.

- 명령과 필수 인자, 준비 조건, 실행 위치, 사용할 파일이나 접속 주소를 구현과 사용 문서에서 확인한다.
  공개 릴리스라면 해당 버전의 배포 파일을 확인한다.
- 출력, 지원·테스트 주장과 시각자료를 기록이나 대상 버전의 실제 기능과 대조한다. 요청 범위에서 실행을 확인했다면 조건과 관찰 결과를 적고, 예상 결과는 예상이라고 표시한다.
- 예제 경로나 템플릿 문법을 사용하면 용도를 설명한다. 완성본의 작성용 자리표시자는 확인한 값으로 바꾼다.
- 대상 렌더러에서 미리 볼 수 있으면 첫 사용 안내의 읽는 순서를 확인한다.
  필요한 자료가 읽히는지, 링크가 열리는지, 명령을 복사할 수 있는지도 확인한다.

보고에는 수행한 검사, 대조한 자료, 확인한 렌더링 범위와 남은 확인 항목을 적는다.
