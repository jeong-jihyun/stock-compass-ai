"use client";
import { useState, useEffect, useRef, useCallback } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const INITIAL_CASH = 10_000_000;
const fmt = n => n?.toLocaleString("ko-KR") ?? "—";

const STOCKS = {
  "삼성전자":  { ticker:"005930", market:"KR",     basePrice:74200,  sector:"반도체",    icon:"🔵", vol:0.012 },
  "SK하이닉스":{ ticker:"000660", market:"KR",     basePrice:198500, sector:"반도체",    icon:"🟢", vol:0.018 },
  "카카오":    { ticker:"035720", market:"KR",     basePrice:41800,  sector:"IT플랫폼",  icon:"🟡", vol:0.022 },
  "현대차":    { ticker:"005380", market:"KR",     basePrice:217000, sector:"자동차",    icon:"🔴", vol:0.014 },
  "NVIDIA":   { ticker:"NVDA",   market:"US",     basePrice:118.4,  sector:"AI반도체",  icon:"🟩", vol:0.025 },
  "APPLE":    { ticker:"AAPL",   market:"US",     basePrice:221.3,  sector:"빅테크",    icon:"⬜", vol:0.010 },
  "TESLA":    { ticker:"TSLA",   market:"US",     basePrice:248.7,  sector:"전기차",    icon:"🔺", vol:0.030 },
  "QQQ":      { ticker:"QQQ",    market:"ETF",    basePrice:441.3,  sector:"나스닥ETF", icon:"📊", vol:0.008 },
  "KODEX200": { ticker:"069500", market:"ETF",    basePrice:37850,  sector:"코스피ETF", icon:"📉", vol:0.009 },
  "비트코인":  { ticker:"BTC",   market:"CRYPTO", basePrice:87432,  sector:"암호화폐",  icon:"₿",  vol:0.040 },
};

function fmtPx(n, market) {
  if (market === "US" || market === "CRYPTO") return `$${Number(n).toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}`;
  return `₩${fmt(Math.round(n))}`;
}

function MiniChart({ history, color }) {
  if (!history || history.length < 2) return null;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min || 1;
  const W = 80, H = 32;
  const pts = history.map((v, i) => {
    const x = (i / (history.length - 1)) * W;
    const y = H - ((v - min) / range) * H;
    return `${x},${y}`;
  }).join(" ");
  return (
    <svg width={W} height={H} style={{ display:"block" }}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} />
    </svg>
  );
}

async function callClaude(prompt) {
  try {
    const key = sessionStorage.getItem("claude_api_key") || "";
    if (!key) return "";
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
        "anthropic-dangerous-direct-browser-access": "true",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 400,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "";
  } catch {
    return "";
  }
}

