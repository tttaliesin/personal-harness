---
name: worker-orchestrator
description: 사용자가 Codex Desktop 프로젝트의 워커 대화 운영을 맡겼거나 현재 대화가 워커 실행을 배정받았을 때 사용한다. 컨트롤러는 워커를 배정하고 결과를 확인하며, 워커는 배정된 작업을 수행하고 결과를 보고한다.
---

# Codex Desktop 워커 운영

사용자가 프로젝트의 워커 운영을 위임했거나 현재 대화에 워커 실행이 배정된 경우에 사용한다.
현재 대화에 확인된 역할에 맞는 지침을 읽는다.

- 워커를 배정하거나 이 대화가 배정한 실행의 `worker-orchestrator-event/1` 콜백을 처리할 때는 [컨트롤러 지침](roles/worker-controller/guide.md)을 따른다.
- 확인된 실행을 배정받은 워커는 [워커 지침](roles/worker-executor/guide.md)을 따른다.

Node.js 24 이상에서 실제 `SKILL.md`가 있는 폴더의 `scripts/run-skill.mjs`를 실행한다.
`capabilities`는 로컬 CLI의 지원 항목을 보여 준다.
실제 Desktop 동작은 해당 대화에서 확인한 도구와 사용자가 위임한 범위를 따른다.
