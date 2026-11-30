"use client";
import { useState, useEffect, useRef, useCallback } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const STOCKS = {
  "삼성전자":  { ticker:"005930", market:"KR",     price:74200,  change:1.2,  sector:"반도체",   per:14.2, pbr:1.3, roe:9.2  },
  "SK하이닉스":{ ticker:"000660", market:"KR",     price:198500, change:2.8,  sector:"반도체",   per:22.1, pbr:3.1, roe:14.0 },
  "카카오":    { ticker:"035720", market:"KR",     price:41800,  change:-0.9, sector:"IT플랫폼", per:38.5, pbr:1.8, roe:4.7  },
  "현대차":    { ticker:"005380", market:"KR",     price:217000, change:0.5,  sector:"자동차",   per:5.8,  pbr:0.6, roe:10.3 },
  "NVIDIA":   { ticker:"NVDA",   market:"US",     price:118.4,  change:3.1,  sector:"AI반도체", per:45.3, pbr:30.2,roe:66.8 },
  "APPLE":    { ticker:"AAPL",   market:"US",     price:221.3,  change:0.8,  sector:"빅테크",   per:30.1, pbr:48.5,roe:160.9},
  "TESLA":    { ticker:"TSLA",   market:"US",     price:248.7,  change:-1.4, sector:"전기차",   per:72.4, pbr:11.2,roe:15.5 },
  "QQQ":      { ticker:"QQQ",    market:"ETF",    price:441.3,  change:1.5,  sector:"나스닥ETF",per:null, pbr:null,roe:null  },
  "KODEX200": { ticker:"069500", market:"ETF",    price:37850,  change:0.3,  sector:"코스피ETF",per:null, pbr:null,roe:null  },
  "비트코인":  { ticker:"BTC",   market:"CRYPTO", price:87432,  change:4.2,  sector:"암호화폐", per:null, pbr:null,roe:null  },
};

const INITIAL_CASH = 10_000_000;

// ── 실제 주식 가격 API ──
async function fetchYahooPrice(ticker) {
  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${ticker}?interval=1d&range=1d`;
    const proxy = `https://api.allorigins.win/get?url=${encodeURIComponent(url)}`;
    const res = await fetch(proxy, { cache: "no-store" });
    if (!res.ok) return null;
    const wrapper = await res.json();
    const data = JSON.parse(wrapper.contents);
    return data?.chart?.result?.[0]?.meta?.regularMarketPrice ?? null;
  } catch { return null; }
}

async function fetchUpbitPrice(market) {
  try {
    const res = await fetch(`https://api.upbit.com/v1/ticker?markets=${market}`, { cache: "no-store" });
    if (!res.ok) return null;
    const data = await res.json();
    return data?.[0]?.trade_price ?? null;
  } catch { return null; }
}

