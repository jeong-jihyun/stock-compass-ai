"use client";
import { useState, useEffect, useRef } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const STOCKS = {
  "삼성전자":  { ticker:"005930", market:"KR", price:74200,  sector:"반도체",   kw:"삼성전자 주가" },
  "SK하이닉스":{ ticker:"000660", market:"KR", price:198500, sector:"반도체",   kw:"SK하이닉스 주가" },
  "카카오":    { ticker:"035720", market:"KR", price:41800,  sector:"IT플랫폼", kw:"카카오 주가" },
  "현대차":    { ticker:"005380", market:"KR", price:217000, sector:"자동차",   kw:"현대차 주가" },
  "NVIDIA":   { ticker:"NVDA",   market:"US", price:118.4,  sector:"AI반도체", kw:"NVIDIA 주가" },
  "APPLE":    { ticker:"AAPL",   market:"US", price:221.3,  sector:"빅테크",   kw:"애플 주가" },
  "TESLA":    { ticker:"TSLA",   market:"US", price:248.7,  sector:"전기차",   kw:"테슬라 주가" },
  "QQQ":      { ticker:"QQQ",    market:"ETF",price:441.3,  sector:"나스닥ETF",kw:"나스닥 ETF 동향" },
  "KODEX200": { ticker:"069500", market:"ETF",price:37850,  sector:"코스피ETF",kw:"코스피 ETF" },
  "비트코인":  { ticker:"BTC",  market:"CRYPTO",price:87432, sector:"암호화폐", kw:"비트코인 시세" },
};

const MARKET_FILTER = { ALL:"전체", KR:"한국", US:"미국", ETF:"ETF", CRYPTO:"암호화폐" };
const INITIAL_CASH = 10_000_000;
const fmt = n => n?.toLocaleString("ko-KR") ?? "—";

// ── Claude API ──
async function callClaude(prompt, useSearch = false) {
  const key = typeof window !== "undefined" ? sessionStorage.getItem("claude_api_key") || "" : "";
  if (!key) return null;
  const body = {
    model: "claude-sonnet-4-20250514",
    max_tokens: 1000,
    messages: [{ role: "user", content: prompt }],
  };
  if (useSearch) body.tools = [{ type: "web_search_20250305", name: "web_search" }];
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-api-key": key,
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  return data.content?.filter(b => b.type === "text").map(b => b.text).join("") || "";
}

// ── 네이버 뉴스 API ──
async function fetchNaverNews(clientId, clientSecret, query, display = 7) {
  const encoded = encodeURIComponent(query);
  const proxyUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(
    `https://openapi.naver.com/v1/search/news.json?query=${encoded}&display=${display}&sort=date`
  )}`;
  const res = await fetch(proxyUrl);
  if (!res.ok) throw new Error("프록시 요청 실패");
  const wrapper = await res.json();
  const data = JSON.parse(wrapper.contents);
  if (data.errorCode) throw new Error(data.errorMessage || "네이버 API 오류");
  return data.items || [];
}

const stripHtml = s => s?.replace(/<[^>]+>/g,"").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/&#[0-9]+;/g,"") || "";
let _apiConfig = { clientId:"", clientSecret:"", mode:"claude" };

// ── 실제 주식 가격 API ──
// Yahoo Finance (미국 주식·ETF): allorigins CORS 프록시 경유
async function fetchYahooPrice(ticker) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`;
    const proxy = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    const res = await fetch(proxy, { cache: "no-store" });
    if (!res.ok) return null;
    const wrapper = await res.json();
    const data = JSON.parse(wrapper.contents);
    const price = data?.chart?.result?.[0]?.meta?.regularMarketPrice;
    return price ?? null;
  } catch { return null; }
}

