export const knownPlaceholder = s => /\{\{[^{}\n]+\}\}|<(?:업무 대상|핵심 기능이나 결과|저장소 역할|한국어 변경 요약|확인한 [^<>\n]+|실행한 [^<>\n]+)>|\b(?:TODO|TBD)\b(?=\s*(?:[.!]|$))/iu.test(s);
