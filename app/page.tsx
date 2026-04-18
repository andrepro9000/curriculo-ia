"use client";

import { useState, useRef } from "react";

const SYSTEM_PROMPT = `Você é um especialista em recrutamento e ATS (Applicant Tracking System) com 15 anos de experiência. 
Sua tarefa é analisar um currículo e uma descrição de vaga, e retornar um JSON com:

1. ats_score: número de 0 a 100 indicando compatibilidade com a vaga
2. keywords_found: array de palavras-chave da vaga encontradas no currículo
3. keywords_missing: array de palavras-chave da vaga que FALTAM no currículo
4. strengths: array de 3 pontos fortes do candidato para esta vaga
5. improvements: array de 3 melhorias específicas para aumentar aprovação no ATS
6. optimized_resume: o currículo REESCRITO e otimizado para esta vaga específica, mantendo apenas informações verdadeiras mas reorganizando e destacando o que é mais relevante. Retorne como texto puro com formatação simples.
7. cover_letter: carta de apresentação personalizada de 3 parágrafos para esta vaga

Retorne APENAS o JSON, sem texto adicional, sem markdown, sem blocos de código.`;

const COLORS = {
  bg: "#0A0A0F",
  surface: "#12121A",
  border: "#1E1E2E",
  accent: "#C8FB4B",
  text: "#F0F0F0",
  muted: "#6B6B80",
  success: "#4BFB8A",
  warning: "#FBD44B",
  danger: "#FB4B4B",
};

const font = "'DM Mono', 'Courier New', monospace";
const fontSans = "'DM Sans', system-ui, sans-serif";

interface Result {
  ats_score: number;
  keywords_found: string[];
  keywords_missing: string[];
  strengths: string[];
  improvements: string[];
  optimized_resume: string;
  cover_letter: string;
}

function ScoreRing({ score }: { score: number }) {
  const r = 54;
  const circ = 2 * Math.PI * r;
  const color = score >= 75 ? COLORS.success : score >= 50 ? COLORS.warning : COLORS.danger;
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <svg width="128" height="128" viewBox="0 0 128 128">
        <circle cx="64" cy="64" r={r} fill="none" stroke={COLORS.border} strokeWidth="10" />
        <circle
          cx="64" cy="64" r={r} fill="none"
          stroke={color} strokeWidth="10"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - score / 100)}
          strokeLinecap="round"
          transform="rotate(-90 64 64)"
          style={{ transition: "stroke-dashoffset 1.2s cubic-bezier(.4,0,.2,1)" }}
        />
        <text x="64" y="60" textAnchor="middle" fill={color} fontSize="28" fontWeight="700" fontFamily={font}>{score}</text>
        <text x="64" y="78" textAnchor="middle" fill={COLORS.muted} fontSize="11" fontFamily={fontSans}>score ATS</text>
      </svg>
    </div>
  );
}

function Tag({ text, type = "found" }: { text: string; type?: "found" | "missing" }) {
  const bg = type === "found" ? "#1A2A0A" : "#2A0A0A";
  const color = type === "found" ? COLORS.success : COLORS.danger;
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 4,
      background: bg, color, border: `0.5px solid ${color}30`,
      borderRadius: 4, padding: "3px 8px", fontSize: 12, fontFamily: font,
      marginRight: 6, marginBottom: 6,
    }}>
      <span style={{ fontSize: 10 }}>{type === "found" ? "✓" : "✗"}</span> {text}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => { navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
      style={{
        background: "transparent", border: `0.5px solid ${COLORS.border}`, borderRadius: 6,
        padding: "4px 10px", color: COLORS.muted, fontFamily: font, fontSize: 11, cursor: "pointer",
      }}
    >
      {copied ? "✓ copiado" : "copiar"}
    </button>
  );
}

