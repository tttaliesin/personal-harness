---
name: openspec-workflow
description: OpenSpec 도입을 요청받았거나, OpenSpec을 쓰는 저장소에서 기존 변경안을 구현·검증하거나 새 변경을 명세로 남겨야 할 때 사용한다.
---

# OpenSpec 작업

대상 저장소에서 공식 CLI를 실행한다.
PATH에서 `openspec`를 찾을 수 없으면 사용자 지침에 적힌 실행 파일을 사용한다.
프로젝트의 스키마와 저장소 규약을 따른다.
`openspec context --json`의 `root.path`에서 대상 루트를 확인한다.
등록한 스토어를 대상으로 작업할 때는 `openspec context --store <id> --json`을 실행한다.
결과에 `root.store_id`가 있으면 이후 명령이 옵션을 지원할 때마다 같은 ID를 `--store <id>`에 넘긴다.
지원하는 구문과 결과 형식은 설치된 CLI의 `--help`와 JSON 출력으로 확인한다.
검토나 진단만 요청받으면 기존 산출물을 읽는다.

## 기존 변경안 구현

루트와 변경안이 확인되면 적용 지침부터 조회한다.
스토어에서는 `openspec instructions apply --change <name> --store <id> --json`을 실행한다.
스토어 ID가 없는 프로젝트에서는 확인한 루트에서 `openspec instructions apply --change <name> --json`을 실행한다.
출력에 나온 참조 파일, 필수 산출물과 미완료 작업을 기준으로 구현한다.
필수 산출물이 빠졌으면 작성 절차를 따라 완성한 뒤 변경안이 준비됐다고 판단한다.
사용자가 구현을 요청하면 저장소의 기존 승인 절차에 따라 같은 작업에서 계획부터 검증까지 진행한다.
저장소의 기존 빌드와 테스트 명령을 사용한다.
구현과 관련 검증을 마친 뒤 해당 작업을 완료로 표시한다.
합의한 동작과 구현 방식에 맞춰 산출물을 갱신한다.

## 제안서와 명세 작성

변경안의 산출물을 만들거나 수정할 때 [OpenSpec 산출물 작성](references/authoring.md)을 읽는다.
계획만 요청받으면 요청한 산출물과 검증 결과를 전달한다.

## 완료한 변경안 보관

사용자 요청이나 저장소의 작업 종료 절차가 허용할 때 변경안을 보관한다.
구현, 기록된 작업 항목과 관련 검증을 모두 마쳤는지 확인한다.
엄격 검증을 통과하면 검증한 변경안을 같은 루트에서 보관한다.
스토어에서는 검증에 사용한 ID를 넣어 `openspec archive <name> --store <id> --json --yes`를 실행한다.
스토어 ID가 없는 프로젝트에서는 확인한 루트에서 `openspec archive <name> --json --yes`를 실행한다.

## 검증

작성한 변경안, 구현을 마친 변경안, 보관할 변경안을 검증한다.
스토어에서는 `openspec validate <name> --store <id> --strict --json`을 실행한다.
스토어 ID가 없는 프로젝트에서는 확인한 루트에서 `openspec validate <name> --strict --json`을 실행한다.
산출물 형식 검증 결과와 저장소 동작 검사 결과를 각각 보고한다.

## 작업 위치와 변경안 확인

프로젝트의 작업 위치는 `openspec context --json`으로 확인한다.
선택한 스토어의 작업 위치는 `openspec context --store <id> --json`으로 확인한다.
활성 변경안을 보려면 확인한 프로젝트 루트에서 `openspec list --json`을 실행한다.
스토어를 대상으로 하면 `openspec list --store <id> --json`을 실행한다.
`openspec new change`가 루트를 자동으로 만들 수 있으므로 루트를 먼저 확인한 뒤 산출물을 작성한다.

명령이 0이 아닌 코드로 종료되고 `root: null`을 반환하면 프로젝트에 OpenSpec 루트가 없을 수 있다.
대상 설정이 잘못됐거나 스토어를 찾을 수 없으면 진단 결과를 알리고 해당 위치의 OpenSpec 파일 쓰기를 중단한다.
프로젝트에 루트가 없고 사용자가 OpenSpec 도입을 요청한 경우에만 초기화한다.
`openspec init --tools none --profile core --no-animation`을 실행할 때 기존 설정에서 정리할 항목을 확인하고 현재 연동을 보존한다.
루트를 확인할 수 없으면 루트와 무관하게 진행할 수 있는 작업을 계속한다.

CLI를 사용할 수 없으면 막힌 이유를 알리고 CLI와 무관한 작업을 계속한다.
도구 설정과 저장소 규약 변경은 사용자가 허용한 범위에서 진행한다.
