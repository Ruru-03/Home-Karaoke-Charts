# Home Karaoke 주간 인기차트

**H 노래방 - Home Karaoke**에서 사용하는 [TJ미디어 TOP100](https://www.tjmedia.com/chart/top100)의 한국·POP·J-POP 순위를 30일 단위로 정리합니다. 공개 파일은 `chart.tsv` 하나입니다. 영상 주소, 재생 목록, 개인 정보는 포함하지 않습니다.

## 운영

1. GitHub Pages 설정에서 배포 원본을 **GitHub Actions**로 선택합니다. 기본 브랜치는 `main`입니다. 배포 작업은 최신 차트를 기록하기 위해 `main`의 `chart.tsv` 한 파일에 쓰기 권한이 필요합니다.
2. 첫 코드 푸시와 **Actions → Weekly TJ charts → Run workflow**는 한국 시각 어제까지 30일을 집계합니다.
3. 매주 월요일 06:07에 직전 일요일까지 30일을 집계합니다. 09:37에 한 번 더 확인하며, 첫 배포가 정상 기록되었다면 TJ를 다시 조회하지 않습니다. GitHub의 예약 실행은 지연될 수 있습니다.
4. 배포 후 `https://<계정>.github.io/Home-Karaoke-Charts/chart.tsv`를 확인합니다. 일반 프로젝트 Pages 주소를 기준으로 합니다.

세 장르 중 하나라도 100곡이 되지 않거나 형식이 잘못되면 배포를 멈추고 이전 파일을 유지합니다. 두 번 모두 실패했다면 작업 로그를 확인한 뒤 수동으로 실행합니다. 배포 후 기록 단계만 실패했다면 공개 파일은 갱신됐을 수 있습니다. 이 경우 브랜치 쓰기 권한을 확인합니다.

## 로컬 검증

Node.js 24에서 추가 패키지 없이 실행합니다. 아래 두 명령은 인터넷에 접속하지 않습니다. 오프라인 변환은 새로운 경로에만 저장됩니다.

```sh
node --test chart.test.mjs
node publish.mjs --offline input.json preview.tsv
```

입력은 `start`, `end`(YYYY-MM-DD), `charts`가 있는 JSON입니다. `charts`에는 `kpop`, `pop`, `jpop` 배열을 넣고, 각 행에는 숫자 순위 `rank`와 문자열 `number`, `title`, `artist`를 넣습니다.

출력은 UTF-8, 탭 구분, LF 줄바꿈입니다. 첫 줄은 `CK1`과 시작일·종료일(YYYYMMDD), 다음 300줄은 장르(K/P/J)·순위·TJ 번호·제목·가수 순입니다. 순위 갱신과 반주 영상 추가는 별도로 진행합니다.