// 업비트 Public API (암호화폐)
async function fetchUpbitPrice(market) {
  try {
    const res = await fetch(`https://api.upbit.com/v1/ticker?markets=${market}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.[0]?.trade_price ?? null;
  } catch { return null; }
}

// 미국 주식·ETF·암호화폐 실제 가격 일괄 조회
async function fetchRealPrices() {
  const US_TICKERS  = { NVIDIA:"NVDA", APPLE:"AAPL", TESLA:"TSLA", QQQ:"QQQ" };
  const results = {};
  await Promise.all([
    ...Object.entries(US_TICKERS).map(async ([name, ticker]) => {
      const p = await fetchYahooPrice(ticker);
      if (p != null) results[name] = p;
    }),
    (async () => {
      const p = await fetchUpbitPrice("KRW-BTC");
      if (p != null) results["비트코인"] = p;
    })(),
  ]);
  return results;
}

// ── API 설정 모달 ──
function ApiSetupModal({ onSave, onClose, current }) {
  const [cid, setCid]   = useState(current.clientId || "");
  const [csec, setCsec] = useState(current.clientSecret || "");
  const [mode, setMode] = useState(current.mode || "claude");
  const [testing, setTesting] = useState(false);
  const [testMsg, setTestMsg] = useState("");
  const [apiKey, setApiKey]   = useState(() =>
    typeof window !== "undefined" ? sessionStorage.getItem("claude_api_key") || "" : ""
  );

  async function testConnection() {
    if (mode === "naver" && (!cid || !csec)) { setTestMsg("❌ Client ID와 Secret을 입력하세요."); return; }
    setTesting(true); setTestMsg("");
    try {
      if (mode === "naver") {
        const items = await fetchNaverNews(cid, csec, "삼성전자", 1);
        setTestMsg(items.length > 0 ? "✅ 네이버 API 연결 성공!" : "⚠️ 결과 없음 — 키를 확인하세요.");
      } else {
        const msg = await callClaude("테스트: '연결 성공'이라고만 답해.");
        if (!msg) { setTestMsg("❌ Claude API 키를 먼저 입력해주세요."); }
        else setTestMsg(msg.includes("연결") ? "✅ Claude AI 연결 성공!" : "⚠️ 응답 이상 — 다시 시도하세요.");
      }
    } catch (e) {
      setTestMsg(`❌ 오류: ${e.message}`);
    }
    setTesting(false);
  }

  function handleSave() {
    if (typeof window !== "undefined") {
      if (apiKey) sessionStorage.setItem("claude_api_key", apiKey);
      else sessionStorage.removeItem("claude_api_key");
    }
    onSave({ clientId:cid, clientSecret:csec, mode });
  }

  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", padding:"1rem" }}>
      <div style={{ background:C.bg2, border:`1px solid ${C.border}`, borderRadius:16, padding:"1.5rem", width:"100%", maxWidth:420, maxHeight:"90dvh", overflowY:"auto", boxShadow:`0 0 60px rgba(0,200,240,0.15)` }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:"1.2rem" }}>
          <div>
            <div style={{ fontSize:"1rem", fontWeight:800, color:C.accent }}>⚙️ API 설정</div>
            <div style={{ fontSize:"0.68rem", color:C.text3, marginTop:3 }}>뉴스 데이터 소스를 선택하세요</div>
          </div>
          <button onClick={onClose} style={{ background:"none", border:"none", color:C.text3, fontSize:"1.2rem", cursor:"pointer" }}>✕</button>
        </div>

        {/* Claude API 키 */}
        <div style={{ marginBottom:"1.2rem" }}>
          <div style={{ fontSize:"0.65rem", color:C.text3, letterSpacing:1.5, marginBottom:6 }}>CLAUDE API KEY (선택)</div>
          <input
            type="password"
            value={apiKey}
            onChange={e => setApiKey(e.target.value)}
            placeholder="sk-ant-... (없으면 AI 기능 사용 불가)"
            style={{ width:"100%", background:C.surface, border:`1px solid ${C.border}`, borderRadius:8, color:C.text, padding:"0.65rem 0.9rem", fontSize:"0.78rem", outline:"none" }}
          />
          <div style={{ fontSize:"0.6rem", color:C.text3, marginTop:4 }}>세션 종료 시 자동 삭제됩니다.</div>
        </div>

        {/* 모드 선택 */}
        <div style={{ marginBottom:"1.2rem" }}>
          <div style={{ fontSize:"0.65rem", color:C.text3, letterSpacing:1.5, marginBottom:8 }}>데이터 소스</div>
          <div style={{ display:"flex", gap:8 }}>
            {[
              { key:"claude", label:"🤖 Claude 웹서치", desc:"API 키 필요" },
              { key:"naver",  label:"📰 네이버 API",    desc:"실시간 뉴스" },
            ].map(opt => (
              <div key={opt.key} onClick={() => setMode(opt.key)} style={{
                flex:1, padding:"0.8rem", borderRadius:10, cursor:"pointer",
                border:`2px solid ${mode===opt.key ? C.accent : C.border}`,
                background: mode===opt.key ? `rgba(0,200,240,0.06)` : C.surface,
              }}>
                <div style={{ fontSize:"0.78rem", fontWeight:700, marginBottom:3, color:mode===opt.key?C.accent:C.text }}>{opt.label}</div>
                <div style={{ fontSize:"0.62rem", color:C.text3 }}>{opt.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 네이버 API 키 */}
        {mode === "naver" && (
          <div style={{ marginBottom:"1.2rem" }}>
            <input
              className="input-field"
              style={{ marginBottom:8 }}
              placeholder="Naver Client ID"
              value={cid}
              onChange={e => setCid(e.target.value)}
            />
            <input
              className="input-field"
              placeholder="Naver Client Secret"
              type="password"
              value={csec}
              onChange={e => setCsec(e.target.value)}
            />
            <div style={{ marginTop:8, fontSize:"0.6rem", color:C.text3, lineHeight:1.7 }}>
              📌 <a href="https://developers.naver.com/apps/#/register" target="_blank" rel="noopener noreferrer" style={{ color:C.accent }}>developers.naver.com</a>에서 무료 발급
            </div>
          </div>
        )}

        <div style={{ display:"flex", gap:8 }}>
          <button onClick={testConnection} disabled={testing} style={{ flex:1, padding:"0.65rem", borderRadius:10, border:`1px solid ${C.border}`, background:C.surface, color:C.text2, fontSize:"0.78rem", cursor:"pointer" }}>
            {testing ? "테스트 중..." : "🔌 연결 테스트"}
          </button>
          <button onClick={handleSave} style={{ flex:2, padding:"0.65rem", borderRadius:10, border:"none", background:`linear-gradient(135deg,${C.accent},#0099cc)`, color:C.bg, fontSize:"0.82rem", fontWeight:800, cursor:"pointer" }}>
            ✅ 저장하고 시작
          </button>
        </div>
        {testMsg && (
          <div style={{ marginTop:8, padding:"0.5rem 0.7rem", borderRadius:6, background:C.surface, border:`1px solid ${C.border}`, fontSize:"0.72rem", color:testMsg.startsWith("✅")?C.accent2:testMsg.startsWith("⚠️")?C.warn:C.danger }}>
            {testMsg}
          </div>
        )}
      </div>
    </div>
  );
}

// ── 감성 미터 ──
function SentiMeter({ score }) {
  const color = score > 20 ? C.accent2 : score < -20 ? C.danger : C.gold;
  const label = score > 40?"매우 긍정":score > 10?"긍정":score < -40?"매우 부정":score < -10?"부정":"중립";
  return (
    <div style={{ marginBottom:"0.8rem" }}>
      <div style={{ display:"flex", justifyContent:"space-between", marginBottom:5, fontSize:"0.65rem" }}>
        <span style={{ color:C.text3 }}>뉴스 감성 지수</span>
        <span style={{ fontWeight:800, color }}>{score>0?"+":""}{score} · {label}</span>
      </div>
      <div style={{ position:"relative", height:10, background:C.surface, borderRadius:20, overflow:"hidden", border:`1px solid ${C.border}` }}>
        <div style={{ position:"absolute", left:"50%", top:0, bottom:0, width:1, background:C.border, zIndex:2 }}/>
        <div style={{
          position:"absolute",
          left: score >= 0 ? "50%" : `${((score+100)/200)*100}%`,
          width:`${Math.abs(score)/2}%`,
          top:0, bottom:0, background:color, borderRadius:20, transition:"width 1s ease",
        }}/>
      </div>
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:"0.55rem", color:C.text3, marginTop:3 }}>
        <span>-100 극악재</span><span>0 중립</span><span>+100 극호재</span>
      </div>
    </div>
  );
}

