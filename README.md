# ⚽ Friendlies 한글판 (프렌들리즈)

> 만화 같은 선수들, 큰 골대, 더 큰 태클 — 언덕 위 골목 축구장에서 펼쳐지는 스트릿 풋살 게임 **Friendlies**의 비공식 한국어 번역 포크입니다.
> 원작: [blendi/friendlies (Patch)](https://patch.gg/games/blendi/friendlies) (v1.0.7)

## 🎮 플레이

👉 **https://sigco3111.github.io/friendlies-ko/**

브라우저에서 바로 실행되는 정적 웹 게임입니다. 설치가 필요 없습니다.

## 📖 게임 소개

- 골목 축구장을 배경으로 한 3D 스트릿 풋살 게임입니다. AI가 채워주는 **혼자 하기**와 **연습 모드**를 지원합니다.
- 혼자 하기는 **1:1부터 5:5까지 인원**과 **경기 시간**을 고를 수 있습니다.
- 패스는 길게 누를수록 강해지고, 슛·태클·슬라이딩으로 공을 뺏습니다.
- 측면·와이드 등 **시점 변경**, 키보드·마우스와 **컨트롤러**를 모두 지원합니다.
- Kevin MacLeod의 브라질리언 음악 5곡이 경기를 밝게 받쳐 줍니다.

## 🖼️ 스크린샷 (한글판, 직접 촬영)

| 타이틀 메뉴 | 혼자 하기 설정 |
|---|---|
| ![타이틀 메뉴](docs/screenshots/title.jpg) | ![혼자 하기 설정](docs/screenshots/single-setup.jpg) |

| 경기 시작 | 경기 중 | 일시정지 메뉴 |
|---|---|---|
| ![경기 시작](docs/screenshots/match-kickoff.jpg) | ![경기 중](docs/screenshots/match-play.jpg) | ![일시정지 메뉴](docs/screenshots/pause.jpg) |

## 🌐 한글화 범위

- 메뉴, 조작법, 설정, 크레딧, 경기 중 안내(득점/승리/시점 등), 로딩 문구까지 한글화했습니다.
- 제목 로고(FR¡ENDLIES)와 곡명(Casa Bossa Nova 등), 컨트롤러 버튼 이름은 원작 그대로 둡니다.
- 원작은 라틴 문자 전용 자체 SVG 레터링을 쓰기 때문에, 한글은 같은 3겹(그림자·테두리·페인트) 스타일의 **Jua 폰트(OFL)** 렌더링을 추가해 어울리게 처리했습니다.
- 배포본에서 타이틀 메뉴, 혼자 하기 설정, 경기 시작·진행, 일시정지 화면의 한글 표시를 확인했습니다.

## ⚠️ 알려진 한계

- **온라인 대전 제외**: 원작의 멀티플레이(친구와 방 만들기, 빠른 매치)는 Patch 전용 rooms API(`window.patch`)라 patch.gg 밖에서는 동작하지 않아, 한글판에서는 해당 버튼이 자동으로 꺼집니다. 혼자 하기와 연습 모드는 그대로 즐길 수 있습니다.
- **효과음 제외, 음악 유지**: 원작 저장소에도 효과음 30개가 없습니다(Sonniss GDC 번들 라이선스상 파일 재배포 불가 — [MISSING_ASSETS.md](MISSING_ASSETS.md)). 경기 중 발소리·휘파람 등 효과음은 없지만, 음악 5곡(CC BY 4.0)은 정상 재생됩니다.

## 🕹️ 조작

|  | 키보드·마우스 | 컨트롤러 |
| --- | --- | --- |
| 이동 | WASD 또는 방향키 | 왼쪽 스틱 |
| 달리기 | Shift | 오른쪽 트리거 |
| 패스 (길게 누르면 강하게) | J, Space 또는 마우스 왼쪽 | 아래 버튼 |
| 슛 / 태클 | K 또는 마우스 오른쪽 | 오른쪽 버튼 |
| 슬라이딩 | L 또는 E | 왼쪽 버튼 |
| 시점 변경 | C / V(와이드) | 왼쪽 가운데 버튼 / 스틱 클릭 |
| 메뉴 | Esc | 오른쪽 가운데 버튼 |
| 음악 / 다음 곡 | M / N | |

## 🛠️ 실행 (로컬)

Node 22 이상이 필요합니다.

```sh
npm ci
npm run build      # dist/ 생성 (이 폴더가 배포본)
npm run serve      # http://localhost:5560 에서 실행
```

## 🔧 기술 스택

- 순수 JavaScript + [three.js](https://threejs.org) (WebGL) + [Rapier](https://rapier.rs) 물리 엔진, Vite 정적 번들
- 경기 규칙(`src/match.js`)은 그리기와 분리되어 Node에서도 돌아가며, 도구로 수천 판의 자동 경기 검증 가능
- 한글 렌더링: `src/letters.js`에 SVG `<text>` 폴백 추가 (Jua, SIL OFL 1.1)

## 📎 원작 자료

원작 README는 [README.en.md](README.en.md)에 그대로 보관되어 있습니다.

## 📜 라이선스 · 크레딧

- 코드: MIT (원작 그대로, [LICENSE](LICENSE))
- 원작 자체 아트(집·선수 모델, 그림): CC0 1.0 ([LICENSE-ART](LICENSE-ART))
- 음악: Kevin MacLeod, CC BY 4.0 ([CREDITS.md](CREDITS.md) 크레딧 유지)
- 한글 폰트: Jua — SIL Open Font License 1.1 ([public/fonts/OFL.txt](public/fonts/OFL.txt))
- 이 저장소는 원작자와 무관한 비공식 한글화 포크이며, 원작 크레딧을 그대로 유지합니다.
