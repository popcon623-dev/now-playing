# Now Playing — 내 음반 컬렉션 (아이패드용 자동 인식 웹앱)

마이크로 듣는 음악을 **8초** 녹음해 **AudD**로 곡을 인식하고, 소장 음반 **79장**과 먼저 대조해 맞으면 내 커버·판본·레이블·메모를 보여 주는 다크 하이파이 Now Playing 화면입니다. API 키 없이도 **컬렉션 감상 모드**(오른쪽 위 목록 버튼)로 79장을 바로 넘겨 볼 수 있어요.

## 쓰는 법 (3단계)

1. **AudD API 토큰 발급** — [audd.io](https://audd.io) 에 가입하고 대시보드에서 API 토큰을 복사해 둡니다. (인식할 때마다 토큰의 크레딧이 1씩 씁니다)
2. **열기** — GitHub Pages 주소 **https://popcon623-dev.github.io/now-playing/** 를 사파리로 엽니다.
3. **아이패드 사파리에서 홈 화면에 추가** — 공유 버튼(⬆️) → 홈 화면에 추가 → 홈 화면에 바이닐 아이콘으로 자리 잡습니다. 홈 화면 아이콘으로 실행한 뒤 오른쪽 위 ⚙ 설정에 AudD 토큰을 붙여넣고 저장 → **자동 인식 시작**을 누르면 주기적으로 귀를 기울입니다.

> 마이크는 `https://` 주소(또는 localhost)에서만 열립니다. 토큰·간격·LP RPM·원격 방 코드 설정은 그 기기의 `localStorage`에만 저장되고, 인식할 때는 8초 오디오 클립과 토큰만 `api.audd.io`로 전송합니다. 앨범 커버가 없을 때는 아래 **다단계 커버 검색**(무료·키 불필요: iTunes → Deezer → MusicBrainz/Cover Art Archive)으로 가수·앨범명만 보내 커버만 찾아옵니다. 원격 수신을 켜면 `ntfy.sh`에서 같은 방 코드의 곡 정보만 받아옵니다.
>
> ⚙ 설정의 **LP 실제 속도 (RPM)** 에 아이폰 RPM 앱 측정값(30~36)을 넣으면, 녹음 클립을 기기 안에서 `33.33 / rpm` 속도로 리샘플링(모노 16-bit WAV)해 전송합니다. AudD 호출 횟수는 늘지 않습니다. 기본값 `33.33`이면 보정 없이 `.m4a` 그대로 전송합니다.

## Shazam 단축어 연동 (URL 파라미터)

아이패드 기본 `단축어` 앱의 **Shazam 음악 인식** 결과를 아래 주소 형식으로 열면, AudD 토큰 없이(무료·무제한)도 바로 Now Playing 화면이 뜹니다.

```
https://popcon623-dev.github.io/now-playing/?artist=Adele&title=Someone+Like+You
```

- `artist`, `title` — 하나만 있어도 동작합니다. `+`는 공백, 한글은 URL 인코딩 그대로 처리됩니다.
- `album` (선택) — 컬렉션 매칭 정확도를 높입니다.
- `art` (선택) — 앨범 커버 이미지 URL. 없으면 79장 컬렉션 우선 매칭 → 미매칭 시 다단계 커버 검색 폴백.
- 컬렉션 매칭 시 상태바에 `보유 음반 · Shazam`, 일반 인식이면 `Shazam으로 찾음`으로 표시됩니다.

## 다단계 앨범 커버 검색 (무료 · API 키 불필요)

컬렉션 79장과 매칭되지 않아 커버가 비어 있거나, 받아온 커버 이미지가 로드되지 않으면(`onerror`) 아래 순서로 자동으로 다음 소스를 찾아갑니다. 모든 단계는 API 키·가입 없이 무료이며, **곡당 각 소스는 1회만** 시도합니다.

1. **보유 컬렉션 79장** — `matcher.js` 매칭 결과의 공식 커버(최우선).
2. **iTunes Search API 멀티 국가** — `US → KR → JP` 순서(한글이 섞이면 `KR → US → JP`), 국가마다 `artist+album(entity=album)` → `artist+title(entity=song)`, `limit=3`. 응답의 `artworkUrl100`은 `600x600bb`로 업그레이드해 씁니다. 아티스트·곡명이 일치하는 결과를 우선하고, 결과가 나오면 즉시 표시하고 멈춥니다(요청당 4초 타임아웃).
3. **Deezer Public API (JSONP)** — CORS 헤더가 없어 `https://api.deezer.com/search?q=…&limit=5&output=jsonp&callback=…` 를 `<script>` 태그로 불러옵니다(5초 타임아웃, 응답·실패 시 script 노드와 콜백을 정리). 앨범 커버는 `cover_xl`(1000×1000) → `cover_big`(500×500) 순으로 씁니다.
4. **MusicBrainz + Cover Art Archive** — `musicbrainz.org/ws/2/release` 쿼리(없으면 `recording` 쿼리)로 release id 후보를 찾아, 그중 `coverartarchive.org/release/{mbid}/front-500` 이 실제로 있는 후보를 골라 씁니다(6초 타임아웃, 후보가 404면 다음 후보).

곡이 바뀐 뒤 늦게 도착한 응답은 요청 토큰(`reqId`)과 현재 곡 일치 검사로 무시하므로, 이전 곡의 커버가 새 화면을 덮어쓰지 않습니다.

## 원격 수신 (ntfy.sh — iPhone → 아이패드 실시간 전환)

아이폰 `단축어`의 **Shazam 음악 인식** 결과를 [ntfy.sh](https://ntfy.sh)의 같은 토픽(방 코드)으로 POST하면, 그 방 코드에 연결된 아이패드 Now Playing 화면이 새로고침 없이 바로 바뀝니다.

1. **아이패드에서 한 번만 방 코드 설정** — 주소에 `?room=<방 코드>`를 붙여 열면 (`localStorage` 키 `np:room`에 저장) 바로 연결되고, ⚙ 설정 → **원격 수신 방 코드 (iPhone 연동)** 에 입력해 저장해도 됩니다. 비워 두면 원격 대기 OFF.
2. **방 코드 규칙** — 앞뒤 공백을 지운 뒤 영문·숫자·`-`·`_` 4~64자만 받습니다. 공개 토픽 서비스이므로 남이 추측하기 어려운 무작위 코드를 권장합니다.
3. **연결 상태** — 상단 오른쪽에 작게 표시됩니다: `원격 연결 중…` → `원격 대기 중`(초록 점) → 끊기면 `원격 재연결 중…`(자동 재연결).
4. **아이폰 단축어** — `URL` 동작(POST)으로 `https://ntfy.sh/<방 코드>` 에 곡을 보냅니다. 본문은 아래 형식 중 아무거나 하나면 됩니다.

```
{"artist":"Adele","title":"Someone Like You","album":"21","art":"https://…"}
artist=Adele&title=Someone+Like+You
Adele || Someone Like You
Adele - Someone Like You
```

- 받은 곡은 즉시 79장 컬렉션과 먼저 매칭되고, 없으면 일반 인식 + 다단계 커버 검색 폴백으로 표시됩니다. 상태바에는 컬렉션 매칭 시 `보유 음반 · 원격`, 일반 인식이면 `원격으로 수신`으로 표시됩니다.
- 앨범 커버 주소(`art`)는 JSON 형식에서만 쓸 수 있습니다.
- 페이지는 `https://ntfy.sh/<방 코드>/sse`를 `EventSource`로 구독하며, `keepalive`·`open` 이벤트와 빈/잘못된 메시지는 무시합니다. 방 코드를 바꾸거나 비우면 기존 연결은 바로 닫힙니다.

## 실시간 소리 반응 이퀄라이저

가로 화면 오른쪽 컬럼의 **아티스트(위)와 곡명(아래) 사이** 빈 공간에 28개 스펙트럼 바가 자리 잡습니다. 아이패드 마이크로 들어오는 실제 소리(저음~고음 로그 스케일 · 부드러운 스무딩 · 피크 감쇠)에 맞춰 둥근 웜골드 바가 부드럽게 출렁입니다.

- **자동 시작 (기본 ON)** — 페이지를 열면 곧바로 마이크 연결을 자동 시도합니다. iPadOS 사파리에서 마이크가 허용돼 있으면 별도 탭 없이 열자마자 반응합니다.
- **첫 터치 폴백** — 사파리의 오디오/자동 재생 정책으로 로드 시점에 마이크나 `AudioContext`가 막히면 조용히 대기하고, 화면 아무 곳이나 처음 터치/클릭하는 순간 자동으로 마이크를 깨워 반응을 시작합니다.
- **탭으로 ON/OFF** — 이퀄라이저 영역을 탭하면 꺼지고/켜집니다. 끄면 상태바 대신 작은 `● MIC` 표시가 사라지고 `탭하여 반응 켜기` 안내 칩이 다시 보입니다.
- **상태 기억** — 명시적으로 끈 경우에만 `localStorage` 키 `np:eq`에 `off`를 저장해 다음 로드 때 자동 시작을 건너뜁니다. 다시 켜면 기록을 지웁니다.
- **비용 0원 · 100% 로컬** — `AnalyserNode.getByteFrequencyData`로 브라우저 안에서만 계산하며 AudD·iTunes 등 외부 API는 전혀 호출하지 않습니다. AudD 인식 녹음과 같은 마이크 스트림을 공유하고, 인식이 끝나도 이퀄라이저가 켜져 있으면 마이크를 유지합니다.

## 폴더 구성

- `index.html` — 다크 하이파이 UI · 자동 인식 엔진 · 설정 패널 · 전체화면 Now Playing
- `clock.html` — 다크 + 웜골드 탁상시계 (큰 시간 숫자 · 날씨/미세먼지 · 야간 디밍 · 잔상 방지)
- `ambient.html` — 오디오룸 스크린세이버 4종 (아날로그 VU 미터 · 진공관 명기 4종 빛 · 조용한 비 창문 · 장작불 불멍 · 시계 오버레이 · 마이크 반응 · `?scene=fire` 딥링크)
  - 진공관 장면은 명기 4종 선택 필(`MC275 · 91E · ATM-300R · CS-600X`)로 전환합니다. McIntosh MC275(미러 크롬 + KT88 4관 + 12AX7/12AT7 7관 + 그린 언더글로우) · Western Electric 91E(샴페인 골드 + WE 300B 2관 + VU 미터) · Air Tight ATM-300R(건메탈 + 동 플레이트 + 300B 2관 + 바이어스 미터) · Leben CS-600X(월넛 우드 사이드 + 샴페인 패널 + EL34 4관 + 그린 파일럿 램프). 선택은 `localStorage` `np:tubeAmp`, 딥링크는 `?scene=tube&amp=mc275|we91e|atm300r|cs600x`.
- `matcher.js` — 보유 컬렉션 79장 우선 매칭 엔진 (아티스트 별칭·앨범명·트랙리스트 유사도)
- `collection-79.js` — 79건 메타데이터(`window.USER_COLLECTION`)
- `covers/` — 79장 커버 이미지 (360×360 JPEG, `covers/<id>.jpg`)
- `icons/` — 홈 화면 아이콘 (`apple-touch-icon.png` 180, `icon-192.png`, `icon-512.png` + 탁상시계용 `clock-*`, 스크린세이버용 `ambient-*`)
- `manifest.json` · `clock-manifest.json` · `ambient-manifest.json` — 페이지별 PWA 설정 (모두 `display: standalone`, 다크 테마)

## 전체화면 · 홈 화면 앱

세 페이지 모두 `viewport-fit=cover` + `apple-mobile-web-app-capable` + `black-translucent` 상태바 + `100vw × 100dvh` 로 화면을 가득 채웁니다. 사파리에서 **공유 → 홈 화면에 추가** 로 저장하면 주소창 없이 전체화면 앱처럼 열립니다. 일반 사파리/데스크톱에서 열었을 때는 상단(Now Playing)이나 하단(탁상시계·스크린세이버)의 **전체화면** 버튼으로 주소창을 숨길 수 있습니다.
