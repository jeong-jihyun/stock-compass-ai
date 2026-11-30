"use client";
import { useState } from "react";

const C = {
  bg:"#06090f", bg2:"#0c1420", surface:"#111d2e", border:"#1a2d44",
  accent:"#00c8f0", accent2:"#00e8a0", gold:"#f5c842",
  danger:"#ff4455", warn:"#ff8c42",
  text:"#ddeeff", text2:"#6a90b0", text3:"#2e4a62",
};

const STOCKS_KW = {
  "삼성전자": "삼성전자 주가",
  "SK하이닉스": "SK하이닉스 주가",
  "카카오": "카카오 주가",
  "현대차": "현대차 주가",
  "NVIDIA": "엔비디아 주가",
  "APPLE": "애플 주가",
  "TESLA": "테슬라 주가",
  "QQQ": "나스닥 ETF",
  "KODEX200": "코스피 ETF",
  "비트코인": "비트코인 시세",
};

const stripHtml = s => s?.replace(/<[^>]+>/g,"").replace(/&quot;/g,'"').replace(/&amp;/g,"&").replace(/&#[0-9]+;/g,"") || "";

async function callClaude(prompt) {
  try {
    const key = sessionStorage.getItem("claude_api_key") || "";
    if (!key) return null;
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
        max_tokens: 800,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    const data = await res.json();
    return data.content?.[0]?.text || "";
  } catch {
    return null;
  }
}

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

function SentimentBar({ score }) {
  // score: -100 ~ +100
  const pct = ((score + 100) / 200) * 100; // 0~100%
  const color = score > 20 ? C.accent2 : score < -20 ? C.danger : C.warn;
  const label = score > 30 ? "매우 긍정" : score > 10 ? "긍정" : score < -30 ? "매우 부정" : score < -10 ? "부정" : "중립";
  return (
    <div>
      <div style={{ display:"flex", justifyContent:"space-between", fontSize:11, marginBottom:4 }}>
        <span style={{ color:C.danger }}>부정 −100</span>
        <span style={{ color, fontWeight:700 }}>{score > 0 ? "+" : ""}{score} {label}</span>
        <span style={{ color:C.accent2 }}>+100 긍정</span>
      </div>
      <div style={{ height:8, borderRadius:4, background:C.border, position:"relative", overflow:"hidden" }}>
        <div style={{
          position:"absolute", left:0, top:0, bottom:0,
          width:`${pct}%`, background:color,
          borderRadius:4, transition:"width 0.5s ease",
        }} />
        <div style={{
          position:"absolute", left:"50%", top:0, bottom:0,
          width:1, background:C.text3,
        }} />
      </div>
    </div>
  );
}

export default function NewsPage() {
  const [stockName, setStockName] = useState("삼성전자");
  const [mode, setMode] = useState("claude"); // claude | naver
  const [naverCid, setNaverCid] = useState("");
  const [naverSecret, setNaverSecret] = useState("");
  const [showNaverForm, setShowNaverForm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [news, setNews] = useState([]);
  const [sentiment, setSentiment] = useState(null);
  const [summary, setSummary] = useState("");
  const [error, setError] = useState("");

  async function fetchNews() {
    setLoading(true);
    setError("");
    setNews([]);
    setSentiment(null);
    setSummary("");

    try {
      let items = [];
      const kw = STOCKS_KW[stockName] || stockName;

      if (mode === "naver") {
        if (!naverCid || !naverSecret) {
          setError("네이버 Client ID와 Secret을 입력해 주세요.");
          setLoading(false);
          return;
        }
        items = await fetchNaverNews(naverCid, naverSecret, kw);
      } else {
        // Claude 웹서치로 뉴스 수집
        const prompt = `${kw} 관련 최신 뉴스 7개를 찾아서 아래 JSON 형식으로만 답해줘:
[{"title":"뉴스제목","desc":"한줄요약","sentiment":점수},...]
sentiment은 -100~+100 정수. 답변은 JSON 배열만, 다른 텍스트 없이.`;
        const reply = await callClaude(prompt);
        if (!reply) {
          setError("API 키가 없습니다. 나침반 탭에서 Claude API 키를 설정해 주세요.");
          setLoading(false);
          return;
        }
        try {
          const match = reply.match(/\[[\s\S]*\]/);
          if (match) {
            const parsed = JSON.parse(match[0]);
            items = parsed.map(it => ({
              title: it.title,
              description: it.desc,
              _sentiment: it.sentiment,
              link: "",
              pubDate: new Date().toUTCString(),
            }));
          }
        } catch {
          setError("응답 파싱 오류. 다시 시도해 주세요.");
          setLoading(false);
          return;
        }
      }

      setNews(items);

      // 감성 분석 (Claude로)
      if (items.length > 0) {
        if (mode === "claude" && items[0]._sentiment !== undefined) {
          // 이미 감성 점수 포함
          const avg = Math.round(items.reduce((s, it) => s + (it._sentiment || 0), 0) / items.length);
          setSentiment(avg);
          setSummary(`${stockName} 뉴스 ${items.length}건 분석 완료. 감성 점수: ${avg > 0 ? "+" : ""}${avg}`);
        } else {
          const titlesText = items.map((it, i) => `${i+1}. ${stripHtml(it.title)}`).join("\n");
          const analysisPrompt = `다음 ${stockName} 뉴스들의 투자 감성을 분석해줘.
뉴스:
${titlesText}

응답 형식 (JSON만):
{"score":숫자,"summary":"한줄요약"}
score: -100(매우부정)~+100(매우긍정) 정수`;
          const analysisReply = await callClaude(analysisPrompt);
          if (analysisReply) {
            const match = analysisReply.match(/\{[\s\S]*?\}/);
            if (match) {
              try {
                const parsed = JSON.parse(match[0]);
                setSentiment(parsed.score || 0);
                setSummary(parsed.summary || "");
              } catch {}
            }
          }
        }
      }
    } catch (e) {
      setError(`오류: ${e.message}`);
    }

    setLoading(false);
  }

  return (
    <>
      {/* 종목 선택 */}
      <div style={{ padding:"12px 16px 4px" }}>
        <div style={{ display:"flex", gap:6, overflowX:"auto", paddingBottom:4 }}>
          {Object.keys(STOCKS_KW).map(name => (
            <button
              key={name}
              onClick={() => setStockName(name)}
              style={{
                padding:"6px 12px",
                borderRadius:20,
                border:`1px solid ${stockName===name ? C.accent : C.border}`,
                background: stockName===name ? "rgba(0,200,240,0.15)" : "transparent",
                color: stockName===name ? C.accent : C.text2,
                fontSize:12,
                fontWeight:600,
                whiteSpace:"nowrap",
                cursor:"pointer",
                transition:"all 0.2s",
                flexShrink:0,
              }}
            >
              {name}
            </button>
          ))}
        </div>
      </div>

      {/* 모드 선택 */}
      <div style={{ padding:"8px 16px" }}>
        <div className="seg-tabs">
          <button className={`seg-tab${mode==="claude"?" active":""}`} onClick={() => setMode("claude")}>
            🤖 Claude AI
          </button>
          <button className={`seg-tab${mode==="naver"?" active":""}`} onClick={() => { setMode("naver"); setShowNaverForm(true); }}>
            🟢 네이버 API
          </button>
        </div>
      </div>

      {/* 네이버 API 설정 */}
      {mode === "naver" && showNaverForm && (
        <div className="card">
          <div style={{ fontSize:13, fontWeight:700, color:C.text, marginBottom:8 }}>🟢 네이버 API 설정</div>
          <input
            className="input-field"
            style={{ marginBottom:8 }}
            placeholder="Client ID"
            value={naverCid}
            onChange={e => setNaverCid(e.target.value)}
          />
          <input
            className="input-field"
            style={{ marginBottom:10 }}
            placeholder="Client Secret"
            type="password"
            value={naverSecret}
            onChange={e => setNaverSecret(e.target.value)}
          />
          <div style={{ display:"flex", gap:8 }}>
            <button className="btn btn-secondary" style={{ flex:1 }} onClick={() => setShowNaverForm(false)}>닫기</button>
            <button className="btn btn-primary" style={{ flex:1 }} onClick={() => setShowNaverForm(false)}>저장</button>
          </div>
          <p style={{ fontSize:11, color:C.text3, marginTop:8, lineHeight:1.5 }}>
            <a href="https://developers.naver.com/apps/#/register" target="_blank" rel="noopener noreferrer" style={{ color:C.accent }}>developers.naver.com</a>에서 무료 발급
          </p>
        </div>
      )}

      {/* 분석 버튼 */}
      <div style={{ padding:"4px 16px 8px" }}>
        <button className="btn btn-primary" style={{ width:"100%" }} onClick={fetchNews} disabled={loading}>
          {loading ? "🔍 분석 중..." : `🔍 ${stockName} 뉴스 감성 분석`}
        </button>
      </div>

      {/* 에러 */}
      {error && (
        <div style={{ margin:"0 16px 8px", padding:"12px 14px", borderRadius:10, background:"rgba(255,68,85,0.1)", border:`1px solid rgba(255,68,85,0.3)`, fontSize:13, color:C.danger }}>
          {error}
        </div>
      )}

      {/* 감성 점수 */}
      {sentiment !== null && (
        <div className="card">
          <div style={{ fontSize:13, fontWeight:700, color:C.text, marginBottom:10 }}>📊 {stockName} 감성 점수</div>
          <SentimentBar score={sentiment} />
          {summary && (
            <div style={{ marginTop:10, fontSize:12, color:C.text2, lineHeight:1.6 }}>{summary}</div>
          )}
          {sentiment < -20 && (
            <div style={{ marginTop:10, padding:"8px 12px", borderRadius:8, background:"rgba(255,68,85,0.1)", border:`1px solid rgba(255,68,85,0.2)`, fontSize:12, color:C.danger }}>
              ⚠️ 부정적 감성이 높습니다. 매수는 신중하게 고려하세요.
            </div>
          )}
        </div>
      )}

      {/* 뉴스 목록 */}
      {news.length > 0 && (
        <div style={{ padding:"0 0 8px" }}>
          <div className="section-header">최신 뉴스 {news.length}건</div>
          <div className="card" style={{ padding:0 }}>
            {news.map((item, i) => {
              const title = stripHtml(item.title);
              const desc = stripHtml(item.description || item.desc || "");
              const sc = item._sentiment;
              return (
                <div key={i} className="news-item">
                  <div style={{ display:"flex", alignItems:"flex-start", gap:8 }}>
                    <div style={{ flex:1 }}>
                      {item.link ? (
                        <a href={item.link} target="_blank" rel="noopener noreferrer" className="news-title" style={{ display:"block" }}>
                          {title}
                        </a>
                      ) : (
                        <div className="news-title">{title}</div>
                      )}
                      {desc && <div style={{ fontSize:12, color:C.text2, marginTop:3, lineHeight:1.4 }}>{desc}</div>}
                    </div>
                    {sc !== undefined && (
                      <div style={{
                        flexShrink:0,
                        padding:"2px 8px",
                        borderRadius:12,
                        fontSize:11,
                        fontWeight:700,
                        background: sc > 10 ? "rgba(0,232,160,0.15)" : sc < -10 ? "rgba(255,68,85,0.15)" : "rgba(106,144,176,0.15)",
                        color: sc > 10 ? C.accent2 : sc < -10 ? C.danger : C.text2,
                      }}>
                        {sc > 0 ? "+" : ""}{sc}
                      </div>
                    )}
                  </div>
                  <div className="news-meta" style={{ marginTop:4 }}>
                    {item.pubDate ? new Date(item.pubDate).toLocaleDateString("ko-KR") : ""}
                    {item.originallink && <span> · <a href={item.originallink} target="_blank" rel="noopener noreferrer" style={{ color:C.text3 }}>원문</a></span>}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {news.length === 0 && !loading && !error && (
        <div style={{ textAlign:"center", padding:"3rem 1rem", color:C.text2 }}>
          <div style={{ fontSize:40, marginBottom:12 }}>📰</div>
          <div>종목을 선택하고 분석을 시작하세요</div>
          <div style={{ fontSize:12, color:C.text3, marginTop:4 }}>뉴스 감성 점수로 투자 타이밍을 확인해 보세요</div>
        </div>
      )}
    </>
  );
}
