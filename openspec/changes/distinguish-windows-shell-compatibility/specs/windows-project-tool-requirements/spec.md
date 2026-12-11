# SH-01 진단 셸 버전 보고

## MODIFIED Requirements

### Requirement: Evaluate support and recommendation independently of compatibility

진단은 프로젝트 호환성, 오프라인 공식 지원 정책, 권장 도구 구성의 일치 여부를 서로 독립된 근거로 보고해야 한다(MUST).

#### Scenario: 지원 정책의 유효기간과 판정 범위

- **WHEN** 공식 지원을 비교한다.
- **THEN** `2026-11-17`부터 `2026-12-17`까지 유효한 오프라인 스냅샷을 사용하고 확인일과 근거를 남긴다.
- **AND** 기간 밖의 날짜, 수록하지 않은 시험판·미래 계열, 판정 근거 없는 도구 및 에디션은 `unknown`으로 기록한다.
- **AND** 지원 종료 계열의 `pass`는 `warn`으로 바꾸되 프로젝트 호환성 값을 보존한다.
- **AND** 최신 패치·취약점·플랫폼 조합의 지원은 이 계열 판정으로 확정하지 않는다.

#### Scenario: 현재 도구와 권장 역할 비교

- **WHEN** 프로젝트가 다른 버전 관리자로 정상 동작하거나 권장 도구의 활성화 여부가 미확인이다.
- **THEN** 보고서는 진단용 PowerShell과 `7.6 LTS`의 비교, WinGet 경로, Windows Terminal 후보, mise 적용 여부의 근거를 제공한다.
- **AND** C#의 공식 .NET SDK 설치를 mise 권장 구성의 예외로 다룬다.
- **AND** 스킬은 Nushell을 선택 도구로 설명하고, 기존 런타임·패키지 관리자·잠금 파일·빌드·테스트 명령과 CI의 보존 조건을 함께 안내한다.
- **AND** 권장 구성의 차이만으로 언어 런타임 요구의 실패를 만들지 않는다.

#### Scenario: 진단 셸 버전의 보고 필드

- **WHEN** 진단 보고서가 비교할 수 있는 PowerShell 버전을 받는다.
- **THEN** `SH-01.compatibility`는 `7.0.0` 이상이면 `satisfied`, 그 미만이면 `violated`다.
- **AND** 버전이 `7.6 LTS` 권장 범위에 들면 `SH-01`은 `status: pass`와 `recommendation.status: aligned`를 기록한다.
- **AND** 권장 범위를 벗어나면 `SH-01`은 `status: warn`과 `recommendation.status: different`를 기록한다.
- **AND** PowerShell `7.5.0`에서는 `compatibility: satisfied`와 권장판 차이 경고를 함께 기록한다.

#### Scenario: 진단 셸 버전 비교 불가

- **WHEN** PowerShell 버전이 없거나 해석할 수 없다.
- **THEN** `SH-01`은 `status`, `compatibility`, `recommendation.status`를 모두 `unknown`으로 기록한다.