// ── 뉴스 카드 ──
function NewsCard({ item, idx }) {
  const [open, setOpen] = useState(false);
  const sentColor = item.sentiment==="호재"?C.accent2:item.sentiment==="악재"?C.danger:C.gold;
  return (
    <div style={{ background:C.surface, border:`1px solid ${C.border}`, borderRadius:10, padding:"0.9rem", marginBottom:"0.65rem", borderLeft:`3px solid ${sentColor}` }}>
      <div style={{ fontSize:"0.82rem", fontWeight:600, lineHeight:1.55, marginBottom:6, color:C.text }}>{item.title}</div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", alignItems:"center", marginBottom:6 }}>
        <span style={{ padding:"2px 8px", borderRadius:20, fontSize:"0.6rem", fontWeight:800, background:`${sentColor}18`, color:sentColor, border:`1px solid ${sentColor}40` }}>
          {item.sentiment==="호재"?"▲":item.sentiment==="악재"?"▼":"◆"} {item.sentiment}
        </span>
        <span style={{ fontSize:"0.6rem", color:C.text3 }}>{item.source}</span>
        <span style={{ fontSize:"0.6rem", fontWeight:700, color:item.impact==="상"?C.danger:item.impact==="중"?C.gold:C.text3 }}>영향 {item.impact}</span>
      </div>
      <div style={{ fontSize:"0.76rem", color:C.text2, lineHeight:1.75 }}>
        {open ? item.summary : item.summary?.slice(0, 90) + (item.summary?.length > 90 ? "…" : "")}
      </div>
      {item.summary?.length > 90 && (
        <button onClick={() => setOpen(!open)} style={{ background:"none", border:"none", color:C.accent, fontSize:"0.65rem", cursor:"pointer", padding:"2px 0", marginTop:2 }}>
          {open ? "접기 ▲" : "더보기 ▼"}
        </button>
      )}
      {item.coachComment && (
        <div style={{ marginTop:8, padding:"0.45rem 0.7rem", background:`rgba(0,200,240,0.05)`, borderRadius:6, border:`1px solid ${C.accent}20`, fontSize:"0.7rem", color:C.accent, lineHeight:1.65 }}>
          🤖 {item.coachComment}
        </div>
      )}
    </div>
  );
}