export default function SimulatorPage() {
  const [cash, setCash] = useState(INITIAL_CASH);
  const [portfolio, setPortfolio] = useState({});
  const [prices, setPrices] = useState(() =>
    Object.fromEntries(Object.entries(STOCKS).map(([k, v]) => [k, v.basePrice]))
  );
  const [histories, setHistories] = useState(() =>
    Object.fromEntries(Object.entries(STOCKS).map(([k, v]) => [k, [v.basePrice]]))
  );
  const [selected, setSelected] = useState("삼성전자");
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState("market"); // market | portfolio | coach
  const [chatLog, setChatLog] = useState([
    { from: "ai", msg: "안녕하세요! AI 투자 코치입니다. 궁금한 점을 질문해 주세요." }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const chatEndRef = useRef(null);

  // 4초마다 가격 변동
  useEffect(() => {
    const timer = setInterval(() => {
      setPrices(prev => {
        const next = { ...prev };
        Object.entries(STOCKS).forEach(([name, s]) => {
          const drift = (Math.random() - 0.49) * s.vol;
          next[name] = Math.max(prev[name] * (1 + drift), s.basePrice * 0.5);
        });
        return next;
      });
      setHistories(prev => {
        const next = { ...prev };
        Object.keys(STOCKS).forEach(name => {
          const arr = [...(prev[name] || [])];
          arr.push(prices[name] || STOCKS[name].basePrice);
          if (arr.length > 30) arr.shift();
          next[name] = arr;
        });
        return next;
      });
    }, 4000);
    return () => clearInterval(timer);
  }, [prices]);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [chatLog]);

  const totalValue = Object.entries(portfolio).reduce((sum, [name, q]) => sum + (prices[name] || 0) * q, 0);
  const totalAsset = cash + totalValue;
  const pnl = totalAsset - INITIAL_CASH;
  const pnlPct = (pnl / INITIAL_CASH) * 100;

  const curStock = STOCKS[selected];
  const curPrice = prices[selected] || curStock.basePrice;
  const myQty = portfolio[selected] || 0;
  const myValue = myQty * curPrice;

  function buy() {
    const cost = curPrice * qty;
    if (cost > cash) return;
    setCash(c => c - cost);
    setPortfolio(p => ({ ...p, [selected]: (p[selected] || 0) + qty }));
  }

  function sell() {
    if (myQty < qty) return;
    const gain = curPrice * qty;
    setCash(c => c + gain);
    setPortfolio(p => {
      const next = { ...p, [selected]: p[selected] - qty };
      if (next[selected] <= 0) delete next[selected];
      return next;
    });
  }

  async function sendCoach() {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput("");
    setChatLog(l => [...l, { from: "user", msg }]);
    setCoachLoading(true);
    const ctx = `투자 초보자 상황: 현금 ₩${fmt(Math.round(cash))}, 총자산 ₩${fmt(Math.round(totalAsset))}, 수익률 ${pnlPct.toFixed(1)}%
보유종목: ${Object.keys(portfolio).length > 0 ? Object.entries(portfolio).map(([n,q]) => `${n} ${q}주`).join(", ") : "없음"}
질문: ${msg}
(100자 이내로 쉽게 답해줘)`;
    const reply = await callClaude(ctx);
    setChatLog(l => [...l, { from: "ai", msg: reply || "API 키가 없거나 오류가 발생했습니다. 나침반 탭에서 API 키를 설정해 주세요." }]);
    setCoachLoading(false);
  }

  const priceColor = name => {
    const bp = STOCKS[name]?.basePrice;
    const cp = prices[name];
    if (!bp || !cp) return C.text2;
    return cp >= bp ? C.accent2 : C.danger;
  };

  return (
    <>
      {/* 자산 현황 헤더 */}
      <div style={{ background:C.bg2, padding:"12px 16px", borderBottom:`1px solid ${C.border}` }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-end" }}>
          <div>
            <div style={{ fontSize:11, color:C.text3, fontWeight:600, letterSpacing:1 }}>총 자산</div>
            <div style={{ fontSize:22, fontWeight:800, color:C.text }}>₩{fmt(Math.round(totalAsset))}</div>
          </div>
          <div style={{ textAlign:"right" }}>
            <div style={{ fontSize:12, color: pnl>=0 ? C.accent2 : C.danger, fontWeight:700 }}>
              {pnl>=0 ? "▲":"▼"} ₩{fmt(Math.abs(Math.round(pnl)))}
            </div>
            <div style={{ fontSize:12, color: pnl>=0 ? C.accent2 : C.danger, fontWeight:600 }}>
              {pnlPct>=0 ? "+":""}{pnlPct.toFixed(2)}%
            </div>
          </div>
        </div>
        <div style={{ display:"flex", gap:16, marginTop:8 }}>
          <span style={{ fontSize:12, color:C.text2 }}>현금 ₩{fmt(Math.round(cash))}</span>
          <span style={{ fontSize:12, color:C.text2 }}>주식 ₩{fmt(Math.round(totalValue))}</span>
        </div>
      </div>

      {/* 탭 */}
      <div style={{ padding:"10px 16px 0" }}>
        <div className="seg-tabs">
          {["market","portfolio","coach"].map(t => (
            <button key={t} className={`seg-tab${tab===t?" active":""}`} onClick={() => setTab(t)}>
              {t==="market" ? "📈 시장" : t==="portfolio" ? "💼 포트폴리오" : "🤖 AI 코치"}
            </button>
          ))}
        </div>
      </div>

      {/* ── 시장 탭 ── */}
      {tab === "market" && (
        <div style={{ padding:"8px 0" }}>
          {/* 종목 리스트 */}
          <div className="card" style={{ padding:0, marginBottom:12 }}>
            {Object.entries(STOCKS).map(([name, s]) => {
              const cp = prices[name] || s.basePrice;
              const pct = ((cp - s.basePrice) / s.basePrice) * 100;
              const isUp = cp >= s.basePrice;
              const isSelected = selected === name;
              return (
                <div
                  key={name}
                  className="stock-card"
                  style={{ background: isSelected ? "rgba(0,200,240,0.07)" : "transparent" }}
                  onClick={() => setSelected(name)}
                >
                  <div className="stock-icon" style={{ background: isUp ? "rgba(0,232,160,0.1)" : "rgba(255,68,85,0.1)", fontSize:16 }}>
                    {s.icon}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:700, fontSize:13, color: isSelected ? C.accent : C.text }}>{name}</div>
                    <div style={{ fontSize:10, color:C.text3 }}>보유 {portfolio[name]||0}주</div>
                  </div>
                  <div style={{ marginRight:8 }}>
                    <MiniChart history={histories[name]} color={isUp ? C.accent2 : C.danger} />
                  </div>
                  <div style={{ textAlign:"right", minWidth:70 }}>
                    <div style={{ fontSize:12, fontWeight:700, color:C.text }}>{fmtPx(cp, s.market)}</div>
                    <div style={{ fontSize:11, color: isUp ? C.accent2 : C.danger, fontWeight:600 }}>
                      {isUp?"▲":"▼"} {Math.abs(pct).toFixed(1)}%
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 주문 패널 */}
          <div className="card">
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <span style={{ fontSize:18 }}>{curStock.icon}</span>
              <div>
                <div style={{ fontWeight:800, fontSize:15, color:C.text }}>{selected}</div>
                <div style={{ fontSize:12, color: priceColor(selected), fontWeight:700 }}>
                  {fmtPx(curPrice, curStock.market)}
                </div>
              </div>
              <div style={{ marginLeft:"auto", textAlign:"right" }}>
                <div style={{ fontSize:11, color:C.text3 }}>보유</div>
                <div style={{ fontSize:14, fontWeight:700, color:C.text }}>{myQty}주</div>
              </div>
            </div>

            {/* 수량 */}
            <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:12 }}>
              <button className="btn btn-secondary" style={{ padding:"8px 14px" }} onClick={() => setQty(q => Math.max(1, q-1))}>－</button>
              <input
                type="number" min={1} value={qty}
                onChange={e => setQty(Math.max(1, parseInt(e.target.value)||1))}
                className="input-field"
                style={{ flex:1, textAlign:"center", fontWeight:700 }}
              />
              <button className="btn btn-secondary" style={{ padding:"8px 14px" }} onClick={() => setQty(q => q+1)}>＋</button>
            </div>

            <div style={{ fontSize:12, color:C.text2, marginBottom:10 }}>
              주문금액: <strong style={{ color:C.text }}>{fmtPx(curPrice*qty, curStock.market)}</strong>
              <span style={{ marginLeft:8, color:C.text3 }}>현금 {fmtPx(cash, "KR")}</span>
            </div>

            <div style={{ display:"flex", gap:8 }}>
              <button className="btn btn-success" style={{ flex:1 }} onClick={buy} disabled={curPrice*qty > cash}>
                매수
              </button>
              <button className="btn btn-danger" style={{ flex:1 }} onClick={sell} disabled={myQty < qty}>
                매도
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── 포트폴리오 탭 ── */}
      {tab === "portfolio" && (
        <div style={{ padding:"8px 0" }}>
          {Object.keys(portfolio).length === 0 ? (
            <div className="card" style={{ textAlign:"center", color:C.text2, padding:"2rem" }}>
              <div style={{ fontSize:40, marginBottom:12 }}>💼</div>
              <div>아직 보유 종목이 없습니다</div>
              <div style={{ fontSize:12, color:C.text3, marginTop:4 }}>시장 탭에서 종목을 매수해 보세요</div>
            </div>
          ) : (
            <>
              {Object.entries(portfolio).map(([name, q]) => {
                const s = STOCKS[name];
                const cp = prices[name] || s.basePrice;
                const val = cp * q;
                const pct = val / totalAsset * 100;
                const isUp = cp >= s.basePrice;
                return (
                  <div key={name} className="card" style={{ marginBottom:10 }}>
                    <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:8 }}>
                      <span style={{ fontSize:22 }}>{s.icon}</span>
                      <div style={{ flex:1 }}>
                        <div style={{ fontWeight:700, color:C.text }}>{name}</div>
                        <div style={{ fontSize:11, color:C.text3 }}>{q}주 · {s.sector}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontWeight:700, color:C.text }}>{fmtPx(val, "KR")}</div>
                        <div style={{ fontSize:12, color: isUp ? C.accent2 : C.danger }}>
                          {isUp?"▲":"▼"} {fmtPx(cp, s.market)}/주
                        </div>
                      </div>
                    </div>
                    <div style={{ fontSize:11, color:C.text3, marginBottom:4 }}>비중 {pct.toFixed(1)}%</div>
                    <div className="port-bar">
                      <div className="port-bar-fill" style={{ width:`${pct}%`, background: isUp ? C.accent2 : C.danger }} />
                    </div>
                  </div>
                );
              })}
              <div className="card" style={{ display:"flex", justifyContent:"space-between" }}>
                <div>
                  <div style={{ fontSize:11, color:C.text3 }}>현금 비중</div>
                  <div style={{ fontWeight:700, color:C.text }}>₩{fmt(Math.round(cash))}</div>
                </div>
                <div style={{ textAlign:"right" }}>
                  <div style={{ fontSize:11, color:C.text3 }}>총수익</div>
                  <div style={{ fontWeight:700, color: pnl>=0 ? C.accent2 : C.danger }}>
                    {pnl>=0?"+":""}{pnlPct.toFixed(2)}%
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── AI 코치 탭 ── */}
      {tab === "coach" && (
        <div style={{ padding:"8px 0", display:"flex", flexDirection:"column", height:"calc(100dvh - 180px)" }}>
          <div style={{ flex:1, overflowY:"auto", padding:"0 16px", display:"flex", flexDirection:"column" }}>
            {chatLog.map((c, i) => (
              <div key={i} className={`chat-bubble ${c.from}`}>{c.msg}</div>
            ))}
            {coachLoading && <div className="chat-bubble ai loading">분석 중...</div>}
            <div ref={chatEndRef} />
          </div>
          <div style={{ padding:"10px 16px", display:"flex", gap:8, borderTop:`1px solid ${C.border}`, background:C.bg2 }}>
            <input
              className="input-field"
              style={{ flex:1 }}
              placeholder="질문을 입력하세요..."
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => e.key==="Enter" && sendCoach()}
            />
            <button className="btn btn-primary" style={{ padding:"10px 16px" }} onClick={sendCoach} disabled={coachLoading}>
              전송
            </button>
          </div>
        </div>
      )}
    </>
  );
}
