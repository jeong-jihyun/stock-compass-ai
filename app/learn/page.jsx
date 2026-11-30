"use client";
import { useState } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const STEPS = [
  {
    id: 1, emoji: "💰", title: "주식이란 무엇인가?",
    summary: "회사의 주인이 되는 증서",
    content: `주식(株式)은 회사의 소유권 일부를 나타내는 증서입니다.

주식을 사면 그 회사의 주주가 되어, 회사가 성장하면 주가가 오르고, 배당금도 받을 수 있습니다.

📌 핵심 개념
• 주가 = 시장에서 거래되는 가격
• 시가총액 = 주가 × 발행주식수
• 배당금 = 회사가 주주에게 나눠주는 이익

💡 예시
삼성전자 주식 1주 = 삼성전자라는 회사의 아주 작은 지분
주가가 오르면 → 내 주식 가치도 증가!`,
    quiz: { q: "주식을 사면 어떤 권리가 생기나요?", options: ["회사 채권자", "회사 임직원", "회사 주주(소유자)", "회사 거래처"], ans: 2 },
  },
  {
    id: 2, emoji: "📊", title: "주식 시장의 구조",
    summary: "코스피 vs 코스닥 vs 나스닥",
    content: `주식은 증권거래소에서 사고팝니다. 각 나라마다 대표 거래소가 있어요.

🇰🇷 한국
• 코스피(KOSPI): 대형 우량기업 (삼성전자, 현대차 등)
• 코스닥(KOSDAQ): 중소·기술 기업

🇺🇸 미국
• 뉴욕증권거래소(NYSE): 전통 대기업
• 나스닥(NASDAQ): IT·기술 기업 (애플, 구글, 엔비디아)

⏰ 거래 시간
• 한국: 오전 9시 ~ 오후 3시 30분
• 미국: 한국시간 오후 10시 30분 ~ 새벽 5시`,
    quiz: { q: "삼성전자가 상장된 한국 증권거래소는?", options: ["나스닥", "코스피", "코스닥", "NYSE"], ans: 1 },
  },
  {
    id: 3, emoji: "📈", title: "주가는 왜 오르내릴까?",
    summary: "수요와 공급, 뉴스, 실적",
    content: `주가는 수요(사려는 사람)와 공급(팔려는 사람)으로 결정됩니다.

📌 주가에 영향을 주는 요소

1. 기업 실적
   → 영업이익이 늘면 주가 ↑

2. 뉴스와 이벤트
   → 좋은 뉴스(신제품, 계약) → 주가 ↑
   → 나쁜 뉴스(소송, 사기) → 주가 ↓

3. 경제 환경
   → 금리 하락 → 주식 매력 ↑
   → 경기침체 우려 → 주식 매력 ↓

4. 수급 (기관·외국인 매매)
   → 외국인 대량 매수 → 주가 ↑`,
    quiz: { q: "일반적으로 금리가 오르면 주가는?", options: ["항상 오른다", "항상 내린다", "내리는 경향이 있다", "변화 없다"], ans: 2 },
  },
  {
    id: 4, emoji: "🔍", title: "종목 고르는 법 (기본 분석)",
    summary: "PER, PBR, ROE로 가치 평가",
    content: `좋은 종목을 고르려면 재무제표를 읽어야 합니다.

📌 핵심 지표

PER (주가수익비율)
• = 주가 ÷ 주당순이익
• 낮을수록 → 저평가 가능성
• 업종 평균과 비교 필요

PBR (주가순자산비율)
• = 주가 ÷ 주당순자산
• 1 미만 → 자산가치 대비 저평가

ROE (자기자본이익률)
• = 순이익 ÷ 자기자본 × 100%
• 높을수록 → 돈을 잘 버는 기업

💡 체크리스트
✅ 매출·영업이익이 꾸준히 성장?
✅ 부채비율이 너무 높지 않나?
✅ 경쟁사 대비 PER은 적정한가?`,
    quiz: { q: "PER이 낮다는 것은 일반적으로?", options: ["고평가 가능성", "저평가 가능성", "부도 위험", "관련 없음"], ans: 1 },
  },
  {
    id: 5, emoji: "⚠️", title: "리스크 관리의 중요성",
    summary: "분산투자와 손절매 원칙",
    content: `주식투자에서 리스크 관리는 수익만큼 중요합니다.

📌 핵심 원칙

1. 분산투자 (계란을 한 바구니에 담지 말 것)
   → 여러 종목·업종·국가에 나눠 투자
   → 한 종목 손실이 전체에 큰 영향 ↓

2. 손절매 (Stop Loss)
   → 미리 "이 가격 이하면 판다" 결정
   → 감정적 판단 방지
   → 예시: 매수가 대비 -10% 하락 시 매도

3. 투자 금액 관리
   → 생활비는 절대 투자하지 말 것
   → 잃어도 괜찮은 돈으로만

4. 레버리지 주의
   → 빚을 내서 하는 투자는 초보자 금물`,
    quiz: { q: "분산투자의 목적은?", options: ["수익 극대화", "리스크 분산", "세금 절감", "거래 편의"], ans: 1 },
  },
  {
    id: 6, emoji: "💡", title: "ETF로 쉽게 시작하기",
    summary: "주식 바구니로 분산투자를",
    content: `ETF(Exchange Traded Fund)는 여러 주식을 묶은 상품입니다.

📌 ETF의 장점

• 분산투자 자동화
  → QQQ 1주 = 나스닥 100대 기업에 투자

• 낮은 비용
  → 개별 종목 여러 개보다 수수료 저렴

• 간편한 거래
  → 주식처럼 실시간 매수·매도 가능

📊 대표 ETF 예시
• QQQ: 나스닥100 기술주
• SPY: S&P500 미국 대표기업
• KODEX200: 코스피200 한국 대표기업
• TLT: 미국 장기국채

💡 초보자 추천 전략
매달 일정 금액을 ETF에 적립식으로 투자 → 가격 평균화(Dollar Cost Averaging)`,
    quiz: { q: "QQQ ETF에 투자하면 주로 어디에 투자하는 건가요?", options: ["한국 대형주", "나스닥 기술주", "미국 채권", "금·원자재"], ans: 1 },
  },
  {
    id: 7, emoji: "🚀", title: "AI 시대의 투자 트렌드",
    summary: "반도체·AI·신에너지 섹터 이해",
    content: `2024~2025년 시장을 이끄는 메가트렌드를 이해하세요.

🤖 AI 반도체
• NVIDIA: AI 학습용 GPU 시장 압도적 1위
• SK하이닉스: HBM(고대역폭메모리) 세계 1위
→ AI 서버 수요 → 반도체 수요 폭발

⚡ 전기차·배터리
• 테슬라·현대차: EV 경쟁 심화
• 배터리 소재株: 수혜 & 과잉 공급 리스크

🌱 신에너지
• 태양광·풍력: 정책 모멘텀
• 수소: 장기 투자 필요

💡 투자 전략
• 트렌드 초기 → 큰 수익 기회, 큰 리스크
• ETF로 테마 전체에 투자 → 개별주 리스크 ↓
• AI 수혜: NVDA, TSM, ASML 등 밸류체인 파악`,
    quiz: { q: "AI 개발에 가장 직접적으로 필요한 하드웨어는?", options: ["CPU", "GPU(AI 반도체)", "RAM", "SSD"], ans: 1 },
  },
];

