"use client";
import { useState, useEffect, useRef } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const STOCKS = {
  "삼성전자":  { ticker:"005930", market:"KR",     price:74200,  change:+1.3, sector:"반도체",    icon:"🔵" },
  "SK하이닉스":{ ticker:"000660", market:"KR",     price:198500, change:-0.8, sector:"반도체",    icon:"🟢" },
  "카카오":    { ticker:"035720", market:"KR",     price:41800,  change:+2.1, sector:"IT플랫폼",  icon:"🟡" },
  "현대차":    { ticker:"005380", market:"KR",     price:217000, change:-1.2, sector:"자동차",    icon:"🔴" },
  "NVIDIA":   { ticker:"NVDA",   market:"US",     price:118.4,  change:+3.5, sector:"AI반도체",  icon:"🟩" },
  "APPLE":    { ticker:"AAPL",   market:"US",     price:221.3,  change:+0.4, sector:"빅테크",    icon:"⬜" },
  "TESLA":    { ticker:"TSLA",   market:"US",     price:248.7,  change:-2.3, sector:"전기차",    icon:"🔺" },
  "QQQ":      { ticker:"QQQ",    market:"ETF",    price:441.3,  change:+0.9, sector:"나스닥ETF", icon:"📊" },
  "KODEX200": { ticker:"069500", market:"ETF",    price:37850,  change:+0.3, sector:"코스피ETF", icon:"📉" },
  "비트코인":  { ticker:"BTC",   market:"CRYPTO", price:87432,  change:+5.2, sector:"암호화폐",  icon:"₿" },
};

const MARKETS = ["전체", "KR", "US", "ETF", "CRYPTO"];
const MARKET_LABELS = { "전체":"전체", "KR":"🇰🇷 한국", "US":"🇺🇸 미국", "ETF":"📊 ETF", "CRYPTO":"₿ 코인" };

const fmt = n => n?.toLocaleString("ko-KR") ?? "—";
const fmtPx = (n, m) => m === "US" ? `$${n.toLocaleString("en-US", {minimumFractionDigits:1})}` : m === "CRYPTO" ? `$${n.toLocaleString("en-US")}` : `₩${fmt(n)}`;

async function callClaude(prompt) {
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": sessionStorage.getItem("claude_api_key") || "",
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 800,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "";
  } catch {
    return "";
  }
}

