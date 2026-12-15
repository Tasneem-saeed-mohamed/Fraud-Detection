import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { PieChart, Pie, Cell, ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip } from "recharts";
import {
  Fingerprint, LayoutDashboard, ScanSearch, FileSpreadsheet, ShieldCheck, Settings,
  Sun, Moon, Bell, ArrowUpRight, Activity, Upload, ChevronRight, Zap, Menu, X,
  RotateCcw, AlertCircle, Loader2, CheckCircle2, ChevronDown, Download, Wand2,
  ArrowUpDown, Search,
} from "lucide-react";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8000";
const SAMPLE_URL = "/samples/TRACE_Sample_Transactions.csv";
const NAV = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Single Analysis", icon: ScanSearch },
  { label: "CSV Analysis", icon: FileSpreadsheet },
];
const SAMPLE_ROW = {
  Time: 120, Amount: 33.27,
  V: [-1.039984,0.750451,0.940565,-1.951035,-1.30218,0.12784,-0.316243,-0.016801,-0.853044,0.879398,0.777792,0.066031,1.127241,0.467509,-0.859292,0.368751,-0.958883,0.87845,-0.049926,-0.184862,-0.68093,1.222541,-0.154529,-0.428328,-0.352134,0.532309,0.365444,0.412733],
};
const blankV = () => Object.fromEntries(Array.from({ length: 28 }, (_, i) => [`V${i + 1}`, "0"]));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const wait = async (p, ms = 1500) => (await Promise.all([p, sleep(ms)]))[0];

function risk(p) {
  if (p < 0.2) return { label: "VERY LOW", color: "var(--ok)" };
  if (p < 0.5) return { label: "LOW", color: "var(--ok)" };
  if (p < 0.8) return { label: "HIGH", color: "var(--warn)" };
  return { label: "CRITICAL", color: "var(--bad)" };
}

function useCount(target, dur = 1300) {
  const [v, setV] = useState(0);
  useEffect(() => {
    let raf, s;
    const f = (n) => {
      s ??= n;
      const p = Math.min(1, (n - s) / dur);
      setV(target * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [target, dur]);
  return v;
}

function Counter({ value, decimals = 0, suffix = "" }) {
  const v = useCount(value);
  return <>{v.toFixed(decimals)}{suffix}</>;
}

function Gauge({ prob, idle }) {
  const pct = useCount(prob * 100);
  const r = 78, C = 2 * Math.PI * r;
  const { color, label } = idle ? { color: "var(--muted)", label: "AWAITING SCAN" } : risk(pct / 100);
  return (
    <div className="relative mx-auto" style={{ width: 210, height: 210 }}>
      <svg viewBox="0 0 200 200" width="210" height="210" style={{ transform: "rotate(-90deg)" }}>
        <circle cx="100" cy="100" r={r} fill="none" stroke="var(--line)" strokeWidth="12" />
        <circle cx="100" cy="100" r="95" fill="none" stroke="var(--bad)" strokeOpacity=".4" strokeWidth="2" strokeDasharray="1 7" strokeLinecap="round" />
        <circle cx="100" cy="100" r={r} fill="none" stroke={color} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - pct / 100)}
          className="gauge-neon" style={{ filter: `drop-shadow(0 0 6px ${color}) drop-shadow(0 0 18px ${color})` }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">
        <div>
          <div className="text-4xl font-bold" style={{ color }}>{idle ? "--" : `${pct.toFixed(1)}%`}</div>
          <div className="font-mono text-[10px] tracking-[.2em] mt-1" style={{ color }}>{label}</div>
        </div>
      </div>
    </div>
  );
}

function ErrorBox({ msg }) {
  if (!msg) return null;
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}
      className="mt-5 p-4 rounded-xl flex gap-2 items-start"
      style={{ background: "color-mix(in srgb,var(--bad) 12%,transparent)", color: "var(--bad)" }}>
      <AlertCircle size={18} className="shrink-0" /><p className="text-sm">{msg}</p>
    </motion.div>
  );
}