export default function LearnPage() {
  const [current, setCurrent] = useState(null);
  const [done, setDone] = useState(new Set());
  const [quizAns, setQuizAns] = useState(null);

  function openStep(step) {
    setCurrent(step);
    setQuizAns(null);
  }

  function checkQuiz(optIdx) {
    setQuizAns(optIdx);
    if (optIdx === current.quiz.ans) {
      setDone(d => new Set([...d, current.id]));
    }
  }

  if (current) {
    return (
      <>
        {/* 뒤로가기 */}
        <div style={{ padding:"12px 16px", display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={() => setCurrent(null)} style={{ background:"transparent", color:C.accent, fontSize:14, fontWeight:600, border:`1px solid ${C.border}`, borderRadius:8, padding:"6px 12px", cursor:"pointer" }}>
            ← 목록
          </button>
          <span style={{ fontSize:11, color:C.text3 }}>단계 {current.id} / {STEPS.length}</span>
        </div>

        {/* 콘텐츠 카드 */}
        <div className="card">
          <div style={{ fontSize:30, marginBottom:8 }}>{current.emoji}</div>
          <h2 style={{ fontSize:18, fontWeight:800, color:C.text, marginBottom:4 }}>{current.title}</h2>
          <div style={{ fontSize:12, color:C.accent2, fontWeight:600, marginBottom:14 }}>{current.summary}</div>
          <div style={{ fontSize:13, color:C.text2, lineHeight:1.8, whiteSpace:"pre-line" }}>
            {current.content}
          </div>
        </div>

        {/* 퀴즈 */}
        <div style={{ padding:"0 0 8px" }}>
          <div className="section-header">📝 이해도 체크</div>
          <div className="card">
            <div style={{ fontSize:14, fontWeight:700, color:C.text, marginBottom:12 }}>{current.quiz.q}</div>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {current.quiz.options.map((opt, i) => {
                let bg = C.bg2;
                let border = C.border;
                let color = C.text2;
                if (quizAns !== null) {
                  if (i === current.quiz.ans) { bg = "rgba(0,232,160,0.1)"; border = C.accent2; color = C.accent2; }
                  else if (i === quizAns && i !== current.quiz.ans) { bg = "rgba(255,68,85,0.1)"; border = C.danger; color = C.danger; }
                }
                return (
                  <button
                    key={i}
                    onClick={() => quizAns === null && checkQuiz(i)}
                    style={{ padding:"10px 14px", borderRadius:10, border:`1px solid ${border}`, background:bg, color, fontSize:13, textAlign:"left", cursor: quizAns===null ? "pointer" : "default", transition:"all 0.2s" }}
                  >
                    {String.fromCharCode(65+i)}. {opt}
                  </button>
                );
              })}
            </div>
            {quizAns !== null && (
              <div style={{ marginTop:12, padding:"10px 14px", borderRadius:10, background: quizAns===current.quiz.ans ? "rgba(0,232,160,0.1)" : "rgba(255,68,85,0.1)", color: quizAns===current.quiz.ans ? C.accent2 : C.danger, fontSize:13, fontWeight:600 }}>
                {quizAns === current.quiz.ans ? "✅ 정답입니다! 완료로 처리됩니다." : `❌ 오답. 정답: ${String.fromCharCode(65+current.quiz.ans)}. ${current.quiz.options[current.quiz.ans]}`}
              </div>
            )}
          </div>
        </div>

        {/* 다음 단계 */}
        {current.id < STEPS.length && (
          <div style={{ padding:"0 16px 24px" }}>
            <button className="btn btn-primary" style={{ width:"100%" }} onClick={() => openStep(STEPS[current.id])}>
              다음 단계 →
            </button>
          </div>
        )}
      </>
    );
  }

  // 목록
  return (
    <>
      {/* 진행률 */}
      <div className="card">
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8 }}>
          <span style={{ fontSize:13, fontWeight:700, color:C.text }}>📚 학습 진행률</span>
          <span style={{ fontSize:13, color:C.accent, fontWeight:700 }}>{done.size} / {STEPS.length}</span>
        </div>
        <div className="port-bar">
          <div className="port-bar-fill" style={{ width:`${(done.size/STEPS.length)*100}%`, background:`linear-gradient(90deg, ${C.accent}, ${C.accent2})` }} />
        </div>
        {done.size === STEPS.length && (
          <div style={{ marginTop:10, fontSize:13, color:C.gold, textAlign:"center", fontWeight:700 }}>
            🎉 모든 단계 완료! 주식 투자 기초를 마스터했습니다.
          </div>
        )}
      </div>

      <div className="card" style={{ padding:0 }}>
        {STEPS.map((step) => {
          const isDone = done.has(step.id);
          return (
            <div key={step.id} className="step-item" onClick={() => openStep(step)} style={{ cursor:"pointer" }}>
              <div className={`step-num ${isDone ? "done" : "todo"}`}>
                {isDone ? "✓" : step.id}
              </div>
              <div style={{ flex:1 }}>
                <div style={{ fontWeight:700, fontSize:14, color: isDone ? C.accent2 : C.text }}>
                  {step.emoji} {step.title}
                </div>
                <div style={{ fontSize:12, color:C.text3, marginTop:2 }}>{step.summary}</div>
              </div>
              <span style={{ color:C.text3, fontSize:16 }}>›</span>
            </div>
          );
        })}
      </div>
    </>
  );
}