export default function CompassPage() {
  const [market, setMarket] = useState("전체");
  const [selected, setSelected] = useState(null);
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);
  const [apiKey, setApiKey] = useState("");
  const [showApiModal, setShowApiModal] = useState(false);

  const filtered = Object.entries(STOCKS).filter(([, s]) =>
    market === "전체" || s.market === market
  );

  async function analyze(name) {
    const s = STOCKS[name];
    if (!sessionStorage.getItem("claude_api_key")) {
      setShowApiModal(true);
      return;
    }
    setSelected(name);
    setAnalysis("");
    setLoading(true);
    const prompt = `${name}(${s.ticker}) 주식을 투자 초보자에게 분석해줘.
다음 형식으로 답해 (짧고 명확하게):
⭐ 투자 점수: X/100
📊 현재 상황: (2문장)
⚠️ 주요 리스크: (2가지)
✅ 체크리스트: (3가지)
💡 초보자 팁: (1문장)`;
    const res = await callClaude(prompt);
    setAnalysis(res || "API 키를 확인해 주세요. Claude console에서 발급 가능합니다.");
    setLoading(false);
  }

  function saveApiKey() {
    sessionStorage.setItem("claude_api_key", apiKey);
    setShowApiModal(false);
  }

  // 티커 데이터
  const tickerItems = Object.entries(STOCKS).map(([name, s]) => (
    <span key={name} className="ticker-item">
      <span>{name}</span>
      <span style={{ color: s.change >= 0 ? C.accent2 : C.danger }}>
        {s.change >= 0 ? "▲" : "▼"} {Math.abs(s.change)}%
      </span>
    </span>
  ));

  return (
    <>
      {/* 티커 바 */}
      <div className="ticker-wrap">
        <div className="ticker-track">
          {tickerItems}{tickerItems}
        </div>
      </div>

      {/* 시장 필터 탭 */}
      <div style={{ padding:"12px 16px 4px", display:"flex", gap:6, overflowX:"auto" }}>
        {MARKETS.map(m => (
          <button
            key={m}
            onClick={() => setMarket(m)}
            style={{
              padding:"6px 14px",
              borderRadius:20,
              border:`1px solid ${market===m ? C.accent : C.border}`,
              background: market===m ? `rgba(0,200,240,0.15)` : "transparent",
              color: market===m ? C.accent : C.text2,
              fontSize:12,
              fontWeight:600,
              whiteSpace:"nowrap",
              cursor:"pointer",
              transition:"all 0.2s",
            }}
          >
            {MARKET_LABELS[m]}
          </button>
        ))}
      </div>

      {/* 종목 리스트 */}
      <div style={{ padding:"8px 0" }}>
        <div className="section-header">종목 선택 → AI 분석</div>
        <div className="card" style={{ padding:0 }}>
          {filtered.map(([name, s]) => (
            <div key={name} className="stock-card" onClick={() => analyze(name)}>
              <div className="stock-icon" style={{ background: s.change>=0 ? "rgba(0,232,160,0.1)" : "rgba(255,68,85,0.1)" }}>
                {s.icon}
              </div>
              <div style={{ flex:1, minWidth:0 }}>
                <div style={{ fontWeight:700, fontSize:14, color:C.text }}>{name}</div>
                <div style={{ fontSize:11, color:C.text3 }}>{s.sector} · {s.ticker}</div>
              </div>
              <div style={{ textAlign:"right" }}>
                <div style={{ fontWeight:700, fontSize:14, color:C.text }}>{fmtPx(s.price, s.market)}</div>
                <div style={{ fontSize:12, color: s.change>=0 ? C.accent2 : C.danger, fontWeight:600 }}>
                  {s.change>=0 ? "▲":"▼"} {Math.abs(s.change)}%
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* AI 분석 결과 */}
      {selected && (
        <div style={{ padding:"0 0 8px" }}>
          <div className="section-header">🤖 AI 분석 — {selected}</div>
          <div className="card">
            {loading ? (
              <div className="loading" style={{ color:C.text2, fontSize:13 }}>Claude AI 분석 중...</div>
            ) : (
              <div className="ai-box">{analysis}</div>
            )}
          </div>
        </div>
      )}

      {/* API 키 설정 모달 */}
      {showApiModal && (
        <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.85)", zIndex:999, display:"flex", alignItems:"center", justifyContent:"center", padding:16 }}>
          <div style={{ background:C.bg2, border:`1px solid ${C.border}`, borderRadius:16, padding:"1.4rem", width:"100%", maxWidth:400, boxShadow:`0 0 60px rgba(0,200,240,0.15)` }}>
            <h3 style={{ color:C.accent, fontSize:16, fontWeight:800, marginBottom:"1rem" }}>🔑 Claude API 키 설정</h3>
            <p style={{ color:C.text2, fontSize:12, marginBottom:"1rem", lineHeight:1.6 }}>
              AI 분석을 사용하려면 Claude API 키가 필요합니다.<br/>
              <a href="https://console.anthropic.com" target="_blank" rel="noopener noreferrer" style={{ color:C.accent }}>console.anthropic.com</a>에서 무료로 발급받으세요.
            </p>
            <input
              type="password"
              placeholder="sk-ant-..."
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              className="input-field"
              style={{ marginBottom:12 }}
            />
            <div style={{ display:"flex", gap:8 }}>
              <button className="btn btn-secondary" style={{ flex:1 }} onClick={() => setShowApiModal(false)}>취소</button>
              <button className="btn btn-primary" style={{ flex:1 }} onClick={saveApiKey}>저장</button>
            </div>
            <p style={{ color:C.text3, fontSize:11, marginTop:"0.8rem" }}>※ 키는 브라우저 세션에만 저장되며 외부로 전송되지 않습니다.</p>
          </div>
        </div>
      )}
    </>
  );
}
