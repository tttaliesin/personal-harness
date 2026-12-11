# SH-01의 실행 기준과 권장판 구분

## Why

공개 Windows Agent Devkit `0.3.5`는 진단 셸이 PowerShell 7.6 권장 범위를 벗어나면 `SH-01.compatibility`를 `violated`로 기록한다.
PowerShell `7.5.0`도 진단의 버전 기준을 충족하지만 JSON을 읽는 도구는 이를 호환성 위반으로 해석할 수 있다.

## What Changes

- `SH-01.compatibility`에 PowerShell `7.0.0` 이상인지 기록한다.
- PowerShell `7.6 LTS` 권장판과의 비교는 `SH-01.recommendation.status`에 기록한다.
- 권장판과 차이가 있으면 `warn`을 반환한다. 버전을 비교할 수 없으면 `unknown`을 반환한다.

## Capabilities

### New Capabilities

### Modified Capabilities

- `windows-project-tool-requirements`의 진단 셸 버전 보고에 실행 기준과 권장 범위를 각각 적용한다.

## Impact

Windows Agent Devkit 개발 소스의 `SH-01.compatibility` 판정 기준을 바꾼다.
이 변경안의 적용 범위는 개발 소스와 회귀 테스트다.