function SingleAnalysis() {
  const [time, setTime] = useState("0");
  const [amount, setAmount] = useState("0");
  const [open, setOpen] = useState(false);
  const [v, setV] = useState(blankV());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState(null);
  const [log, setLog] = useState([]);

  const fillSample = () => {
    setTime(String(SAMPLE_ROW.Time)); setAmount(String(SAMPLE_ROW.Amount));
    setV(Object.fromEntries(SAMPLE_ROW.V.map((x, i) => [`V${i + 1}`, String(x)])));
    setResult(null); setError("");
  };
  const reset = () => { setTime("0"); setAmount("0"); setV(blankV()); setResult(null); setError(""); };

  const submit = async (e) => {
    e.preventDefault(); setError(""); setResult(null);
    const values = { Time: time, ...v, Amount: amount };
    if (Object.values(values).some((x) => String(x).trim() === "" || !Number.isFinite(Number(x)))) {
      setError("Please enter valid numeric values in all fields."); return;
    }
    const payload = Object.fromEntries(Object.entries(values).map(([k, x]) => [k, Number(x)]));
    setLoading(true);
    try {
      const body = await wait((async () => {
        const res = await fetch(`${API_URL}/api/predict-single`, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        const b = await res.json();
        if (!res.ok) throw new Error(typeof b.detail === "string" ? b.detail : "Prediction failed.");
        return b;
      })());
      setResult(body);
      setLog((h) => [{ t: new Date().toLocaleTimeString(), amount: payload.Amount, time: payload.Time, p: body.fraud_probability, pred: body.prediction }, ...h].slice(0, 5));
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Could not connect to the backend. Is the server running on port 8000?" : err.message);
    } finally { setLoading(false); }
  };

  const p = Number(result?.fraud_probability ?? 0);
  const fraud = result?.prediction === "Fraud";

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">INSTANT TRANSACTION SCREENING</p>
        <h1 className="text-2xl font-semibold mt-2">Single Transaction Analysis</h1>
        <p className="muted-text text-sm mt-2">Submit one transaction and evaluate its fraud risk.</p>
      </div>
      <div className="grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <form onSubmit={submit} className="panel p-5 md:p-7">
          {loading && <div className="scan-overlay"><span className="section-label">SCANNING TRANSACTION...</span></div>}
          <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="feature-icon"><Fingerprint size={23} /></div>
              <div><p className="section-label">TRANSACTION INPUT</p><h2 className="font-semibold mt-1">Enter transaction features</h2></div>
            </div>
            <button type="button" onClick={fillSample} className="icon-button text-sm"><Wand2 size={16} />Fill sample</button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <label><span className="text-sm font-medium">Time</span>
              <input className="field" type="number" step="any" value={time} onChange={(e) => setTime(e.target.value)} /></label>
            <label><span className="text-sm font-medium">Amount</span>
              <input className="field" type="number" min="0" step="any" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          </div>
          <button type="button" onClick={() => setOpen(!open)} className="flex items-center gap-2 mt-7 text-sm font-semibold">
            <ChevronDown size={17} className={`transition-transform ${open ? "rotate-180" : ""}`} />
            Advanced PCA Features (V1-V28)
          </button>
          <AnimatePresence initial={false}>
            {open && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <p className="muted-text text-xs my-4 leading-relaxed">
                  V1-V28 are PCA-transformed features from the dataset. They cannot be calculated from Time and Amount alone.
                  The zero values are demo defaults only. Press "Fill sample" to load a real row.
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                  {Object.keys(v).map((n) => (
                    <label key={n}><span className="text-xs muted-text">{n}</span>
                      <input className="field !p-2 text-sm" type="number" step="any" value={v[n]} onChange={(e) => setV({ ...v, [n]: e.target.value })} /></label>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          <ErrorBox msg={error} />
          <div className="flex flex-wrap gap-3 mt-7">
            <button type="submit" disabled={loading} className="primary-button">
              {loading ? <><Loader2 size={17} className="animate-spin" />Analyzing...</> : <><Fingerprint size={18} />Analyze Transaction<ArrowUpRight size={17} /></>}
            </button>
            <button type="button" onClick={reset} disabled={loading} className="icon-button px-4"><RotateCcw size={16} />Reset</button>
          </div>
        </form>

        <div className="panel gauge-card p-6 flex flex-col min-h-[340px]">
          <p className="section-label">FRAUD PROBABILITY</p>
          <div className="mt-4"><Gauge prob={p} idle={!result} /></div>
          <AnimatePresence mode="wait">
            {result ? (
              <motion.div key="v" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                className="mt-5 rounded-xl p-4 flex items-center justify-between gap-3"
                style={{ background: `color-mix(in srgb,${fraud ? "var(--bad)" : "var(--ok)"} 10%,transparent)`, border: `1px solid color-mix(in srgb,${fraud ? "var(--bad)" : "var(--ok)"} 35%,transparent)` }}>
                <div>
                  <p className="section-label" style={{ color: "var(--muted)" }}>VERDICT</p>
                  <h2 className="text-3xl font-bold" style={{ color: fraud ? "var(--bad)" : "var(--ok)" }}>{result.prediction}</h2>
                  <p className="muted-text text-xs mt-1">Time {log[0]?.time} - Amount {log[0]?.amount}</p>
                </div>
                <motion.div animate={fraud ? { x: [0, -5, 5, -3, 3, 0] } : {}} transition={{ delay: 1.2, duration: .5 }}
                  className="grid place-items-center w-12 h-12 rounded-xl" style={{ color: fraud ? "var(--bad)" : "var(--ok)", border: "1px solid currentColor" }}>
                  {fraud ? <AlertCircle size={24} /> : <CheckCircle2 size={24} />}
                </motion.div>
              </motion.div>
            ) : (
              <motion.p key="idle" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center muted-text text-[10px] mt-6 font-mono tracking-[.2em]">
                XGBOOST - 30 FEATURES - READY FOR SCREENING
              </motion.p>
            )}
          </AnimatePresence>
          {result?.reasons?.length > 0 && (() => {
            const mx = Math.max(...result.reasons.map((r) => Math.abs(r.impact)), 1e-9);
            return (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: .5 }} className="mt-6">
                <p className="section-label mb-1">WHY THIS DECISION</p>
                <p className="muted-text text-[11px] mb-3">Red pushes toward Fraud, green toward Legitimate.</p>
                {result.reasons.map((r) => (
                  <div key={r.feature} className="flex items-center gap-3 py-1.5 text-xs">
                    <span className="w-16 font-mono">{r.feature}</span>
                    <div className="bar-track flex-1">
                      <motion.div initial={{ width: 0 }} animate={{ width: `${(Math.abs(r.impact) / mx) * 100}%` }} transition={{ duration: .8, delay: .6 }}
                        style={{ height: "100%", borderRadius: 9, background: r.impact > 0 ? "var(--bad)" : "var(--ok)" }} />
                    </div>
                    <span className="w-14 text-right" style={{ color: r.impact > 0 ? "var(--bad)" : "var(--ok)" }}>{r.impact > 0 ? "+" : ""}{r.impact.toFixed(2)}</span>
                  </div>
                ))}
              </motion.div>
            );
          })()}
          {log.length > 0 && (
            <div className="mt-6 pt-4" style={{ borderTop: "1px solid var(--line)" }}>
              <p className="section-label mb-2">RECENT SCANS</p>
              {log.map((l, i) => (
                <div key={i} className="flex justify-between text-xs py-1.5">
                  <span className="muted-text">{l.t} - {l.amount}</span>
                  <span style={{ color: l.pred === "Fraud" ? "var(--bad)" : "var(--ok)" }}>{l.pred} {(l.p * 100).toFixed(1)}%</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function downloadResults(rows) {
  const head = "transaction,time,amount,prediction,fraud_probability";
  const body = rows.map((r) => [r.transaction, r.time ?? "", r.amount ?? "", r.prediction, r.fraud_probability].join(","));
  const url = URL.createObjectURL(new Blob([[head, ...body].join("\n")], { type: "text/csv" }));
  const a = Object.assign(document.createElement("a"), { href: url, download: "trace_results.csv" });
  a.click(); URL.revokeObjectURL(url);
}

function Stat({ label, value, color, decimals, suffix }) {
  return (
    <div className="panel p-5">
      <p className="muted-text text-xs">{label}</p>
      <h3 className="text-3xl font-bold mt-3" style={{ color }}><Counter value={value} decimals={decimals} suffix={suffix} /></h3>
    </div>
  );
}

function CSVAnalysis() {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("All");
  const [sort, setSort] = useState("desc");
  const [limit, setLimit] = useState(25);
  const [drag, setDrag] = useState(false);

  const pick = (f) => {
    setError(""); setData(null);
    if (!f) return setFile(null);
    if (!f.name.toLowerCase().endsWith(".csv")) { setFile(null); return setError("Please select a CSV file only."); }
    if (f.size === 0) { setFile(null); return setError("This file is empty."); }
    setFile(f);
  };

  const upload = (e) => { e.preventDefault(); if (!file) return setError("Please choose a CSV file first."); analyze(file); };
  const demo = async () => {
    try {
      const r = await fetch(SAMPLE_URL);
      const f = new File([await r.blob()], "TRACE_Sample_Transactions.csv", { type: "text/csv" });
      setFile(f); analyze(f);
    } catch { setError("Could not load the sample file."); }
  };
  const analyze = async (f) => {
    setLoading(true); setError(""); setData(null);
    try {
      const body = await wait((async () => {
        const fd = new FormData(); fd.append("file", f);
        const res = await fetch(`${API_URL}/api/predict`, { method: "POST", body: fd });
        const b = await res.json();
        if (!res.ok) throw new Error(typeof b.detail === "string" ? b.detail : "CSV analysis failed.");
        return b;
      })(), 1800);
      setData(body); setFilter("All"); setLimit(25);
    } catch (err) {
      setError(err.message === "Failed to fetch" ? "Could not connect to the backend. Is the server running on port 8000?" : err.message);
    } finally { setLoading(false); }
  };

  const reset = () => { setFile(null); setData(null); setError(""); setFilter("All"); };
  const results = data?.results || [];
  const rows = useMemo(() => {
    let r = filter === "All" ? results : results.filter((x) => x.prediction === filter);
    if (sort !== "idx") r = [...r].sort((a, b) => sort === "desc" ? b.fraud_probability - a.fraud_probability : a.fraud_probability - b.fraud_probability);
    return r;
  }, [results, filter, sort]);
  const hist = useMemo(() => Array.from({ length: 10 }, (_, i) => ({
    b: `${i * 10}-${i * 10 + 10}%`, c: risk((i * 10 + 5) / 100).color,
    n: results.filter((r) => { const p = r.fraud_probability * 100; return p >= i * 10 && (i === 9 ? p <= 100 : p < i * 10 + 10); }).length,
  })), [results]);
  const rate = data ? (data.fraud_count / Math.max(1, data.total_transactions)) * 100 : 0;
  const pie = data ? [{ n: "Fraud", v: data.fraud_count, c: "var(--bad)" }, { n: "Legitimate", v: data.legitimate_count, c: "var(--ok)" }] : [];

  return (
    <div className="space-y-6">
      <div>
        <p className="section-label">BATCH TRANSACTION SCREENING</p>
        <h1 className="text-2xl font-semibold mt-2">CSV Analysis</h1>
        <p className="muted-text text-sm mt-2">Upload a transaction dataset and analyze multiple records in one process.</p>
      </div>

      <div className="panel p-5 md:p-7">
        {loading && <div className="scan-overlay"><span className="section-label">SCANNING {file?.name?.toUpperCase()}...</span></div>}
        <div className="flex items-center justify-between gap-3 mb-6 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="feature-icon"><FileSpreadsheet size={23} /></div>
            <div><p className="section-label">DATASET INPUT</p><h2 className="font-semibold mt-1">Upload transaction file</h2></div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <button type="button" onClick={demo} disabled={loading} className="primary-button !py-2 text-sm"><Zap size={16} />Demo mode</button>
            <a href={SAMPLE_URL} download className="icon-button text-sm"><Download size={16} />Download sample CSV</a>
          </div>
        </div>
        <form onSubmit={upload}>
          <label htmlFor="csv-upload"
            onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); pick(e.dataTransfer.files?.[0]); }}
            className="block rounded-2xl p-8 text-center cursor-pointer transition-all"
            style={{ border: `2px dashed ${drag ? "var(--a)" : "var(--line)"}`, background: drag ? "color-mix(in srgb,var(--a) 8%,transparent)" : "transparent" }}>
            <Upload size={30} className="mx-auto mb-4" style={{ color: "var(--a)" }} />
            <p className="font-semibold break-all">{file ? file.name : "Drop a CSV here or click to browse"}</p>
            <p className="muted-text text-xs mt-2">{file ? `${(file.size / 1024).toFixed(1)} KB` : "Required: Time, V1...V28, Amount (Class is ignored)"}</p>
            <input id="csv-upload" type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ""; }} />
          </label>
          <ErrorBox msg={error} />
          <div className="flex flex-wrap gap-3 mt-6">
            <button type="submit" disabled={!file || loading} className="primary-button">
              {loading ? <><Loader2 size={17} className="animate-spin" />Analyzing file...</> : <><Fingerprint size={18} />Analyze CSV<ArrowUpRight size={17} /></>}
            </button>
            <button type="button" onClick={reset} disabled={loading} className="icon-button px-4"><RotateCcw size={16} />Reset</button>
          </div>
        </form>
      </div>

      {data && (
        <motion.div initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} className="space-y-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Stat label="Total Transactions" value={data.total_transactions} />
            <Stat label="Fraud Detected" value={data.fraud_count} color="var(--bad)" />
            <Stat label="Legitimate" value={data.legitimate_count} color="var(--ok)" />
            <Stat label="Fraud Rate" value={rate} decimals={1} suffix="%" color="var(--warn)" />
          </div>

          <div className="panel p-5">
            <p className="section-label">RISK DISTRIBUTION</p>
            <div style={{ height: 170 }}>
              <ResponsiveContainer>
                <BarChart data={hist}>
                  <XAxis dataKey="b" tick={{ fontSize: 10, fill: "var(--muted)" }} axisLine={false} tickLine={false} />
                  <YAxis hide scale="sqrt" />
                  <Tooltip cursor={{ fill: "var(--soft)" }} contentStyle={{ background: "var(--panel)", border: "1px solid var(--line)", borderRadius: 10 }} />
                  <Bar dataKey="n" name="Transactions" radius={[6, 6, 0, 0]} animationDuration={1000}>
                    {hist.map((h) => <Cell key={h.b} fill={h.c} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_2.2fr]">
            <div className="panel p-5">
              <p className="section-label">DISTRIBUTION</p>
              <div style={{ height: 190 }}>
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={pie} dataKey="v" innerRadius={55} outerRadius={80} paddingAngle={4} stroke="none" animationDuration={1200}>
                      {pie.map((s) => <Cell key={s.n} fill={s.c} />)}
                    </Pie>
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex justify-center gap-4 text-xs muted-text">
                {pie.map((s) => <span key={s.n} className="flex items-center gap-1.5"><i style={{ background: s.c, width: 8, height: 8, borderRadius: 9 }} />{s.n}</span>)}
              </div>
            </div>

            <div className="panel p-5">
              <div className="flex flex-wrap justify-between items-center gap-3 mb-4">
                <div><p className="section-label">TRANSACTION RECORDS</p><h3 className="font-semibold mt-1">Detailed predictions</h3></div>
                <button type="button" onClick={() => downloadResults(rows)} className="icon-button text-sm"><Download size={16} />Export results</button>
              </div>
              <div className="flex flex-wrap gap-2 mb-4">
                {["All", "Fraud", "Legitimate"].map((f) => (
                  <button key={f} type="button" onClick={() => { setFilter(f); setLimit(25); }}
                    className="px-4 py-2 rounded-lg text-xs font-semibold"
                    style={filter === f ? { background: "color-mix(in srgb,var(--a) 18%,transparent)", color: "var(--a)", border: "1px solid var(--a)" } : { background: "var(--soft)", border: "1px solid var(--line)", color: "var(--muted)" }}>
                    {f}
                  </button>
                ))}
                <button type="button" onClick={() => setSort(sort === "desc" ? "asc" : "desc")} className="icon-button text-xs ml-auto">
                  <ArrowUpDown size={14} />{sort === "desc" ? "Riskiest first" : "Safest first"}
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead><tr><th className="th">#</th><th className="th">TIME</th><th className="th">AMOUNT</th><th className="th">PREDICTION</th><th className="th">FRAUD PROBABILITY</th></tr></thead>
                  <tbody>
                    {rows.slice(0, limit).map((r, i) => {
                      const p = Number(r.fraud_probability), { color } = risk(p);
                      return (
                        <motion.tr key={r.transaction} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: Math.min(i, 12) * 0.03 }}>
                          <td className="td muted-text">{r.transaction}</td>
                          <td className="td">{r.time ?? "-"}</td>
                          <td className="td">{r.amount ?? "-"}</td>
                          <td className="td"><span className="px-3 py-1 rounded-lg text-xs font-semibold"
                            style={{ background: `color-mix(in srgb,${r.prediction === "Fraud" ? "var(--bad)" : "var(--ok)"} 15%,transparent)`, color: r.prediction === "Fraud" ? "var(--bad)" : "var(--ok)" }}>{r.prediction}</span></td>
                          <td className="td"><div className="flex items-center gap-3">
                            <div className="bar-track flex-1"><motion.div initial={{ width: 0 }} animate={{ width: `${p * 100}%` }} transition={{ duration: .9 }} style={{ height: "100%", background: color, borderRadius: 9 }} /></div>
                            <span className="w-14 text-right">{(p * 100).toFixed(2)}%</span></div></td>
                        </motion.tr>
                      );
                    })}
                    {rows.length === 0 && <tr><td colSpan="5" className="td text-center muted-text">No transactions in this category.</td></tr>}
                  </tbody>
                </table>
              </div>
              {rows.length > limit && (
                <button type="button" onClick={() => setLimit(limit + 25)} className="icon-button text-xs mx-auto mt-4">Show more ({rows.length - limit} left)</button>
              )}
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
}

function ModeCard({ icon: Icon, tag, title, text, foot, onClick }) {
  return (
    <motion.button whileHover={{ y: -5 }} whileTap={{ scale: .99 }} onClick={onClick} className="analysis-card text-left p-6">
      <div className="flex justify-between"><div className="feature-icon"><Icon size={23} /></div><ArrowUpRight size={19} className="muted-text" /></div>
      <p className="section-label mt-6">{tag}</p>
      <h3 className="text-xl font-semibold mt-2">{title}</h3>
      <p className="muted-text text-sm mt-2 leading-relaxed">{text}</p>
      <div className="card-footer mt-7"><span>{foot}</span><span className="flex items-center gap-1">Explore <ChevronRight size={15} /></span></div>
    </motion.button>
  );
}

function Overview({ go }) {
  return (
    <div className="grid gap-5 xl:grid-cols-[1fr_380px]">
      <div className="space-y-5 min-w-0">
        <div className="hero-panel relative overflow-hidden p-6 md:p-10">
          <div className="relative z-10 max-w-2xl">
            <div className="eyebrow mb-5"><span className="status-dot" />INTELLIGENT FRAUD DETECTION</div>
            <h1 className="hero-title">See beyond the<br /><span>transaction.</span></h1>
            <p className="hero-description mt-4 max-w-lg">Analyze transaction patterns, identify suspicious activity, and make every signal count with AI-powered intelligence.</p>
            <button className="primary-button mt-7" onClick={() => go("Single Analysis")}>Start analyzing<ArrowUpRight size={17} /></button>
          </div>
          <div className="hero-art" aria-hidden="true">
            <div className="scan-ring" /><div className="scan-ring ring-two" /><div className="scan-ring ring-three" />
            <Fingerprint className="fingerprint-art" /><div className="scan-line" />
            <span className="threat-tag">ALERT - 87%</span><span className="scan-tag">TRACE / SCAN 001</span>
          </div>
          <div className="hero-corner">01 - INTELLIGENCE</div>
        </div>
        <div className="section-heading">
          <div><p className="section-label">ANALYSIS CENTER</p><h2 className="text-xl font-semibold mt-2">Choose your analysis mode</h2></div>
          <span className="mode-count">02 MODES AVAILABLE</span>
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <ModeCard icon={ScanSearch} tag="MODE 01 / INSTANT CHECK" title="Single Transaction" text="Enter transaction features and watch the risk gauge evaluate fraud probability instantly." foot="MANUAL ANALYSIS" onClick={() => go("Single Analysis")} />
          <ModeCard icon={FileSpreadsheet} tag="MODE 02 / BATCH PROCESSING" title="CSV File Analysis" text="Upload a dataset, scan hundreds of transactions, and export the ranked results." foot="BATCH ANALYSIS" onClick={() => go("CSV Analysis")} />
        </div>
      </div>
      <div className="space-y-4 min-w-0">
        <div className="grid grid-cols-2 gap-4">
          <Stat label="Sample Transactions" value={100} />
          <Stat label="Fraud in Sample" value={25} color="var(--bad)" />
          <Stat label="Legitimate" value={75} color="var(--ok)" />
          <Stat label="Input Features" value={30} color="var(--a)" />
        </div>
        <div className="panel p-5">
          <div className="flex items-center justify-between">
            <div><p className="section-label">MODEL STATUS</p><h3 className="font-semibold mt-2">Detection engine</h3></div>
            <div className="engine-icon"><Activity size={21} /></div>
          </div>
          <div className="flex flex-wrap gap-2 mt-5">
            <span className="tech-chip"><Zap size={13} /> XGBoost</span><span className="tech-chip">RobustScaler</span><span className="tech-chip">30 Features</span>
          </div>
        </div>
        <div className="panel p-5">
          <div className="flex items-start gap-3"><div className="feature-icon"><Download size={21} /></div>
            <div><p className="section-label">NEW TO TRACE?</p><h3 className="font-semibold mt-1">Try sample data</h3></div></div>
          <p className="muted-text text-xs leading-relaxed mt-3">Download a ready-to-use CSV of 100 transactions and see TRACE in action.</p>
          <a className="sample-link mt-4" href={SAMPLE_URL} download>Download sample CSV<ArrowUpRight size={15} /></a>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [dark, setDark] = useState(true);
  const [active, setActive] = useState("Overview");
  const [menu, setMenu] = useState(false);
  const go = (l) => { setActive(l); setMenu(false); };
  const [api, setApi] = useState(null);
  useEffect(() => {
    let on = true;
    const ping = () => fetch(`${API_URL}/health`).then((r) => on && setApi(r.ok)).catch(() => on && setApi(false));
    ping(); const t = setInterval(ping, 8000);
    return () => { on = false; clearInterval(t); };
  }, []);

  return (
    <div className={dark ? "dark" : "light"}>
      <div className="app-shell flex">
        <AnimatePresence>
          {menu && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-40 bg-black/60 md:hidden" onClick={() => setMenu(false)} />}
        </AnimatePresence>
        <aside className={`sidebar fixed md:sticky top-0 left-0 z-50 h-screen w-[255px] shrink-0 flex flex-col p-5 transition-transform duration-300 ${menu ? "translate-x-0" : "-translate-x-full"} md:translate-x-0`}>
          <div className="flex items-center justify-between mb-12">
            <div className="flex items-center gap-3">
              <div className="brand-icon"><Fingerprint size={25} /></div>
              <div><h1 className="text-xl font-bold tracking-[0.18em]">TRACE</h1><p className="text-[9px] tracking-[0.25em] opacity-50">TRANSACTION INTELLIGENCE</p></div>
            </div>
            <button className="md:hidden icon-button" onClick={() => setMenu(false)} aria-label="Close menu"><X size={19} /></button>
          </div>
          <p className="section-label">WORKSPACE</p>
          <nav className="flex flex-col gap-2 mt-3">
            {NAV.map(({ label, icon: Icon }) => (
              <button key={label} onClick={() => go(label)} className={`nav-link ${active === label ? "nav-active" : ""}`}>
                <Icon size={19} /><span>{label}</span>{active === label && <ChevronRight size={16} className="ml-auto" />}
              </button>
            ))}
          </nav>
          <div className="sidebar-divider" />
          <p className="section-label">SYSTEM</p>
          <button className={`nav-link mt-3 ${active === "Settings" ? "nav-active" : ""}`} onClick={() => go("Settings")}><Settings size={19} /><span>Settings</span></button>
          <div className="mt-auto">
            <div className="security-card">
              <div className="flex items-center gap-2 mb-2"><ShieldCheck size={18} /><span className="text-xs font-semibold">Protection active</span></div>
              <p className="text-[11px] opacity-80 leading-relaxed">AI-powered transaction screening is ready.</p>
              <div className="flex items-center gap-2 mt-3 text-[10px]"><span className="status-dot" />{api ? "SYSTEM ONLINE" : "SYSTEM OFFLINE"}</div>
            </div>
            <p className="text-[10px] opacity-40 mt-5 text-center tracking-widest">TRACE PLATFORM - V2.0</p>
          </div>
        </aside>

        <main className="min-w-0 flex-1 w-full relative">
          <header className="topbar h-[76px] px-5 md:px-9 flex items-center justify-between sticky top-0 z-30">
            <div className="flex items-center gap-3">
              <button className="icon-button md:hidden" onClick={() => setMenu(true)} aria-label="Open menu"><Menu size={20} /></button>
              <div><p className="text-xs opacity-60">Workspace / {active}</p><h2 className="font-semibold text-sm mt-1">{active}</h2></div>
            </div>
            <div className="flex items-center gap-2 md:gap-3">
              <div className="online-pill hidden sm:flex" style={api === false ? { color: "var(--bad)" } : undefined}><span className="status-dot" style={api === false ? { background: "var(--bad)", boxShadow: "0 0 10px var(--bad)" } : api === null ? { background: "var(--warn)" } : undefined} />{api === null ? "CHECKING API..." : api ? "API CONNECTED" : "API OFFLINE"}</div>
              <button className="icon-button" aria-label="Notifications"><Bell size={18} /></button>
              <button className="icon-button" onClick={() => setDark(!dark)} aria-label="Toggle theme">{dark ? <Sun size={19} /> : <Moon size={19} />}</button>
              <div className="avatar">T</div>
            </div>
          </header>
          <div className="w-full px-5 md:px-10 xl:px-14 py-8">
            <AnimatePresence mode="wait">
              <motion.div key={active} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: .25 }}>
                {active === "Overview" ? <Overview go={go} /> : active === "Single Analysis" ? <SingleAnalysis /> : active === "CSV Analysis" ? <CSVAnalysis /> : (
                  <div className="panel p-6"><h2 className="text-xl font-semibold">{active}</h2><p className="muted-text text-sm mt-2">This section is coming soon.</p></div>
                )}
              </motion.div>
            </AnimatePresence>
            <footer className="footer mt-9 pt-5 pb-3 flex-wrap justify-between gap-3">
              <span>(c) 2026 TRACE - TRANSACTION INTELLIGENCE</span><span>BUILT FOR SMARTER SECURITY</span>
            </footer>
          </div>
        </main>
      </div>
    </div>
  );
}