async function fetchRealPrices() {
  const US_TICKERS = { NVIDIA:"NVDA", APPLE:"AAPL", TESLA:"TSLA", QQQ:"QQQ" };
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

function fmt(n, isCrypto) {
  if (isCrypto) return n.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
  if (n >= 1000) return n.toLocaleString("ko-KR", { maximumFractionDigits: 0 });
  return n.toLocaleString("ko-KR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Sparkline({ history, up, w = 80, h = 28 }) {
  if (!history || history.length < 2) return <svg width={w} height={h} />;
  const min = Math.min(...history);
  const max = Math.max(...history);
  const range = max - min || 1;
  const pts = history.map((v, i) => {
    const x = (i / (history.length - 1)) * w;
    const y = h - ((v - min) / range) * (h - 2) - 1;
    return `${x},${y}`;
  }).join(" ");
  const color = up ? C.accent2 : C.danger;
  const id = `sg-${Math.random().toString(36).slice(2)}`;
  return (
    <svg width={w} height={h}>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon
        points={`0,${h} ${pts} ${w},${h}`}
        fill={`url(#${id})`}
      />
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.5" />
    </svg>
  );
}

function AllocationBar({ cash, holdings, prices }) {
  const holdingVal = Object.entries(holdings).reduce((s, [name, qty]) => {
    return s + qty * (prices[name] ?? STOCKS[name]?.price ?? 0);
  }, 0);
  const total = cash + holdingVal || 1;
  const cashPct = (cash / total) * 100;
  const holdEntries = Object.entries(holdings).filter(([,q]) => q > 0);
  const colors = [C.accent, C.accent2, C.gold, C.warn, "#a78bfa", "#fb923c", "#34d399"];
  return (
    <div style={{ marginTop: 6 }}>
      <div style={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", gap: 1 }}>
        <div style={{ width: `${cashPct}%`, background: C.text3, transition: "width 0.4s" }} />
        {holdEntries.map(([name, qty], i) => {
          const val = qty * (prices[name] ?? STOCKS[name]?.price ?? 0);
          const pct = (val / total) * 100;
          return (
            <div key={name} style={{ width: `${pct}%`, background: colors[i % colors.length], transition: "width 0.4s" }} />
          );
        })}
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 10px", marginTop: 6 }}>
        <span style={{ fontSize: 10, color: C.text3 }}>■ 현금 {cashPct.toFixed(0)}%</span>
        {holdEntries.map(([name, qty], i) => {
          const val = qty * (prices[name] ?? STOCKS[name]?.price ?? 0);
          const pct = (val / total) * 100;
          return (
            <span key={name} style={{ fontSize: 10, color: colors[i % colors.length] }}>
              ■ {name} {pct.toFixed(0)}%
            </span>
          );
        })}
      </div>
    </div>
  );
}

function CoachPanel({ onClose, onAsk, messages, thinking }) {
  const QUICK = ["지금 뭘 사야 해?", "분산투자 조언해줘", "리스크 큰 종목은?", "ETF 추천해줘"];
  const endRef = useRef(null);
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(6,9,15,0.92)", zIndex: 300, display: "flex", flexDirection: "column", maxWidth: 430, margin: "0 auto" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "14px 16px", borderBottom: `1px solid ${C.border}` }}>
        <span style={{ fontWeight: 800, fontSize: 15, color: C.accent }}>🤖 AI 투자 코치</span>
        <button onClick={onClose} style={{ background: "transparent", color: C.text2, fontSize: 20, border: "none", cursor: "pointer" }}>✕</button>
      </div>
      <div style={{ flex: 1, overflowY: "auto", padding: "14px 16px", display: "flex", flexDirection: "column", gap: 8 }}>
        {messages.map((m, i) => (
          <div key={i} className={`chat-bubble ${m.role}`} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start" }}>
            {m.text}
          </div>
        ))}
        {thinking && (
          <div className="chat-bubble ai" style={{ alignSelf: "flex-start" }}>
            <span className="loading">분석 중…</span>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div style={{ padding: "10px 16px", display: "flex", flexWrap: "wrap", gap: 6, borderTop: `1px solid ${C.border}` }}>
        {QUICK.map(q => (
          <button key={q} onClick={() => onAsk(q)}
            style={{ padding: "6px 12px", borderRadius: 20, background: C.bg2, border: `1px solid ${C.border}`, color: C.text2, fontSize: 11, cursor: "pointer" }}>
            {q}
          </button>
        ))}
      </div>
    </div>
  );
}

export default function SimulatorPage() {
  const [prices, setPrices] = useState(() =>
    Object.fromEntries(Object.entries(STOCKS).map(([n, s]) => [n, s.price]))
  );
  const [priceHistory, setPriceHistory] = useState(() =>
    Object.fromEntries(Object.entries(STOCKS).map(([n, s]) => [n, [s.price]]))
  );
  const [cash, setCash] = useState(INITIAL_CASH);
  const [holdings, setHoldings] = useState({});
  const [trades, setTrades] = useState([]);
  const [selected, setSelected] = useState(null);
  const [qty, setQty] = useState(1);
  const [seg, setSeg] = useState("market");
  const [showCoach, setShowCoach] = useState(false);
  const [coachMsgs, setCoachMsgs] = useState([
    { role: "ai", text: "안녕하세요! 투자 코치 AI입니다. 1,000만원으로 시작하세요. 무엇이든 물어보세요!" }
  ]);
  const [coachThinking, setCoachThinking] = useState(false);
  const apiKey = typeof window !== "undefined" ? sessionStorage.getItem("claude_api_key") : null;

  // 가격 변동: 5초마다 소폭 랜덤 + 30초마다 실제 API 갱신 (부드러운 전환)
  const smoothRef = useRef({});
  useEffect(() => {
    function smoothTransition(targets) {
      const steps = 10;
      let step = 0;
      const id = setInterval(() => {
        step++;
        setPrices(prev => {
          const next = { ...prev };
          Object.entries(targets).forEach(([n, target]) => {
            const cur = prev[n] ?? target;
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

    const timer = setInterval(() => {
      setPrices(prev => {
        const next = { ...prev };
        Object.keys(STOCKS).forEach(name => {
          const drift = (Math.random() - 0.495) * 0.007;
          next[name] = Math.max(next[name] * (1 + drift), 1);
        });
        return next;
      });
      setPriceHistory(prev => {
        const next = { ...prev };
        Object.keys(STOCKS).forEach(name => {
          const arr = [...(prev[name] || [])];
          arr.push(prices[name] ?? STOCKS[name].price);
          if (arr.length > 30) arr.shift();
          next[name] = arr;
        });
        return next;
      });
    }, 5000);

    // 30초마다 실제 API 갱신 (부드럽게)
    const apiTimer = setInterval(async () => {
      const real = await fetchRealPrices();
      if (Object.keys(real).length > 0) smoothTransition(real);
    }, 30000);

    return () => {
      clearInterval(timer);
      clearInterval(apiTimer);
      Object.values(smoothRef.current).forEach(id => clearInterval(id));
    };
  }, [prices]);

  function totalValue() {
    const holdVal = Object.entries(holdings).reduce((s, [n, q]) => s + q * (prices[n] ?? 0), 0);
    return cash + holdVal;
  }

  function totalReturn() {
    return ((totalValue() / INITIAL_CASH) - 1) * 100;
  }

  function executeBuy(name, q) {
    const price = prices[name];
    const cost = price * q;
    if (cost > cash) return alert("잔액이 부족합니다.");
    setCash(c => c - cost);
    setHoldings(h => ({ ...h, [name]: (h[name] || 0) + q }));
    const trade = { type: "BUY", name, qty: q, price, time: new Date().toLocaleTimeString() };
    setTrades(t => [trade, ...t]);
    addCoachReaction("BUY", name, q, price);
  }

  function executeSell(name, q) {
    if ((holdings[name] || 0) < q) return alert("보유 수량이 부족합니다.");
    const price = prices[name];
    setCash(c => c + price * q);
    setHoldings(h => ({ ...h, [name]: h[name] - q }));
    const trade = { type: "SELL", name, qty: q, price, time: new Date().toLocaleTimeString() };
    setTrades(t => [trade, ...t]);
    addCoachReaction("SELL", name, q, price);
  }

  async function addCoachReaction(type, name, q, price) {
    if (!apiKey) return;
    const prompt = `투자자가 ${name}을(를) ${q}주 ${type === "BUY" ? "매수" : "매도"}했습니다 (단가: ${fmt(price)}). 한국어로 간단히 조언해주세요 (2문장 이내).`;
    setCoachMsgs(m => [...m, { role: "ai", text: "⏳ 코치 반응 중…" }]);
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 150,
          messages: [{ role: "user", content: prompt }],
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "잘 했어요!";
      setCoachMsgs(m => [...m.slice(0, -1), { role: "ai", text }]);
    } catch {
      setCoachMsgs(m => [...m.slice(0, -1), { role: "ai", text: "코치 응답 오류." }]);
    }
  }

  async function askCoach(question) {
    if (!apiKey) {
      setShowCoach(true);
      setCoachMsgs(m => [...m, { role: "user", text: question }, { role: "ai", text: "API 키가 없어요. 나침반 탭에서 먼저 설정해주세요." }]);
      return;
    }
    setCoachMsgs(m => [...m, { role: "user", text: question }]);
    setCoachThinking(true);
    const summary = `현재 보유현금: ${fmt(cash)}원, 총 자산: ${fmt(totalValue())}원. 보유종목: ${JSON.stringify(holdings)}.`;
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 300,
          messages: [
            { role: "user", content: `당신은 주식 투자 코치입니다. ${summary} 질문: ${question}` }
          ],
        }),
      });
      const data = await res.json();
      const text = data.content?.[0]?.text || "답변을 가져올 수 없었어요.";
      setCoachMsgs(m => [...m, { role: "ai", text }]);
    } catch {
      setCoachMsgs(m => [...m, { role: "ai", text: "오류가 발생했습니다." }]);
    } finally {
      setCoachThinking(false);
    }
  }

  const stockList = Object.entries(STOCKS);
  const sel = selected ? STOCKS[selected] : null;
  const selPrice = selected ? prices[selected] : 0;
  const selHolding = selected ? (holdings[selected] || 0) : 0;
  const selHistory = selected ? (priceHistory[selected] || []) : [];
  const selUp = sel ? (selPrice >= sel.price) : true;
  const retPct = totalReturn();

  // 보유 종목 목록
  const holdingList = Object.entries(holdings).filter(([,q]) => q > 0);

  return (
    <>
      {/* 요약 카드 */}
      <div className="card">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 11, color: C.text3, fontWeight: 700, letterSpacing: "0.5px" }}>총 자산</div>
            <div style={{ fontSize: 22, fontWeight: 800, color: C.text, marginTop: 2 }}>
              ₩{fmt(totalValue())}
            </div>
          </div>
          <div style={{ textAlign: "right" }}>
            <div style={{ fontSize: 11, color: C.text3, fontWeight: 700, letterSpacing: "0.5px" }}>수익률</div>
            <div style={{ fontSize: 20, fontWeight: 800, marginTop: 2, color: retPct >= 0 ? C.accent2 : C.danger }}>
              {retPct >= 0 ? "+" : ""}{retPct.toFixed(2)}%
            </div>
          </div>
        </div>
        <div style={{ fontSize: 12, color: C.text2, marginBottom: 8 }}>
          현금 ₩{fmt(cash)} · 투자원금 ₩{(INITIAL_CASH/10000).toFixed(0)}만
        </div>
        <AllocationBar cash={cash} holdings={holdings} prices={prices} />
      </div>

      {/* 세그먼트 탭 */}
      <div style={{ padding: "0 16px 10px" }}>
        <div className="seg-tabs">
          {["market", "holdings", "history"].map(s => (
            <button key={s} className={`seg-tab${seg === s ? " active" : ""}`} onClick={() => setSeg(s)}>
              {s === "market" ? "🌐 시장" : s === "holdings" ? "💼 보유" : "📋 내역"}
            </button>
          ))}
        </div>
      </div>

      {/* 시장 탭 */}
      {seg === "market" && (
        <div className="card" style={{ padding: 0 }}>
          {stockList.map(([name, info]) => {
            const p = prices[name];
            const history = priceHistory[name] || [];
            const up = p >= info.price;
            const changePct = ((p - info.price) / info.price) * 100;
            return (
              <div key={name} className="stock-card" onClick={() => { setSelected(name); setSeg("detail"); }}>
                <div className="stock-icon" style={{ background: up ? "rgba(0,232,160,0.1)" : "rgba(255,68,85,0.1)" }}>
                  {info.sector === "반도체" ? "💾" : info.sector === "IT플랫폼" ? "💬" : info.sector === "자동차" ? "🚗" :
                   info.sector === "AI반도체" ? "🤖" : info.sector === "빅테크" ? "🍎" : info.sector === "전기차" ? "⚡" :
                   info.sector === "나스닥ETF" ? "📊" : info.sector === "코스피ETF" ? "🇰🇷" : "₿"}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: C.text }}>{name}</div>
                  <div style={{ fontSize: 11, color: C.text3 }}>{info.sector}</div>
                </div>
                <Sparkline history={history} up={up} />
                <div style={{ textAlign: "right", minWidth: 80 }}>
                  <div style={{ fontWeight: 700, fontSize: 14, color: C.text }}>
                    {info.market === "US" || info.market === "ETF" && info.ticker.match(/^[A-Z]/) ? "$" : "₩"}{fmt(p)}
                  </div>
                  <div style={{ fontSize: 12, color: up ? C.accent2 : C.danger }}>
                    {changePct >= 0 ? "+" : ""}{changePct.toFixed(2)}%
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 보유 탭 */}
      {seg === "holdings" && (
        <>
          {holdingList.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "32px 16px" }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>📭</div>
              <div style={{ color: C.text2, fontSize: 14 }}>보유 종목이 없습니다</div>
              <div style={{ color: C.text3, fontSize: 12, marginTop: 4 }}>시장 탭에서 종목을 선택해 매수하세요</div>
            </div>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              {holdingList.map(([name, qty]) => {
                const price = prices[name];
                const cost = qty * STOCKS[name].price;
                const val = qty * price;
                const profit = val - cost;
                const up = profit >= 0;
                return (
                  <div key={name} className="stock-card" onClick={() => { setSelected(name); setSeg("detail"); }}>
                    <div className="stock-icon" style={{ background: up ? "rgba(0,232,160,0.1)" : "rgba(255,68,85,0.1)" }}>
                      {qty}주
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontWeight: 700, fontSize: 14, color: C.text }}>{name}</div>
                      <div style={{ fontSize: 11, color: C.text3 }}>평균 ₩{fmt(STOCKS[name].price)} · 현재 ₩{fmt(price)}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: C.text }}>₩{fmt(val)}</div>
                      <div style={{ fontSize: 12, color: up ? C.accent2 : C.danger }}>
                        {profit >= 0 ? "+" : ""}₩{fmt(Math.abs(profit))}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* 거래내역 탭 */}
      {seg === "history" && (
        <>
          {trades.length === 0 ? (
            <div className="card" style={{ textAlign: "center", padding: "32px 16px" }}>
              <div style={{ fontSize: 32, marginBottom: 10 }}>📋</div>
              <div style={{ color: C.text2 }}>거래 내역이 없습니다</div>
            </div>
          ) : (
            <div className="card" style={{ padding: 0 }}>
              {trades.map((t, i) => (
                <div key={i} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "11px 16px", borderBottom: `1px solid ${C.border}` }}>
                  <div>
                    <span style={{ padding: "2px 7px", borderRadius: 6, fontSize: 10, fontWeight: 800, background: t.type === "BUY" ? "rgba(0,232,160,0.15)" : "rgba(255,68,85,0.15)", color: t.type === "BUY" ? C.accent2 : C.danger, marginRight: 8 }}>
                      {t.type}
                    </span>
                    <span style={{ fontSize: 13, fontWeight: 600, color: C.text }}>{t.name}</span>
                    <span style={{ fontSize: 12, color: C.text3, marginLeft: 6 }}>{t.qty}주</span>
                  </div>
                  <div style={{ textAlign: "right" }}>
                    <div style={{ fontSize: 13, color: C.text }}>₩{fmt(t.price)}</div>
                    <div style={{ fontSize: 10, color: C.text3 }}>{t.time}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* 종목 상세 */}
      {seg === "detail" && selected && sel && (
        <>
          <div style={{ padding: "12px 16px", display: "flex", alignItems: "center", gap: 10 }}>
            <button onClick={() => setSeg("market")} style={{ background: "transparent", color: C.accent, fontSize: 14, fontWeight: 600, border: `1px solid ${C.border}`, borderRadius: 8, padding: "6px 12px", cursor: "pointer" }}>
              ← 목록
            </button>
            <span style={{ fontSize: 16, fontWeight: 800, color: C.text }}>{selected}</span>
            <span style={{ fontSize: 11, color: C.text3, marginLeft: "auto" }}>{sel.sector}</span>
          </div>

          {/* 스파크라인 카드 */}
          <div className="card">
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 12 }}>
              <div>
                <div style={{ fontSize: 24, fontWeight: 800, color: C.text }}>
                  {sel.market === "US" ? "$" : "₩"}{fmt(selPrice)}
                </div>
                <div style={{ fontSize: 13, color: selUp ? C.accent2 : C.danger, marginTop: 2 }}>
                  {((selPrice - sel.price) / sel.price * 100 >= 0 ? "+" : "")}{((selPrice - sel.price) / sel.price * 100).toFixed(2)}%
                </div>
              </div>
              <Sparkline history={selHistory} up={selUp} w={120} h={48} />
            </div>

            {/* PER/PBR/ROE */}
            {sel.per !== null && (
              <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
                {[["PER", sel.per], ["PBR", sel.pbr], ["ROE", sel.roe + "%"]].map(([k, v]) => (
                  <div key={k} style={{ flex: 1, background: C.bg2, borderRadius: 10, padding: "8px 10px", textAlign: "center" }}>
                    <div style={{ fontSize: 10, color: C.text3, fontWeight: 700 }}>{k}</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: C.text, marginTop: 2 }}>{v}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 주문 패널 */}
          <div className="card">
            <div style={{ fontSize: 12, color: C.text3, fontWeight: 700, letterSpacing: "0.5px", marginBottom: 10 }}>📦 매매 주문</div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <button onClick={() => setQty(q => Math.max(1, q - 1))} style={{ width: 32, height: 32, borderRadius: 8, background: C.bg2, border: `1px solid ${C.border}`, color: C.text, fontSize: 18, cursor: "pointer" }}>−</button>
              <input
                type="number"
                value={qty}
                min={1}
                onChange={e => setQty(Math.max(1, parseInt(e.target.value) || 1))}
                style={{ flex: 1, background: C.bg2, border: `1px solid ${C.border}`, borderRadius: 8, padding: "8px 12px", color: C.text, fontSize: 15, textAlign: "center" }}
              />
              <button onClick={() => setQty(q => q + 1)} style={{ width: 32, height: 32, borderRadius: 8, background: C.bg2, border: `1px solid ${C.border}`, color: C.text, fontSize: 18, cursor: "pointer" }}>+</button>
            </div>
            <div style={{ fontSize: 12, color: C.text2, marginBottom: 10 }}>
              주문 금액: <span style={{ color: C.text, fontWeight: 700 }}>₩{fmt(selPrice * qty)}</span>
              {selHolding > 0 && <span style={{ marginLeft: 10, color: C.accent }}>보유: {selHolding}주</span>}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn btn-success" style={{ flex: 1 }} onClick={() => executeBuy(selected, qty)}>
                📈 매수
              </button>
              <button className="btn btn-danger" style={{ flex: 1 }} onClick={() => executeSell(selected, qty)} disabled={selHolding < qty}>
                📉 매도
              </button>
            </div>
          </div>
        </>
      )}

      {/* AI 코치 플로팅 버튼 */}
      <button
        onClick={() => setShowCoach(true)}
        style={{ position: "fixed", bottom: "calc(56px + 16px)", right: 16, width: 50, height: 50, borderRadius: "50%", background: `linear-gradient(135deg, ${C.accent}, #0096b4)`, border: "none", fontSize: 22, cursor: "pointer", boxShadow: `0 4px 20px rgba(0,200,240,0.4)`, zIndex: 100 }}
      >
        🤖
      </button>

      {/* AI 코치 패널 */}
      {showCoach && (
        <CoachPanel
          onClose={() => setShowCoach(false)}
          onAsk={askCoach}
          messages={coachMsgs}
          thinking={coachThinking}
        />
      )}
    </>
  );
}