export default function Home() {
  const [apiKey, setApiKey] = useState("");
  const [resume, setResume] = useState("");
  const [jobUrl, setJobUrl] = useState("");
  const [jobDesc, setJobDesc] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [activeTab, setActiveTab] = useState("analysis");
  const resultRef = useRef<HTMLDivElement>(null);

  async function analyze() {
    if (!apiKey) { setError("Insira sua chave da API Anthropic."); return; }
    if (!resume.trim()) { setError("Cole seu currículo."); return; }
    if (!jobDesc.trim()) { setError("Cole a descrição da vaga."); return; }
    setError(""); setLoading(true); setResult(null);

    const userMessage = `CURRÍCULO DO CANDIDATO:\n${resume}\n\n---\n\nDESCRIÇÃO DA VAGA:\n${jobDesc}${jobUrl ? `\nURL da vaga: ${jobUrl}` : ""}\n\nAnalise e retorne o JSON.`;

    try {
      const resp = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": apiKey,
          "anthropic-version": "2023-06-01",
          "anthropic-dangerous-direct-browser-access": "true",
        },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 4000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: userMessage }],
        }),
      });

      if (!resp.ok) {
        const err = await resp.json();
        throw new Error(err.error?.message || "Erro na API");
      }

      const data = await resp.json();
      const raw = data.content[0].text.trim().replace(/```json|```/g, "").trim();
      setResult(JSON.parse(raw));
      setActiveTab("analysis");
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
    } catch (e: any) {
      setError("Erro: " + e.message);
    } finally {
      setLoading(false);
    }
  }

  const tabs = [
    { id: "analysis", label: "Análise" },
    { id: "resume", label: "Currículo otimizado" },
    { id: "cover", label: "Carta de apresentação" },
  ];

  const inputStyle = {
    width: "100%", background: COLORS.surface, border: `0.5px solid ${COLORS.border}`,
    borderRadius: 8, padding: "10px 14px", color: COLORS.text,
    fontFamily: fontSans, fontSize: 14, outline: "none", boxSizing: "border-box" as const,
  };

  return (
    <div style={{ background: COLORS.bg, minHeight: "100vh", color: COLORS.text, fontFamily: fontSans }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&family=DM+Sans:wght@400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::placeholder { color: ${COLORS.muted}; opacity: 1; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:none} }
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>

      {/* Header */}
      <div style={{ borderBottom: `0.5px solid ${COLORS.border}`, padding: "0 24px" }}>
        <div style={{ maxWidth: 900, margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: 60 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 28, height: 28, background: COLORS.accent, borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <span style={{ fontFamily: font, fontSize: 14, color: COLORS.bg, fontWeight: 700 }}>cv</span>
            </div>
            <span style={{ fontFamily: font, fontSize: 15, color: COLORS.text }}>curriculo<span style={{ color: COLORS.accent }}>.ia</span></span>
          </div>
          <span style={{ fontFamily: font, fontSize: 11, color: COLORS.muted, background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 20, padding: "3px 10px" }}>
            beta · powered by claude
          </span>
        </div>
      </div>

      <div style={{ maxWidth: 900, margin: "0 auto", padding: "40px 24px 80px" }}>

        {/* Hero */}
        <div style={{ textAlign: "center", marginBottom: 48, animation: "fadeUp 0.6s ease both" }}>
          <div style={{ fontFamily: font, fontSize: 11, color: COLORS.accent, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 16 }}>
            ◆ otimização de currículo com ia
          </div>
          <h1 style={{ fontSize: "clamp(28px, 5vw, 44px)", fontWeight: 600, lineHeight: 1.15, letterSpacing: "-0.03em", marginBottom: 14 }}>
            Passe na triagem ATS.<br />
            <span style={{ color: COLORS.accent }}>Consiga a entrevista.</span>
          </h1>
          <p style={{ color: COLORS.muted, fontSize: 16, maxWidth: 480, margin: "0 auto", lineHeight: 1.6 }}>
            Cole seu currículo e a vaga. A IA analisa a compatibilidade, identifica gaps e reescreve seu currículo para passar nos filtros automáticos.
          </p>
        </div>

        {/* Form */}
        <div style={{ display: "grid", gap: 16 }}>

          {/* API Key */}
          <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: "20px 22px" }}>
            <div style={{ fontFamily: font, fontSize: 11, color: COLORS.accent, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>
              01 — Chave da API Anthropic
            </div>
            <input
              type="password"
              value={apiKey}
              onChange={e => setApiKey(e.target.value)}
              placeholder="sk-ant-api03-..."
              style={inputStyle}
            />
            <p style={{ fontFamily: fontSans, fontSize: 12, color: COLORS.muted, marginTop: 8 }}>
              Sua chave fica apenas no browser. <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" style={{ color: COLORS.accent }}>Obter chave →</a>
            </p>
          </div>

          {/* Resume + Job */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
            <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: "20px 22px" }}>
              <div style={{ fontFamily: font, fontSize: 11, color: COLORS.accent, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>02 — Seu currículo</div>
              <p style={{ fontSize: 12, color: COLORS.muted, marginBottom: 8 }}>Cole o texto completo do seu currículo.</p>
              <textarea value={resume} onChange={e => setResume(e.target.value)}
                placeholder={"João Silva\nEngenheiro de Software\n\nExperiência:\n- 3 anos em React e Node.js\n..."}
                rows={12} style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }} />
            </div>
            <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: "20px 22px" }}>
              <div style={{ fontFamily: font, fontSize: 11, color: COLORS.accent, letterSpacing: "0.12em", textTransform: "uppercase", marginBottom: 10 }}>03 — Descrição da vaga</div>
              <input type="text" value={jobUrl} onChange={e => setJobUrl(e.target.value)}
                placeholder="URL da vaga (opcional)" style={{ ...inputStyle, marginBottom: 10 }} />
              <textarea value={jobDesc} onChange={e => setJobDesc(e.target.value)}
                placeholder={"Engenheiro Frontend Sênior\n\nRequisitos:\n- React, TypeScript\n- 5+ anos de experiência\n..."}
                rows={9} style={{ ...inputStyle, resize: "vertical", lineHeight: 1.6 }} />
            </div>
          </div>

          {error && (
            <div style={{ background: "#2A0A0A", border: `0.5px solid ${COLORS.danger}40`, borderRadius: 8, padding: "12px 16px", fontSize: 13, color: COLORS.danger }}>
              {error}
            </div>
          )}

          <button onClick={analyze} disabled={loading} style={{
            background: loading ? COLORS.surface : COLORS.accent,
            color: loading ? COLORS.muted : COLORS.bg,
            border: `0.5px solid ${loading ? COLORS.border : COLORS.accent}`,
            borderRadius: 10, padding: "16px 24px",
            fontFamily: font, fontSize: 14, cursor: loading ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", justifyContent: "center", gap: 10,
          }}>
            {loading ? (
              <>
                <span style={{ display: "inline-block", width: 14, height: 14, border: `2px solid ${COLORS.muted}`, borderTopColor: COLORS.accent, borderRadius: "50%", animation: "spin 0.8s linear infinite" }} />
                analisando com ia...
              </>
            ) : "→ analisar e otimizar currículo"}
          </button>
        </div>

        {/* Results */}
        {result && (
          <div ref={resultRef} style={{ marginTop: 48, animation: "fadeUp 0.6s ease both" }}>
            <div style={{ fontFamily: font, fontSize: 11, color: COLORS.accent, letterSpacing: "0.2em", textTransform: "uppercase", marginBottom: 24, textAlign: "center" }}>
              ◆ resultado da análise
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: 20, background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: 24, marginBottom: 20, alignItems: "start" }}>
              <ScoreRing score={result.ats_score ?? 0} />
              <div>
                <div style={{ marginBottom: 14 }}>
                  <div style={{ fontFamily: font, fontSize: 11, color: COLORS.muted, textTransform: "uppercase", marginBottom: 8 }}>keywords encontradas</div>
                  <div>{(result.keywords_found || []).map((k, i) => <Tag key={i} text={k} type="found" />)}</div>
                </div>
                <div>
                  <div style={{ fontFamily: font, fontSize: 11, color: COLORS.muted, textTransform: "uppercase", marginBottom: 8 }}>keywords ausentes</div>
                  <div>{(result.keywords_missing || []).map((k, i) => <Tag key={i} text={k} type="missing" />)}</div>
                </div>
              </div>
            </div>

            {/* Tabs */}
            <div style={{ display: "flex", borderBottom: `0.5px solid ${COLORS.border}`, marginBottom: 24 }}>
              {tabs.map(t => (
                <button key={t.id} onClick={() => setActiveTab(t.id)} style={{
                  background: "transparent", border: "none",
                  borderBottom: `2px solid ${activeTab === t.id ? COLORS.accent : "transparent"}`,
                  padding: "12px 18px", color: activeTab === t.id ? COLORS.accent : COLORS.muted,
                  fontFamily: font, fontSize: 12, cursor: "pointer", textTransform: "uppercase",
                }}>
                  {t.label}
                </button>
              ))}
            </div>

            {activeTab === "analysis" && (
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: "18px 20px" }}>
                  <div style={{ fontFamily: font, fontSize: 11, color: COLORS.success, textTransform: "uppercase", marginBottom: 14 }}>pontos fortes</div>
                  {(result.strengths || []).map((s, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                      <span style={{ color: COLORS.success, fontFamily: font }}>+</span>
                      <span style={{ fontSize: 13, lineHeight: 1.6 }}>{s}</span>
                    </div>
                  ))}
                </div>
                <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, padding: "18px 20px" }}>
                  <div style={{ fontFamily: font, fontSize: 11, color: COLORS.warning, textTransform: "uppercase", marginBottom: 14 }}>melhorias recomendadas</div>
                  {(result.improvements || []).map((s, i) => (
                    <div key={i} style={{ display: "flex", gap: 10, marginBottom: 12 }}>
                      <span style={{ color: COLORS.warning, fontFamily: font }}>!</span>
                      <span style={{ fontSize: 13, lineHeight: 1.6 }}>{s}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === "resume" && (
              <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderBottom: `0.5px solid ${COLORS.border}` }}>
                  <span style={{ fontFamily: font, fontSize: 11, color: COLORS.muted }}>currículo_otimizado.txt</span>
                  <CopyButton text={result.optimized_resume || ""} />
                </div>
                <pre style={{ padding: "18px 20px", fontFamily: fontSans, fontSize: 13, lineHeight: 1.75, color: COLORS.text, whiteSpace: "pre-wrap", wordBreak: "break-word", margin: 0 }}>
                  {result.optimized_resume}
                </pre>
              </div>
            )}

            {activeTab === "cover" && (
              <div style={{ background: COLORS.surface, border: `0.5px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "12px 18px", borderBottom: `0.5px solid ${COLORS.border}` }}>
                  <span style={{ fontFamily: font, fontSize: 11, color: COLORS.muted }}>carta_de_apresentacao.txt</span>
                  <CopyButton text={result.cover_letter || ""} />
                </div>
                <div style={{ padding: "18px 20px", fontSize: 14, lineHeight: 1.8 }}>
                  {result.cover_letter}
                </div>
              </div>
            )}

            <button onClick={() => { setResult(null); setActiveTab("analysis"); }} style={{
              marginTop: 20, background: "transparent", border: `0.5px solid ${COLORS.border}`,
              borderRadius: 8, padding: "10px 18px", color: COLORS.muted,
              fontFamily: font, fontSize: 12, cursor: "pointer",
            }}>
              ← nova análise
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