// ── 코치 채팅 ──
function CoachChat({ messages, loading }) {
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior:"smooth" }); }, [messages, loading]);
  return (
    <div style={{ flex:1, overflowY:"auto", padding:"0.8rem", display:"flex", flexDirection:"column", gap:8 }}>
      {messages.map((m, i) => (
        <div key={i} style={{ display:"flex", gap:7, flexDirection:m.role==="coach"?"row":"row-reverse" }}>
          <div style={{ width:26, height:26, borderRadius:"50%", flexShrink:0, background:m.role==="coach"?`linear-gradient(135deg,${C.accent},${C.accent2})`:C.surface, border:m.role==="user"?`1px solid ${C.border}`:"none", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.72rem" }}>
            {m.role==="coach"?"🤖":"👤"}
          </div>
          <div style={{ maxWidth:"83%", padding:"0.6rem 0.8rem", borderRadius:m.role==="coach"?"4px 12px 12px 12px":"12px 4px 12px 12px", background:m.role==="coach"?C.surface:`rgba(0,200,240,0.07)`, border:`1px solid ${m.role==="coach"?C.border:"rgba(0,200,240,0.2)"}`, fontSize:"0.74rem", lineHeight:1.8, color:C.text, whiteSpace:"pre-wrap" }}>
            {m.tag && (
              <div style={{ fontSize:"0.58rem", color:m.tag==="warn"?C.warn:m.tag==="good"?C.accent2:C.accent, letterSpacing:1, marginBottom:3 }}>
                {m.tag==="warn"?"⚠️ 주의":m.tag==="good"?"✅ 좋아요!":"💡 코치"}
              </div>
            )}
            {m.content}
          </div>
        </div>
      ))}
      {loading && (
        <div style={{ display:"flex", gap:7 }}>
          <div style={{ width:26, height:26, borderRadius:"50%", background:`linear-gradient(135deg,${C.accent},${C.accent2})`, display:"flex", alignItems:"center", justifyContent:"center", fontSize:"0.72rem" }}>🤖</div>
          <div style={{ display:"flex", gap:3, padding:"0.55rem 0.8rem", background:C.surface, borderRadius:"4px 12px 12px 12px", border:`1px solid ${C.border}`, alignItems:"center" }}>
            {[0,1,2].map(i => <div key={i} style={{ width:5, height:5, borderRadius:"50%", background:C.accent, animation:`pulse ${1.1+i*0.18}s infinite` }}/>)}
          </div>
        </div>
      )}
      <div ref={endRef}/>
    </div>
  );
}

// ══════════════════════════════════
//  메인 (나침반 탭)
// ══════════════════════════════════
export default function CompassPage() {
  const [apiConfig, setApiConfig] = useState({ clientId:"", clientSecret:"", mode:"claude" });
  const [showSetup, setShowSetup] = useState(false);
  const [marketFilter, setMarketFilter] = useState("ALL");
  const [selectedStock, setSelectedStock] = useState("삼성전자");
  const [activeTab, setActiveTab] = useState("news");
  const [subView, setSubView] = useState("list"); // list | detail

  const [newsItems, setNewsItems]   = useState([]);
  const [newsLoading, setNewsLoading] = useState(false);
  const [sentiScore, setSentiScore] = useState(null);
  const [sentiSummary, setSentiSummary] = useState("");
  const [newsSource, setNewsSource] = useState("");
  const [newsError, setNewsError]   = useState("");

  const [cash, setCash] = useState(INITIAL_CASH);
  const [holdings, setHoldings] = useState({});
  const [prices, setPrices] = useState(() => Object.fromEntries(Object.entries(STOCKS).map(([n,s]) => [n, s.price])));
  const [orderType, setOrderType] = useState("buy");
  const [qty, setQty] = useState(1);
  const [tradeHistory, setTradeHistory] = useState([]);

  const [coachMsgs, setCoachMsgs] = useState([
    { role:"coach", tag:"tip", content:"안녕하세요! AI 투자 코치입니다 🎯\n\n종목을 선택하고 뉴스 분석을 시작해보세요.\n\n⚙️ API 설정에서 Claude API 키를 등록하면\nAI 기능을 사용할 수 있습니다." }
  ]);
  const [coachLoading, setCoachLoading] = useState(false);
  const [showCoach, setShowCoach] = useState(false);

  const addCoach = (content, tag="tip") => setCoachMsgs(p => [...p, { role:"coach", tag, content }]);
  const addUser  = (content)            => setCoachMsgs(p => [...p, { role:"user", content }]);

  // 가격 변동: 4초마다 소폭 랜덤 + 30초마다 실제 API 갱신 (부드러운 전환)
  const smoothRef = useRef({});
  useEffect(() => {
    // 실제 가격을 10단계로 나눠 부드럽게 전환
    function smoothTransition(targets) {
      const steps = 10;
      let step = 0;
      const id = setInterval(() => {
        step++;
        setPrices(prev => {
          const next = { ...prev };
          Object.entries(targets).forEach(([n, target]) => {
            const cur = prev[n] ?? target;
            // 현재가와 목표가 차이가 5% 이하면 부드럽게, 초과면 더 빠르게
            const ratio = Math.abs(target - cur) / cur;
            const speed = ratio > 0.05 ? 0.3 : 0.1;
            next[n] = cur + (target - cur) * speed;
          });
          return next;
        });
        if (step >= steps) clearInterval(id);
      }, 1000);
      smoothRef.current[Date.now()] = id;
    }

    // 초기 실제 가격 로딩 (부드럽게)
    fetchRealPrices().then(real => {
      if (Object.keys(real).length > 0) smoothTransition(real);
    });

    // 4초마다 소폭 랜덤 변동
    const tickId = setInterval(() => {
      setPrices(prev => {
        const next = { ...prev };
        Object.keys(STOCKS).forEach(n => {
          next[n] = Math.max(next[n] * (1 + (Math.random()-0.495)*0.007), 0.01);
        });
        return next;
      });
    }, 4000);

    // 30초마다 실제 API 갱신 (부드럽게)
    const apiId = setInterval(async () => {
      const real = await fetchRealPrices();
      if (Object.keys(real).length > 0) smoothTransition(real);
    }, 30000);

    return () => {
      clearInterval(tickId);
      clearInterval(apiId);
      Object.values(smoothRef.current).forEach(id => clearInterval(id));
    };
  }, []);

  // 종목 변경 → 뉴스
  useEffect(() => { fetchNews(selectedStock); }, [selectedStock]);

  // ── 뉴스 수집 ──
  async function fetchNews(stockName) {
    setNewsLoading(true); setNewsError(""); setNewsItems([]); setSentiScore(null); setSentiSummary("");
    const s = STOCKS[stockName];
    try {
      let rawNews = [];
      let sourceLabel = "";

      if (apiConfig.mode === "naver" && apiConfig.clientId && apiConfig.clientSecret) {
        try {
          const items = await fetchNaverNews(apiConfig.clientId, apiConfig.clientSecret, s.kw, 7);
          rawNews = items.map(it => ({
            title:   stripHtml(it.title),
            summary: stripHtml(it.description),
            pubDate: it.pubDate?.slice(0,16) || "",
            source:  "네이버뉴스",
            link:    it.link,
          }));
          sourceLabel = "네이버 공식 API";
        } catch {}
      }

      const newsContext = rawNews.length > 0
        ? `다음은 네이버 API로 수집된 실제 뉴스입니다:\n${rawNews.map((n,i)=>`${i+1}. [${n.title}] ${n.summary}`).join("\n")}`
        : `웹 검색으로 "${s.kw}" 관련 최신 뉴스를 찾아주세요.`;

      if (rawNews.length === 0) sourceLabel = "Claude 웹서치";

      const prompt = `당신은 주식 뉴스 분석 AI 코치입니다.
${newsContext}

위 정보를 바탕으로 ${rawNews.length===0?"웹 검색 후 ":""}아래 JSON 형식으로만 응답하세요:
{
  "sentiScore": 35,
  "sentiSummary": "전반적 감성 요약 2문장",
  "coachOverall": "AI 코치 종합 코멘트 60자. 이모지 포함.",
  "news": [
    {"title":"뉴스 제목","source":"언론사","pubDate":"날짜","sentiment":"호재","impact":"상","summary":"초보자용 요약 100자","coachComment":"투자 영향 한줄 40자"}
  ]
}
규칙: sentiment는 호재/악재/중립, impact는 상/중/하, sentiScore는 -100~+100, news는 5~7개.`;

      const raw = await callClaude(prompt, rawNews.length === 0);
      if (!raw) {
        setNewsError("Claude API 키가 없습니다. ⚙️ API 설정에서 키를 입력해주세요.");
        setNewsLoading(false);
        return;
      }
      const matched = raw.match(/\{[\s\S]*\}/);
      if (!matched) throw new Error("JSON 파싱 실패");
      const result = JSON.parse(matched[0]);

      const merged = (result.news || []).map((aiItem, i) => ({
        ...aiItem,
        title:   rawNews[i]?.title   || aiItem.title,
        source:  rawNews[i]?.source  || aiItem.source,
        pubDate: rawNews[i]?.pubDate || aiItem.pubDate,
        link:    rawNews[i]?.link,
      }));

      setSentiScore(result.sentiScore ?? 0);
      setSentiSummary(result.sentiSummary ?? "");
      setNewsItems(merged);
      setNewsSource(sourceLabel);

      addUser(`${stockName} 뉴스 분석 요청`);
      addCoach(result.coachOverall || `${stockName} 분석 완료!`,
        result.sentiScore > 20 ? "good" : result.sentiScore < -20 ? "warn" : "tip");
    } catch (e) {
      setNewsError(`뉴스 수집 오류: ${e.message}`);
    }
    setNewsLoading(false);
  }

  // ── 매수/매도 ──
  async function executeTrade() {
    const name = selectedStock;
    const price = prices[name];
    const total = price * qty;
    if (orderType === "buy") {
      if (total > cash) { addCoach("💰 현금이 부족합니다. 수량을 줄여보세요.", "warn"); return; }
      setCash(c => c - total);
      setHoldings(prev => {
        const h = prev[name];
        if (h) { const nq=h.qty+qty; return {...prev,[name]:{qty:nq,avgPrice:(h.avgPrice*h.qty+price*qty)/nq}}; }
        return {...prev,[name]:{qty,avgPrice:price}};
      });
      setTradeHistory(p => [{ type:"buy",name,qty,price,total,time:new Date().toLocaleTimeString("ko-KR") },...p]);
      setCoachLoading(true); addUser(`${name} ${qty}주 매수`);
      try {
        const sc = sentiScore ?? 0;
        const msg = await callClaude(`주식 초보자가 ${name} ${qty}주 매수. 뉴스감성: ${sc}. 50자 이내 격려+조언. 이모지 포함.`);
        addCoach(msg || `${name} ${qty}주 매수 완료! 👍`, sc > 0 ? "good" : "warn");
      } catch { addCoach(`${name} ${qty}주 매수 완료! 👍`, "good"); }
      setCoachLoading(false);
    } else {
      const h = holdings[name];
      if (!h || h.qty < qty) { addCoach("보유 수량이 부족합니다!", "warn"); return; }
      const pnl = (price - h.avgPrice) * qty;
      setCash(c => c + total);
      setHoldings(prev => {
        const nq = prev[name].qty - qty;
        if (nq === 0) { const next={...prev}; delete next[name]; return next; }
        return {...prev,[name]:{...prev[name],qty:nq}};
      });
      setTradeHistory(p => [{ type:"sell",name,qty,price,total,pnl,time:new Date().toLocaleTimeString("ko-KR") },...p]);
      setCoachLoading(true); addUser(`${name} ${qty}주 매도`);
      try {
        const msg = await callClaude(`주식 초보자가 ${name} ${qty}주 매도. 손익 ${pnl>=0?"+":""}${fmt(Math.round(pnl))}원. 50자 이내 조언. 이모지 포함.`);
        addCoach(msg || `매도 완료. 손익: ${pnl>=0?"+":""}${fmt(Math.round(pnl))}원`, pnl >= 0 ? "good" : "tip");
      } catch { addCoach(`매도 완료. 손익: ${pnl>=0?"+":""}${fmt(Math.round(pnl))}원`, pnl>=0?"good":"tip"); }
      setCoachLoading(false);
    }
  }

  const totalEval = cash + Object.entries(holdings).reduce((s,[n,h]) => s+h.qty*prices[n], 0);
  const totalPnl  = totalEval - INITIAL_CASH;
  const selStock  = STOCKS[selectedStock];
  const selPrice  = prices[selectedStock];
  const selHeld   = holdings[selectedStock];
  const hoiN = newsItems.filter(n=>n.sentiment==="호재").length;
  const akN  = newsItems.filter(n=>n.sentiment==="악재").length;
  const junN = newsItems.filter(n=>n.sentiment==="중립").length;

  const filteredStocks = Object.entries(STOCKS).filter(([,s]) =>
    marketFilter === "ALL" || s.market === marketFilter
  );

  return (
    <>
      {/* API 설정 모달 */}
      {showSetup && (
        <ApiSetupModal
          current={apiConfig}
          onSave={cfg => { setApiConfig(cfg); _apiConfig = cfg; setShowSetup(false); }}
          onClose={() => setShowSetup(false)}
        />
      )}

      {/* AI 코치 오버레이 (모바일) */}
      {showCoach && (
        <div style={{ position:"fixed", inset:0, zIndex:300, background:C.bg2, display:"flex", flexDirection:"column" }}>
          <div style={{ padding:"12px 16px", borderBottom:`1px solid ${C.border}`, display:"flex", alignItems:"center", gap:10, flexShrink:0 }}>
            <button onClick={() => setShowCoach(false)} style={{ background:"transparent", color:C.accent, fontSize:14, fontWeight:600, border:`1px solid ${C.border}`, borderRadius:8, padding:"6px 12px", cursor:"pointer" }}>← 닫기</button>
            <span style={{ fontSize:13, fontWeight:700, color:C.text }}>🤖 AI 투자 코치</span>
          </div>
          <CoachChat messages={coachMsgs} loading={coachLoading}/>
          <div style={{ padding:"8px 12px", borderTop:`1px solid ${C.border}`, display:"flex", flexWrap:"wrap", gap:6 }}>
            {["뉴스 요약","지금 사도 돼?","분산투자 방법","손절이란?"].map(q => (
              <button key={q} onClick={async () => {
                addUser(q); setCoachLoading(true);
                try {
                  const ctx = `종목: ${selectedStock}, 감성점수: ${sentiScore ?? "분석전"}.`;
                  const msg = await callClaude(`${ctx} 초보자가 "${q}" 질문. 70자 내외 친근하게. 이모지 포함.`);
                  addCoach(msg || "잠시 후 다시 시도해주세요.", "tip");
                } catch { addCoach("잠시 후 다시 시도해주세요."); }
                setCoachLoading(false);
              }} style={{ padding:"6px 12px", borderRadius:20, border:`1px solid ${C.border}`, background:C.surface, color:C.text2, fontSize:11, cursor:"pointer" }}>
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* 헤더 */}
      <div style={{ padding:"10px 16px", borderBottom:`1px solid ${C.border}`, display:"flex", alignItems:"center", justifyContent:"space-between", flexShrink:0 }}>
        <div>
          <div style={{ fontSize:13, fontWeight:800, color:C.text }}>💰 {fmt(Math.round(cash))}원</div>
          <div style={{ fontSize:11, color:totalPnl>=0?C.accent2:C.danger }}>총평가 {fmt(Math.round(totalEval))} · {totalPnl>=0?"+":""}{fmt(Math.round(totalPnl))}</div>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button onClick={() => setShowCoach(true)} style={{ padding:"6px 12px", borderRadius:8, border:`1px solid ${C.border}`, background:C.surface, color:C.accent, fontSize:12, cursor:"pointer" }}>🤖 코치</button>
          <button onClick={() => setShowSetup(true)} style={{ padding:"6px 12px", borderRadius:8, border:`1px solid ${C.border}`, background:C.surface, color:C.text2, fontSize:12, cursor:"pointer" }}>⚙️</button>
        </div>
      </div>

      {/* 시장 필터 */}
      <div style={{ padding:"8px 16px 4px", display:"flex", gap:6, overflowX:"auto" }}>
        {Object.entries(MARKET_FILTER).map(([key, label]) => (
          <button key={key} onClick={() => setMarketFilter(key)} style={{
            padding:"5px 12px", borderRadius:20, border:`1px solid ${marketFilter===key?C.accent:C.border}`,
            background:marketFilter===key?"rgba(0,200,240,0.15)":"transparent",
            color:marketFilter===key?C.accent:C.text2, fontSize:11, fontWeight:600, whiteSpace:"nowrap", cursor:"pointer", flexShrink:0,
          }}>{label}</button>
        ))}
      </div>

      {/* 종목 리스트 */}
      <div className="card" style={{ padding:0 }}>
        {filteredStocks.map(([name, s]) => {
          const cur = prices[name];
          const isUp = cur >= s.price;
          const chg = ((cur-s.price)/s.price*100).toFixed(2);
          return (
            <div key={name} className="stock-card" style={{ borderLeft:`3px solid ${selectedStock===name?C.accent:"transparent"}`, background:selectedStock===name?"rgba(0,200,240,0.05)":"transparent" }}
              onClick={() => { setSelectedStock(name); setSubView("detail"); setActiveTab("news"); }}>
              <div style={{ flex:1 }}>
                <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                  <div style={{ fontWeight:700, fontSize:14, color:C.text }}>{name}</div>
                  <span style={{ fontSize:10, color:C.text3 }}>{s.sector}</span>
                </div>
                <div style={{ fontSize:11, color:C.text3 }}>{s.ticker}</div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontWeight:700, fontSize:13 }}>
                  {s.market==="US"?"$"+cur.toFixed(1):fmt(Math.round(cur))}
                </div>
                <div style={{ fontSize:11, color:isUp?C.accent2:C.danger }}>
                  {isUp?"▲":"▼"}{Math.abs(chg)}%
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* 종목 상세 (선택 시) */}
      {subView === "detail" && (
        <div style={{ marginTop:0 }}>
          {/* 상세 헤더 */}
          <div style={{ padding:"10px 16px", display:"flex", alignItems:"center", gap:10, borderTop:`1px solid ${C.border}` }}>
            <button onClick={() => setSubView("list")} style={{ background:"transparent", color:C.accent, fontSize:12, fontWeight:600, border:`1px solid ${C.border}`, borderRadius:8, padding:"5px 10px", cursor:"pointer" }}>← 목록</button>
            <div style={{ flex:1 }}>
              <span style={{ fontWeight:800, fontSize:16 }}>{selectedStock}</span>
              <span style={{ fontSize:11, color:C.text3, marginLeft:8 }}>{selStock?.sector}</span>
            </div>
            <div style={{ textAlign:"right" }}>
              <div style={{ fontWeight:800, fontSize:16 }}>
                {selStock?.market==="US"?"$"+selPrice.toFixed(2):fmt(Math.round(selPrice))}
              </div>
              <div style={{ fontSize:11, color:selPrice>=(selStock?.price||1)?C.accent2:C.danger }}>
                {selPrice>=(selStock?.price||1)?"▲":"▼"} {Math.abs(((selPrice-(selStock?.price||1))/(selStock?.price||1)*100)).toFixed(2)}%
              </div>
            </div>
          </div>

          {/* 세그먼트 탭 */}
          <div style={{ padding:"0 16px 8px" }}>
            <div className="seg-tabs">
              {[["news","📰 뉴스"],["trade","💹 주문"],["portfolio","💼 포트폴리오"],["history","📋 거래내역"]].map(([k,l]) => (
                <button key={k} className={`seg-tab${activeTab===k?" active":""}`} onClick={() => setActiveTab(k)}>{l}</button>
              ))}
            </div>
          </div>

          {/* 뉴스 탭 */}
          {activeTab === "news" && (
            <div>
              <div style={{ padding:"4px 16px 8px" }}>
                <button className="btn btn-primary" style={{ width:"100%" }} onClick={() => fetchNews(selectedStock)} disabled={newsLoading}>
                  {newsLoading ? "🔍 분석 중..." : `🔍 ${selectedStock} 뉴스 분석`}
                </button>
              </div>
              {newsError && (
                <div style={{ margin:"0 16px 8px", padding:"12px 14px", borderRadius:10, background:"rgba(255,68,85,0.1)", border:`1px solid rgba(255,68,85,0.3)`, fontSize:13, color:C.danger }}>{newsError}</div>
              )}
              {sentiScore !== null && (
                <div className="card">
                  <div style={{ fontSize:12, fontWeight:700, color:C.text, marginBottom:10 }}>📊 {selectedStock} AI 감성 분석</div>
                  <SentiMeter score={sentiScore}/>
                  <div style={{ display:"flex", gap:6, marginBottom:8 }}>
                    {[["호재",hoiN,C.accent2],["중립",junN,C.gold],["악재",akN,C.danger]].map(([l,c,col]) => (
                      <div key={l} style={{ flex:1, background:`${col}10`, border:`1px solid ${col}30`, borderRadius:8, padding:"6px", textAlign:"center" }}>
                        <div style={{ fontSize:16, fontWeight:800, color:col }}>{c}</div>
                        <div style={{ fontSize:10, color:col }}>{l}</div>
                      </div>
                    ))}
                  </div>
                  {sentiSummary && (
                    <div style={{ fontSize:12, color:C.text2, lineHeight:1.75, padding:"8px 10px", background:`rgba(0,200,240,0.04)`, borderRadius:7, border:`1px solid ${C.accent}15` }}>
                      📊 {sentiSummary}
                    </div>
                  )}
                </div>
              )}
              {newsItems.length > 0 && (
                <div style={{ padding:"0 0 8px" }}>
                  <div className="section-header">최신 뉴스 {newsItems.length}건</div>
                  <div style={{ padding:"0 16px" }}>
                    {newsItems.map((item, i) => <NewsCard key={i} item={item} idx={i}/>)}
                  </div>
                </div>
              )}
              {!newsLoading && !newsError && newsItems.length === 0 && (
                <div style={{ textAlign:"center", padding:"2rem 1rem", color:C.text2 }}>
                  <div style={{ fontSize:36, marginBottom:12 }}>📰</div>
                  <div>위 버튼을 눌러 뉴스를 분석해보세요</div>
                </div>
              )}
            </div>
          )}

          {/* 주문 탭 */}
          {activeTab === "trade" && (
            <div>
              <div className="card">
                <div style={{ display:"flex", borderRadius:8, overflow:"hidden", border:`1px solid ${C.border}`, marginBottom:12 }}>
                  <button onClick={() => setOrderType("buy")} style={{ flex:1, padding:"10px", border:"none", cursor:"pointer", background:orderType==="buy"?C.accent2:"transparent", color:orderType==="buy"?C.bg:C.text2, fontWeight:800, fontSize:13 }}>📈 매수</button>
                  <button onClick={() => setOrderType("sell")} style={{ flex:1, padding:"10px", border:"none", cursor:"pointer", background:orderType==="sell"?C.danger:"transparent", color:orderType==="sell"?C.bg:C.text2, fontWeight:800, fontSize:13 }}>📉 매도</button>
                </div>
                <div style={{ display:"flex", gap:8, alignItems:"center", marginBottom:12 }}>
                  <button onClick={() => setQty(q=>Math.max(1,q-1))} style={{ width:36, height:36, borderRadius:8, border:`1px solid ${C.border}`, background:C.bg, color:C.text, fontSize:18, cursor:"pointer" }}>−</button>
                  <input type="number" value={qty} min={1} onChange={e => setQty(Math.max(1,parseInt(e.target.value)||1))} style={{ flex:1, background:C.bg2, border:`1px solid ${C.border}`, borderRadius:8, color:C.text, padding:"8px", fontSize:16, textAlign:"center", outline:"none" }}/>
                  <button onClick={() => setQty(q=>q+1)} style={{ width:36, height:36, borderRadius:8, border:`1px solid ${C.border}`, background:C.bg, color:C.text, fontSize:18, cursor:"pointer" }}>+</button>
                  <span style={{ fontSize:12, color:C.text3 }}>주</span>
                </div>
                {[
                  ["주문금액", `₩${fmt(Math.round(selPrice*qty))}`, C.text],
                  orderType==="buy" ? ["잔여현금", `₩${fmt(Math.round(cash-selPrice*qty))}`, selPrice*qty>cash?C.danger:C.text2] : null,
                  selHeld ? ["보유수량", `${selHeld.qty}주 (평균 ${fmt(Math.round(selHeld.avgPrice))})`, C.text2] : null,
                ].filter(Boolean).map(([l,v,c]) => (
                  <div key={l} style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:C.text2, marginBottom:4 }}>
                    <span>{l}</span><span style={{ fontWeight:700, color:c }}>{v}</span>
                  </div>
                ))}
                {sentiScore !== null && orderType==="buy" && (
                  <div style={{ marginTop:8, padding:"8px 10px", borderRadius:8, fontSize:12, lineHeight:1.65, background:sentiScore<-30?`${C.danger}10`:`${C.accent2}10`, border:`1px solid ${sentiScore<-30?C.danger:C.accent2}30`, color:sentiScore<-30?C.danger:C.accent2 }}>
                    {sentiScore < -30 ? `⚠️ 뉴스 감성 부정 (${sentiScore}). 분할매수 고려.` : `✅ 뉴스 감성 긍정 (${sentiScore>0?"+":""}${sentiScore}).`}
                  </div>
                )}
                <button onClick={executeTrade} style={{ width:"100%", padding:"12px", borderRadius:10, border:"none", marginTop:12, background:orderType==="buy"?`linear-gradient(135deg,${C.accent2},#00a055)`:`linear-gradient(135deg,${C.danger},#bb1530)`, color:C.bg, fontSize:14, fontWeight:800, cursor:"pointer" }}>
                  {orderType==="buy" ? `📈 ${selectedStock} ${qty}주 매수` : `📉 ${selectedStock} ${qty}주 매도`}
                </button>
              </div>
              <div style={{ margin:"0 16px 8px", padding:"10px 12px", background:"rgba(255,140,66,0.06)", border:`1px solid rgba(255,140,66,0.25)`, borderRadius:8, fontSize:11, color:C.warn }}>
                ⚠️ 모의투자 시뮬레이션입니다. 실제 투자가 아닙니다.
              </div>
            </div>
          )}

          {/* 포트폴리오 탭 */}
          {activeTab === "portfolio" && (
            <div>
              <div className="section-header">보유 종목</div>
              {Object.keys(holdings).length === 0 ? (
                <div style={{ textAlign:"center", padding:"2rem", color:C.text3 }}>
                  <div style={{ fontSize:32, marginBottom:8 }}>📭</div>보유 종목 없음
                </div>
              ) : Object.entries(holdings).map(([name, h]) => {
                const cur = prices[name]; const pnl=(cur-h.avgPrice)*h.qty;
                return (
                  <div key={name} className="card" style={{ borderLeft:`3px solid ${pnl>=0?C.accent2:C.danger}` }}>
                    <div style={{ display:"flex", justifyContent:"space-between" }}>
                      <div>
                        <div style={{ fontWeight:700, fontSize:14 }}>{name}</div>
                        <div style={{ fontSize:11, color:C.text3, marginTop:2 }}>{h.qty}주 · 평균 {fmt(Math.round(h.avgPrice))}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontWeight:700, fontSize:14 }}>₩{fmt(Math.round(cur*h.qty))}</div>
                        <div style={{ fontSize:11, color:pnl>=0?C.accent2:C.danger }}>{pnl>=0?"+":""}{fmt(Math.round(pnl))} ({((pnl/(h.avgPrice*h.qty))*100).toFixed(2)}%)</div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* 거래내역 탭 */}
          {activeTab === "history" && (
            <div>
              <div className="section-header">거래 내역</div>
              {tradeHistory.length === 0 ? (
                <div style={{ textAlign:"center", padding:"2rem", color:C.text3 }}>
                  <div style={{ fontSize:32, marginBottom:8 }}>📋</div>거래 내역 없음
                </div>
              ) : tradeHistory.map((t, i) => (
                <div key={i} style={{ padding:"12px 16px", borderBottom:`1px solid ${C.border}`, display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <div>
                    <span style={{ display:"inline-block", padding:"1px 6px", borderRadius:4, fontSize:10, fontWeight:800, background:t.type==="buy"?`${C.accent2}20`:`${C.danger}20`, color:t.type==="buy"?C.accent2:C.danger, marginRight:5 }}>
                      {t.type==="buy"?"매수":"매도"}
                    </span>
                    <span style={{ fontSize:13, fontWeight:600 }}>{t.name}</span>
                    <div style={{ fontSize:11, color:C.text3, marginTop:2 }}>{t.qty}주 · {fmt(Math.round(t.price))} · {t.time}</div>
                  </div>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontSize:13, fontWeight:700 }}>₩{fmt(Math.round(t.total))}</div>
                    {t.pnl !== undefined && <div style={{ fontSize:11, color:t.pnl>=0?C.accent2:C.danger }}>{t.pnl>=0?"+":""}{fmt(Math.round(t.pnl))}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
