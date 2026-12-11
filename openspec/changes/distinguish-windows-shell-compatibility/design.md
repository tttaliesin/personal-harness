# SH-01 구현 설계

## Context

`SH-01`과 `RCM-01`은 진단 셸 버전을 같은 권장 범위와 비교한다.
`SH-01` 보고서는 이 비교 결과를 호환성에도 사용한다.

## Decisions

호환성은 기존 버전 비교 함수에 PowerShell 최소 버전 `7.0.0`을 전달해 판정한다.
`SH-01`과 `RCM-01`은 기존 PowerShell `7.6 LTS` 비교값을 계속 공유한다.
`SH-01.status`는 권장판과 비교해 판단하므로 CLI 종료 코드에 새 실패 조건이 생기지 않는다.

## Risks / Trade-offs

JSON 이용자는 `SH-01.compatibility`를 실행 버전 기준으로 읽어야 한다.
권장판 비교가 필요한 이용자는 `SH-01.recommendation.status`를 읽는다.
