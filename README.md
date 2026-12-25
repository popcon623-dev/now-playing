# Now Playing — 내 음반 컬렉션 (아이패드용 자동 인식 웹앱)

마이크로 듣는 음악을 **8초** 녹음해 **AudD**로 곡을 인식하고, 소장 음반 **79장**과 먼저 대조해 맞으면 내 커버·판본·레이블·메모를 보여 주는 다크 하이파이 Now Playing 화면입니다. API 키 없이도 **컬렉션 감상 모드**(오른쪽 위 목록 버튼)로 79장을 바로 넘겨 볼 수 있어요.

## 쓰는 법 (3단계)

1. **AudD API 토큰 발급** — [audd.io](https://audd.io) 에 가입하고 대시보드에서 API 토큰을 복사해 둡니다. (인식할 때마다 토큰의 크레딧이 1씩 씁니다)
2. **열기** — GitHub Pages 주소 **https://popcon623-dev.github.io/now-playing/** 를 사파리로 엽니다.
3. **아이패드 사파리에서 홈 화면에 추가** — 공유 버튼(⬆️) → 홈 화면에 추가 → 홈 화면에 바이닐 아이콘으로 자리 잡습니다. 홈 화면 아이콘으로 실행한 뒤 오른쪽 위 ⚙ 설정에 AudD 토큰을 붙여넣고 저장 → **자동 인식 시작**을 누르면 주기적으로 귀를 기울입니다.

> 마이크는 `https://` 주소(또는 localhost)에서만 열립니다. 토큰·간격·LP RPM·원격 방 코드 설정은 그 기기의 `localStorage`에만 저장되고, 인식할 때는 8초 오디오 클립과 토큰만 `api.audd.io`로 전송합니다. 앨범 커버가 없을 때는 가수·앨범명으로 무료 **iTunes Search API**에서 600×600 커버만 찾아옵니다. 원격 수신을 켜면 `ntfy.sh`에서 같은 방 코드의 곡 정보만 받아옵니다.
>
> ⚙ 설정의 **LP 실제 속도 (RPM)** 에 아이폰 RPM 앱 측정값(30~36)을 넣으면, 녹음 클립을 기기 안에서 `33.33 / rpm` 속도로 리샘플링(모노 16-bit WAV)해 전송합니다. AudD 호출 횟수는 늘지 않습니다. 기본값 `33.33`이면 보정 없이 `.m4a` 그대로 전송합니다.

## Shazam 단축어 연동 (URL 파라미터)

아이패드 기본 `단축어` 앱의 **Shazam 음악 인식** 결과를 아래 주소 형식으로 열면, AudD 토큰 없이(무료·무제한)도 바로 Now Playing 화면이 뜹니다.

```
https://popcon623-dev.github.io/now-playing/?artist=Adele&title=Someone+Like+You
```

- `artist`, `title` — 하나만 있어도 동작합니다. `+`는 공백, 한글은 URL 인코딩 그대로 처리됩니다.
- `album` (선택) — 컬렉션 매칭 정확도를 높입니다.
- `art` (선택) — 앨범 커버 이미지 URL. 없으면 79장 컬렉션 우선 매칭 → 미매칭 시 iTunes Search API 600×600 폴백.
- 컬렉션 매칭 시 상태바에 `보유 음반 · Shazam`, 일반 인식이면 `Shazam으로 찾음`으로 표시됩니다.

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

- 받은 곡은 즉시 79장 컬렉션과 먼저 매칭되고, 없으면 일반 인식 + iTunes 600×600 커버 폴백으로 표시됩니다. 상태바에는 컬렉션 매칭 시 `보유 음반 · 원격`, 일반 인식이면 `원격으로 수신`으로 표시됩니다.
- 앨범 커버 주소(`art`)는 JSON 형식에서만 쓸 수 있습니다.
- 페이지는 `https://ntfy.sh/<방 코드>/sse`를 `EventSource`로 구독하며, `keepalive`·`open` 이벤트와 빈/잘못된 메시지는 무시합니다. 방 코드를 바꾸거나 비우면 기존 연결은 바로 닫힙니다.

## 폴더 구성

- `index.html` — 다크 하이파이 UI · 자동 인식 엔진 · 설정 패널 · 전체화면 Now Playing
- `matcher.js` — 보유 컬렉션 79장 우선 매칭 엔진 (아티스트 별칭·앨범명·트랙리스트 유사도)
- `collection-79.js` — 79건 메타데이터(`window.USER_COLLECTION`)
- `covers/` — 79장 커버 이미지 (360×360 JPEG, `covers/<id>.jpg`)
- `icons/` — 홈 화면 아이콘 (`apple-touch-icon.png` 180, `icon-192.png`, `icon-512.png`)
- `manifest.json` — PWA 설정 (standalone · landscape · 다크 테마)
