/* =========================================================
   단소 단짝 — 아바타 꾸미기 목록 (그림 파일: img/avatar/<부위>/<파일>.png, 1024×1024 투명 PNG)
   lv: 이 레벨이 되면 열림 · desc: Gemini 프롬프트에 넣는 설명 (프롬프트 문서와 같음)
   그림이 아직 없으면 앱은 이름 카드와 기본 캐릭터로 대신 보여 줘요.
   ========================================================= */

/* 겹치는 순서 (아래 → 위) */
export const LAYERS = ['bg', 'hairback', 'clothes', 'acc', 'face', 'eyes', 'hair', 'hat', 'hands', 'tassel'];

export const SKINS = [
  { id:'s1', name:'밝은 살구색', desc:'밝은 살구색 피부', color:'#f7d9c4' },
  { id:'s2', name:'따뜻한 살구색', desc:'따뜻한 중간 살구색 피부', color:'#e8b896' },
  { id:'s3', name:'구릿빛', desc:'건강한 구릿빛 피부', color:'#b97f57' },
];

export const CATS = [
  { id:'face', name:'얼굴형', items:[
    { id:'round',  name:'동그란 얼굴', lv:1, desc:'통통하고 동그란 얼굴형, 발그레한 볼' },
    { id:'oval',   name:'갸름한 얼굴', lv:1, desc:'위아래로 살짝 긴 달걀형 얼굴' },
    { id:'square', name:'네모난 얼굴', lv:1, desc:'턱이 살짝 각진 듬직한 얼굴형' },
    { id:'heart',  name:'하트 얼굴',   lv:1, desc:'이마가 넓고 턱이 갸름한 하트형 얼굴' },
  ]},
  { id:'eyes', name:'눈', items:[
    { id:'smile',  name:'반달 웃는 눈',  lv:1, desc:'반달 모양으로 웃는 눈과 부드러운 눈썹' },
    { id:'round',  name:'똘망똘망 눈',   lv:1, desc:'반짝이는 하이라이트가 있는 크고 동그란 검은 눈' },
    { id:'calm',   name:'차분한 눈',     lv:2, desc:'살짝 내려간 눈꺼풀의 차분하고 집중한 눈' },
    { id:'sleepy', name:'졸린 눈',       lv:3, desc:'반쯤 감긴 나른한 눈, 귀여운 표정' },
    { id:'star',   name:'반짝 별 눈',    lv:4, desc:'눈동자 안에 작은 노란 별이 빛나는 눈' },
    { id:'wink',   name:'장난꾸러기 윙크', lv:6, desc:'한쪽 눈은 윙크, 다른 쪽은 반짝이는 눈' },
    { id:'fire',   name:'열정 가득 눈',  lv:8, desc:'눈동자에 작은 불꽃이 있는 의욕 넘치는 눈과 힘찬 눈썹' },
  ]},
  { id:'hair', name:'머리 모양', items:[
    { id:'short',   name:'단정한 짧은 머리', lv:1, desc:'단정하게 빗은 짧은 검은 머리' },
    { id:'bob',     name:'바가지 단발',     lv:1, desc:'앞머리가 일자인 동그란 바가지 단발' },
    { id:'deobeok', name:'더벅머리',        lv:2, desc:'부스스하게 뻗친 개구쟁이 더벅머리' },
    { id:'daenggi', name:'댕기머리',        lv:2, desc:'가운데 가르마, 뒤로 길게 땋아 내린 한 갈래 머리 끝에 붉은 댕기' },
    { id:'twin',    name:'양갈래 색동 댕기', lv:3, desc:'양쪽으로 땋은 두 갈래 머리 끝에 색동 줄무늬 댕기' },
    { id:'doryeong',name:'도령 머리',       lv:4, desc:'옛날 도령처럼 길게 뒤로 묶어 늘어뜨린 머리' },
    { id:'sangtu',  name:'상투',           lv:5, desc:'머리를 정수리로 올려 묶은 상투와 작은 동곳' },
    { id:'jjok',    name:'쪽진머리와 비녀', lv:6, desc:'뒤통수에 둥글게 쪽진 머리에 옥색 비녀를 꽂음' },
    { id:'baessi',  name:'배씨댕기 머리',   lv:8, desc:'앞머리를 가르고 이마 위에 작은 배씨댕기 장식을 단 단발' },
  ]},
  { id:'hat', name:'머리 장식', items:[
    { id:'none',     name:'없음',          lv:1, desc:'' },
    { id:'bokgeon',  name:'복건',          lv:2, desc:'서당 학동이 쓰는 검은 천 두건(복건), 뒤로 띠가 늘어짐' },
    { id:'paraengi', name:'패랭이',        lv:3, desc:'대나무를 엮어 만든 둥근 패랭이 모자, 턱끈' },
    { id:'jobawi',   name:'조바위',        lv:3, desc:'귀를 덮는 검은 조바위에 앞뒤로 붉은 술과 구슬 장식' },
    { id:'ayam',     name:'아얌',          lv:4, desc:'털 테두리가 있는 아얌에 뒤로 길게 늘어진 붉은 비단 댕기' },
    { id:'chorip',   name:'초립',          lv:5, desc:'노란 풀잎으로 엮은 작은 갓(초립), 붉은 턱끈' },
    { id:'gokkal',   name:'풍물 고깔',     lv:6, desc:'흰 고깔 위에 빨강·노랑·파랑 큰 종이꽃 세 송이' },
    { id:'gat',      name:'선비 갓',       lv:7, desc:'검은 말총으로 만든 넓은 챙의 갓(흑립)과 갓끈' },
    { id:'hwagwan',  name:'화관',          lv:8, desc:'금빛 바탕에 꽃과 구슬이 달린 작은 화관' },
    { id:'sangmo',   name:'풍물 상모',     lv:9, desc:'풍물놀이 상모, 꼭대기에서 긴 흰 끈이 둥글게 휘날림' },
    { id:'gulle',    name:'오색 굴레',     lv:10, desc:'오색 비단과 금박 꽃 장식이 있는 돌잔치 굴레 모자' },
    { id:'jokduri',  name:'족두리',        lv:11, desc:'검은 비단 족두리에 금빛 장식과 구슬 술' },
  ]},
  { id:'clothes', name:'옷', items:[
    { id:'saekdong',  name:'색동저고리와 바지', lv:1, desc:'소매에 색동 줄무늬가 있는 저고리와 남색 바지' },
    { id:'saekchima', name:'색동저고리와 다홍치마', lv:1, desc:'소매에 색동 줄무늬가 있는 노랑 저고리와 다홍치마' },
    { id:'pungmul',   name:'풍물패 옷',       lv:2, desc:'흰 바지저고리에 어깨와 허리에 빨강·노랑·파랑 삼색 띠' },
    { id:'baeja',     name:'배자 조끼',       lv:3, desc:'옥색 저고리 위에 털 테두리가 있는 남색 배자 조끼' },
    { id:'durumagi',  name:'두루마기',       lv:4, desc:'무릎까지 오는 연한 쪽빛 두루마기와 고름' },
    { id:'modern',    name:'생활한복',       lv:5, desc:'편안한 개량 한복 상의, 동정과 고름이 있는 밝은 색' },
    { id:'dopo',      name:'선비 도포',      lv:6, desc:'흰 도포에 허리에 붉은 세조대(가는 띠)' },
    { id:'hongju',    name:'궁중 악사 옷',   lv:8, desc:'궁중 음악을 연주하던 악사의 붉은 홍주의와 검은 띠' },
    { id:'dangui',    name:'금박 당의',      lv:9, desc:'초록 당의에 금박 무늬, 안에 다홍치마' },
    { id:'cheollik',  name:'무관 철릭',      lv:10, desc:'남색 철릭에 붉은 허리띠, 늠름한 무관 옷' },
    { id:'hwarot',    name:'꽃 자수 활옷',   lv:12, desc:'붉은 바탕에 모란·학 자수가 가득한 화려한 활옷' },
  ]},
  { id:'acc', name:'장신구', items:[
    { id:'none',     name:'없음',     lv:1, desc:'' },
    { id:'norigae',  name:'삼작 노리개', lv:2, desc:'빨강·파랑·노랑 술이 달린 삼작 노리개' },
    { id:'bokjumeoni', name:'복주머니', lv:3, desc:'금빛 무늬가 있는 붉은 복주머니' },
    { id:'hopae',    name:'호패',     lv:5, desc:'끈이 달린 나무 호패 (글자 없음)' },
    { id:'buchae',   name:'합죽선',    lv:7, desc:'허리띠에 꽂은 접힌 합죽선 부채' },
    { id:'hyangnang',name:'향낭',     lv:9, desc:'오색 매듭과 술이 달린 비단 향주머니' },
  ]},
  { id:'tassel', name:'단소 장식', items:[
    { id:'none',  name:'없음',      lv:1, desc:'' },
    { id:'red',   name:'붉은 술',   lv:3, desc:'단소 끝에 매다는 붉은 매듭과 술' },
    { id:'blue',  name:'쪽빛 술',   lv:5, desc:'단소 끝에 매다는 쪽빛(진한 파랑) 매듭과 술' },
    { id:'obang', name:'오색 술',   lv:8, desc:'단소 끝에 매다는 오방색 매듭과 술' },
    { id:'gold',  name:'금빛 술',   lv:11, desc:'단소 끝에 매다는 금빛 매듭과 반짝이는 금색 술' },
  ]},
  { id:'bg', name:'배경', items:[
    { id:'bamboo',    name:'대나무 숲',   lv:1, desc:'햇살이 비치는 초록 대나무 숲' },
    { id:'hanok',     name:'한옥 마당',   lv:1, desc:'기와지붕 한옥과 장독대가 있는 마당' },
    { id:'stage',     name:'국악 무대',   lv:3, desc:'단청 처마와 붉은 기둥이 있는 국악 공연 무대, 바닥에 꽃자리' },
    { id:'maehwa',    name:'매화 언덕',   lv:4, desc:'분홍 매화가 핀 언덕과 푸른 하늘' },
    { id:'moon',      name:'달밤 연못',   lv:5, desc:'보름달이 뜬 밤, 연못 위 정자와 반딧불' },
    { id:'palace',    name:'궁궐 마당',   lv:7, desc:'단청이 화려한 궁궐 건물 앞 넓은 돌마당' },
    { id:'dancheong', name:'단청 무늬',   lv:9, desc:'오방색 단청 무늬가 가득한 장식 배경' },
    { id:'cloud',     name:'오색 구름',   lv:11, desc:'오방색 구름과 학이 나는 신비로운 하늘' },
  ]},
];
export const CAT = Object.fromEntries(CATS.map(c => [c.id, c]));
export const DEFAULT_AVATAR = { skin:'s1', face:'round', eyes:'smile', hair:'short', hat:'none', clothes:'saekdong', acc:'none', tassel:'none', bg:'bamboo' };

/* 그림 파일 경로 (얼굴과 손은 피부색마다 따로) */
export function partSrc(cat, id, skin) {
  if (cat === 'face') return `img/avatar/face/${id}_${skin}.webp`;
  if (cat === 'hands') return `img/avatar/hands/${skin}.webp`;
  if (cat === 'bg') return `img/avatar/bg/${id}.png`;
  return `img/avatar/${cat}/${id}.webp`;
}
/* 뒤로 늘어지는 머리(얼굴·옷 뒤에 그림)가 따로 있는 머리 모양 */
export const HAIRBACK = ['doryeong', 'jjok'];
/* 고르는 칸에 보이는 작은 그림 */
export function thumbSrc(cat, id, skin) {
  if (cat === 'bg') return partSrc('bg', id);
  return `img/avatar/thumb/${cat}_${id}${cat === 'face' ? '_' + skin : ''}.webp`;
}
