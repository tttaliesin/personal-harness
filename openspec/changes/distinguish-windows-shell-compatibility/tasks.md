# SH-01 작업 항목

## 1. 개발 소스와 명세

- [x] 1.1 실행 기준과 권장판을 각각 판정한다. `doctor.test.mjs`에서 최소 버전 미만·경계·권장판 차이·일치·미확인을 검증한다.
- [x] 1.2 현행 명세에 공개 `0.3.5`의 필드 의미를 기록한다. 미배포 변경안과 현행 명세를 OpenSpec 엄격 모드로 검증한다.

### 검증 결과

- 격리한 Windows 작업 디렉터리에서 `npm ci --ignore-scripts`로 잠금 파일의 의존성을 설치하고 패키지 `npm test`를 실행했다.
  265개가 통과했고 실패는 0개였다.
  링크 생성 권한이 필요한 테스트 5개를 생략했다.
- 개발 소스 CLI가 진단 셸로 PowerShell `7.6.9`를 사용했다.
  `SH-01`에 `compatibility: satisfied`, `recommendation.status: aligned`, `status: pass`를 기록했고 종료 코드는 `0`이었다.
- 두 CLI에 PowerShell `7.5.0` 인벤토리를 주입했다.
  개발 소스의 `SH-01.compatibility`는 `satisfied`였고 공개 `0.3.5`의 값은 `violated`였다.
  두 CLI 모두 `recommendation.status: different`, `status: warn`을 기록하고 코드 `0`으로 종료했다.
- 변경안과 현행 명세가 OpenSpec 엄격 모드 검증을 통과했다.
  저장소 루트의 `npm test`는 7개 테스트가 통과했다.
