import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useLang } from "@/i18n/LanguageContext";
import { useIsMobile } from "@/hooks/use-mobile";
import { tclDcf, ScenarioKey } from "@/data/tclDcf";

/** task9：TCL科技 SOTP-DCF 估值。数据由估值模型导出（src/data/tclDcf.ts），页面内单位统一为亿元 */

// 图表配色：经 dataviz 校验器检查（色觉障碍区分度与对比度均通过）
const BLUE = "#2563eb";
const AMBER = "#d97706";
const NAVY = "#1e3a8a";
const BLUE_LIGHT = "#93b4f3";
const GRID = "#e5e9f0";
const AXIS = "#64748b";

const SCENARIOS: { key: ScenarioKey; label: string; desc: string }[] = [
  {
    key: "bear",
    label: "悲观",
    desc: "悲观：面板价格回落，收入 2027 年零增长、此后每年增长 1%；EBITDA 率降到 16.5%–17%，长期 Capex 率升到 14%，永续增长率 1%。",
  },
  {
    key: "base",
    label: "基准",
    desc: "基准：中尺寸、车载与印刷 OLED 放量，收入增速从 4% 逐年收敛到 2.5%；EBITDA 率 19.5%–20.5%，长期回落到 19% 的跨周期中枢；永续增长率 1.5%。",
  },
  {
    key: "bull",
    label: "乐观",
    desc: "乐观：高端产品占比持续提升，收入增速从 7% 收敛到 3%；EBITDA 率维持在 21.5%–22%，长期 21%，Capex 率降到 10%–12%；永续增长率 2%。",
  },
];

const PEERS = [
  { name: "彩虹股份", beta: 1.286 },
  { name: "京东方A", beta: 0.833 },
  { name: "深天马A", beta: 0.68 },
  { name: "维信诺", beta: 0.539 },
  { name: "TCL科技", beta: 0.527 },
];
const PEER_MEDIAN = 0.757;

/** 与估值模型 WACC 页逐行对应（金额由百万元换算为亿元）；flag = 模型中标黄、需人工判断的假设 */
const WACC_ROWS: { label: string; value: string; basis: string; flag?: boolean; total?: boolean }[] = [
  { label: "无风险利率 Rf", value: "1.56%", basis: "10 年期国债即期收益率，2026-12-01" },
  { label: "股权风险溢价 ERP", value: "6.00%", basis: "A 股常用区间 5.5%–7%", flag: true },
  {
    label: "公司特有风险溢价（周期/资本开支）",
    value: "0.00%",
    basis: "已用可比公司 Beta 反映面板周期风险，再加溢价会重复计算；若改用 TCL 自身 Beta，建议设为 2%",
    flag: true,
  },
  { label: "TCL科技 原始 Beta", value: "0.954", basis: "104 周周收益率对沪深 300 回归" },
  { label: "调整 Beta（Blume）", value: "0.969", basis: "0.67 × 原始 Beta + 0.33" },
  { label: "合并有息负债 D（亿元，9M26）", value: "1,553.8", basis: "2026-09-30" },
  { label: "TCL科技 总市值（亿元）", value: "1,055.6", basis: "2026-12-01 收盘" },
  { label: "少数股东权益账面（亿元，近似其市值）", value: "543.3", basis: "合并有息负债对应全体股东，所以 E 加回少数股东" },
  { label: "合并 D / E", value: "97.2%", basis: "D ÷（总市值 + 少数股东权益）" },
  { label: "税率", value: "15.0%", basis: "华星主要经营主体为高新技术企业" },
  {
    label: "去杠杆 Beta βu（选用）",
    value: "0.757",
    basis: "选用面板可比公司中位数；TCL 自身按上面三行去杠杆约为 0.53，未选用",
  },
  { label: "目标 D / (D+E)", value: "40.0%", basis: "参考华星等有息负债规模", flag: true },
  { label: "目标 D / E", value: "66.7%", basis: "40% ÷ 60%" },
  { label: "再杠杆 Beta βL", value: "1.185", basis: "Hamada：βu × (1 + (1−t) × D/E)" },
  { label: "股权成本 Ke", value: "8.68%", basis: "Rf + βL × ERP + 特有风险溢价" },
  { label: "2025 利息费用（亿元）", value: "49.5", basis: "财务费用中的利息费用" },
  { label: "2024/2025 平均有息负债（亿元）", value: "1,703.9", basis: "2024、2025 年末有息负债的平均值" },
  { label: "税前债务成本 Kd", value: "2.91%", basis: "利息费用 ÷ 平均有息负债" },
  { label: "税后债务成本", value: "2.47%", basis: "税前 Kd × (1 − 15%)" },
  { label: "WACC", value: "6.19%", basis: "60% × Ke + 40% × 税后 Kd", total: true },
];

const cardClass = "min-w-0 rounded-xl border border-primary/20 bg-card p-5";
const textPanelClass =
  "space-y-3 rounded-lg border border-primary/20 bg-background p-4 text-sm text-muted-foreground leading-relaxed [text-wrap:pretty]";
const chartBoxClass = "min-w-0 rounded-lg border border-primary/20 bg-background p-3";
const thClass = "py-2 px-3 font-medium text-primary/90 whitespace-nowrap";
const tdClass = "py-2 px-3 whitespace-nowrap";

const yi = (v: number) => v / 100; // 百万元 → 亿元
const fmt = (v: number, d = 1) =>
  v.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const pct = (v: number, d = 1) => `${(v * 100).toFixed(d)}%`;
const signed = (v: number, d = 1) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${fmt(Math.abs(v), d)}`;

const reduceMotion =
  typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
const anim = { isAnimationActive: !reduceMotion, animationDuration: 450 };

/** 统一样式的悬停提示框 */
const ChartTip = ({
  active,
  payload,
  label,
  rows,
}: {
  active?: boolean;
  payload?: { payload: Record<string, unknown> }[];
  label?: string;
  rows: (p: Record<string, unknown>) => { name: string; value: string; color?: string }[];
}) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-border bg-card px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold text-foreground">{(p.tipLabel as string) ?? label}</div>
      {rows(p).map((r) => (
        <div key={r.name} className="flex items-center justify-between gap-4 text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {r.color && <span className="inline-block h-2 w-2 rounded-sm" style={{ background: r.color }} />}
            {r.name}
          </span>
          <span className="font-mono tabular-nums text-foreground">{r.value}</span>
        </div>
      ))}
    </div>
  );
};

/** 敏感性热力图配色：以现价为中点，高于现价为蓝、低于现价为橙，中点为灰 */
const mix = (a: number[], b: number[], t: number) => a.map((x, i) => Math.round(x + (b[i] - x) * t));
const heatColor = (v: number, price: number) => {
  const mid = [239, 239, 239];
  if (v >= price) {
    const t = Math.min((v - price) / 7, 1);
    return mix(mid, [37, 99, 235], t);
  }
  const t = Math.min((price - v) / 2.5, 1);
  return mix(mid, [194, 65, 12], t);
};
const textOn = (rgb: number[]) =>
  (0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2]) / 255 < 0.55 ? "#ffffff" : "#1f2937";

type Task9Props = { order: number; title: string; description: string };

const Task9TclDcf = ({ order, title, description }: Task9Props) => {
  const navigate = useNavigate();
  const { tr } = useLang();
  const isMobile = useIsMobile();
  const [key, setKey] = useState<ScenarioKey>("base");
  const s = tclDcf.scenarios[key];
  const price = tclDcf.price;
  const scenarioLabel = tr(SCENARIOS.find((x) => x.key === key)!.label);

  // ── KPI ──
  const kpis = [
    { label: "每股内在价值", value: `${fmt(s.perShare, 2)}`, note: "元／股，估值时点 2026-12-31" },
    { label: "相对现价", value: `${s.upside >= 0 ? "+" : "−"}${pct(Math.abs(s.upside), 0)}`, note: "现价 4.81 元（2026-12-01）" },
    { label: "华星等 企业价值", value: fmt(yi(s.ev), 0), note: "亿元，FCFF-DCF" },
    { label: "隐含 EV / 2027E EBITDA", value: `${fmt(s.evEbitda, 1)}x`, note: "终值占 EV {tv}" },
  ];

  // ── 收入与利润率 ──
  const hist = tclDcf.hist;
  const revData = [
    ...hist.map((h) => ({ y: h.y, rev: yi(h.rev), kind: h.y.endsWith("A") ? "actual" : "est" })),
    ...s.rows.map((r) => ({ y: r.y, rev: yi(r.rev), kind: "fcst" })),
  ].map((d, i, arr) => ({ ...d, growth: i === 0 ? null : d.rev / arr[i - 1].rev - 1 }));
  const marginData = [
    ...hist.map((h) => ({ y: h.y, ebitda: h.ebitda / h.rev, ebit: h.ebit / h.rev, da: h.da / h.rev, capex: h.capex / h.rev })),
    ...s.rows.map((r) => ({ y: r.y, ebitda: r.ebitda / r.rev, ebit: r.ebit / r.rev, da: r.da / r.rev, capex: r.capex / r.rev })),
    {
      y: "终值",
      ebitda: s.terminal.ebitda / s.terminal.rev,
      ebit: s.terminal.ebit / s.terminal.rev,
      da: s.terminal.da / s.terminal.rev,
      capex: s.terminal.capex / s.terminal.rev,
    },
  ].map((d) => ({ ...d, y: d.y === "终值" ? tr("终值") : d.y }));

  // ── FCFF ──
  const fcffData = s.rows.map((r) => ({ y: r.y, fcff: yi(r.fcff), pv: yi(r.pv) }));

  // ── SOTP 瀑布 ──
  const b = s.bridge;
  const steps = [
    { name: "华星等 EV", v: s.ev, kind: "total" },
    { name: "净负债", v: b.netDebt, kind: "step" },
    { name: "少数股东", v: b.minority, kind: "step" },
    { name: "长期股权投资", v: b.ltei, kind: "step" },
    { name: "TCL中环 29.91%", v: b.zh, kind: "step" },
    { name: "中环领先 9.19%", v: b.zhlx, kind: "step" },
  ];
  let cum = 0;
  const waterfall = steps.map((st) => {
    const start = st.kind === "total" ? 0 : cum;
    cum = st.kind === "total" ? st.v : cum + st.v;
    const lo = Math.min(start, cum);
    return { name: tr(st.name), tipLabel: tr(st.name), base: yi(lo), size: yi(Math.abs(st.v)), v: yi(st.v), kind: st.kind };
  });
  waterfall.push({ name: tr("归母股权价值"), tipLabel: tr("归母股权价值"), base: 0, size: yi(b.equity), v: yi(b.equity), kind: "total" });
  const wfColor = (d: { kind: string; v: number }) => (d.kind === "total" ? NAVY : d.v >= 0 ? BLUE : AMBER);

  const bridgeRows: [string, number, string][] = [
    ["华星等 企业价值 EV", s.ev, "FCFF-DCF"],
    ["减：净负债", b.netDebt, "2026-09-30 有息负债 − 现金 − 交易性金融资产"],
    ["减：少数股东价值", b.minority, "按少数股东利润分成比例 11.7%"],
    ["加：长期股权投资", b.ltei, "按账面值"],
    ["加：TCL中环 29.91% 市值", b.zh, "002129 收盘 7.86 元"],
    ["加：中环领先 9.19%", b.zhlx, "2026-05 交易对价隐含"],
    ["TCL科技 归母股权价值", b.equity, "÷ 219.46 亿股"],
  ];

  // ── 三情景对比 ──
  const compare = SCENARIOS.map((x) => ({
    key: x.key,
    name: tr(x.label),
    tipLabel: tr(x.label),
    ps: tclDcf.scenarios[x.key].perShare,
    up: tclDcf.scenarios[x.key].upside,
  }));

  const forecastRows: { label: string; field: "rev" | "ebitda" | "da" | "ebit" | "nopat" | "capex" | "dnwc" | "fcff"; bold?: boolean }[] = [
    { label: "营业收入", field: "rev" },
    { label: "EBITDA", field: "ebitda" },
    { label: "EBIT", field: "ebit" },
    { label: "NOPAT", field: "nopat" },
    { label: "加：D&A", field: "da" },
    { label: "减：Capex", field: "capex" },
    { label: "减：NWC 增加", field: "dnwc" },
    { label: "FCFF", field: "fcff", bold: true },
  ];

  const tick = { fontSize: 11, fill: AXIS };
  const yearTick = (v: string) => (isMobile ? v.replace("20", "'") : v);

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full px-6 md:px-10 lg:px-20 pt-10 pb-20">
        <motion.button
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          onClick={() => navigate("/")}
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mb-10"
        >
          <ArrowLeft size={16} /> {tr("返回首页")}
        </motion.button>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
          {/* 标题与简介 */}
          <div className="flex flex-col gap-4 mb-6">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <span className="text-xl font-bold text-primary">{order}</span>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold">{title}</h1>
            </div>
            <p className="text-muted-foreground leading-relaxed max-w-4xl [text-wrap:pretty]">{description}</p>
          </div>

          {/* 情景切换（滚动时吸顶） */}
          <div className="sticky top-0 z-20 -mx-6 md:-mx-10 lg:-mx-20 mb-6 border-b border-primary/15 bg-background/90 px-6 md:px-10 lg:px-20 py-3 backdrop-blur">
            <div className="flex flex-col gap-3 md:flex-row md:items-center">
              <div className="flex items-center gap-3">
                <span className="text-sm text-muted-foreground shrink-0">{tr("情景")}</span>
                <div role="radiogroup" aria-label={tr("情景")} className="inline-flex rounded-lg border border-primary/30 bg-card p-1">
                  {SCENARIOS.map((x) => {
                    const on = x.key === key;
                    return (
                      <button
                        key={x.key}
                        role="radio"
                        aria-checked={on}
                        onClick={() => setKey(x.key)}
                        className={`rounded-md px-4 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                          on ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-primary"
                        }`}
                      >
                        {tr(x.label)}
                      </button>
                    );
                  })}
                </div>
              </div>
              <p className="hidden md:block text-xs text-muted-foreground leading-relaxed md:ml-2 [text-wrap:pretty]">
                {tr(SCENARIOS.find((x) => x.key === key)!.desc)}
              </p>
            </div>
          </div>
          {/* 手机端：情景说明不吸顶，避免遮挡内容 */}
          <p className="md:hidden -mt-3 mb-6 text-xs text-muted-foreground leading-relaxed [text-wrap:pretty]">
            {tr(SCENARIOS.find((x) => x.key === key)!.desc)}
          </p>

          {/* 核心结果 */}
          <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-8">
            {kpis.map((kpi) => (
              <div key={kpi.label} className="rounded-xl border border-primary/20 bg-primary/5 p-5">
                <div className="text-xs text-muted-foreground mb-2 [text-wrap:balance]">{tr(kpi.label)}</div>
                <div className="font-mono text-2xl font-semibold text-primary tabular-nums">{kpi.value}</div>
                <div className="text-xs text-muted-foreground mt-1">{tr(kpi.note).replace("{tv}", pct(s.tvShare, 0))}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-6">
            {/* 三情景对比 */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("三种情景的每股价值")}</h2>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
                <div className={`${chartBoxClass} lg:col-span-3`}>
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={compare} layout="vertical" margin={{ top: 22, right: 48, left: 4, bottom: 4 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" domain={[0, 14]} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} unit={isMobile ? "" : tr(" 元")} />
                      <YAxis type="category" dataKey="name" tick={{ ...tick, fontSize: 12 }} width={44} tickLine={false} axisLine={false} />
                      <Tooltip
                        cursor={{ fill: "rgba(37,99,235,0.06)" }}
                        content={
                          <ChartTip
                            rows={(p) => [
                              { name: tr("每股价值"), value: `${fmt(p.ps as number, 2)}` },
                              { name: tr("相对现价"), value: `${(p.up as number) >= 0 ? "+" : "−"}${pct(Math.abs(p.up as number), 0)}` },
                            ]}
                          />
                        }
                      />
                      <ReferenceLine
                        x={price}
                        stroke={AMBER}
                        strokeWidth={2}
                        label={{ value: `${tr("现价")} ${price}`, position: "top", fill: "#b45309", fontSize: 11 }}
                      />
                      <Bar dataKey="ps" barSize={22} radius={[0, 4, 4, 0]} {...anim} onClick={(_: unknown, i: number) => setKey(compare[i].key)} className="cursor-pointer">
                        {compare.map((c) => (
                          <Cell key={c.key} fill={c.key === key ? BLUE : BLUE_LIGHT} />
                        ))}
                        <LabelList dataKey="ps" position="right" formatter={(v: number) => fmt(v, 2)} style={{ fontSize: 11, fill: "#1f2937" }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <p className="px-1 pt-1 text-xs text-muted-foreground">{tr("点击柱子也可以切换情景；深色为当前情景。")}</p>
                </div>
                <div className={`${textPanelClass} lg:col-span-2`}>
                  <p>{tr("只有悲观情景低于现价。三种情景差别很大，是因为面板企业 EBITDA 率高、EBIT 率低：长期 EBITDA 率和 Capex 率之差只有 3–9 个百分点，利润率变动 2 个百分点，终值现金流就会变动 30% 以上。")}</p>
                  <p>{tr("按现价倒推，在基准经营假设下市场隐含的 WACC 为 7.9%–8.2%（g 取 1.0%–1.5%）；若维持 6.19% 的 WACC，现价对应的长期 EBITDA 率约为 16.8%，接近 2023 年周期底部的盈利能力。")}</p>
                </div>
              </div>
            </section>

            {/* SOTP */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("估值结构：分部加总（SOTP）")}</h2>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
                <div className={`${chartBoxClass} lg:col-span-3`}>
                  <div className="px-1 pb-2 text-xs text-muted-foreground">
                    {tr("从华星等 EV 到 TCL 归母股权价值（亿元）")} · {scenarioLabel}
                  </div>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={waterfall} margin={{ top: 20, right: 8, left: 0, bottom: isMobile ? 40 : 8 }}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis
                        dataKey="name"
                        tick={{ ...tick, fontSize: isMobile ? 9 : 11 }}
                        tickLine={false}
                        axisLine={{ stroke: GRID }}
                        interval={0}
                        angle={isMobile ? -35 : 0}
                        textAnchor={isMobile ? "end" : "middle"}
                        height={isMobile ? 60 : 30}
                      />
                      <YAxis tick={tick} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmt(v, 0)} />
                      <Tooltip
                        cursor={{ fill: "rgba(37,99,235,0.06)" }}
                        content={<ChartTip rows={(p) => [{ name: tr("金额（亿元）"), value: (p.kind as string) === "total" ? fmt(p.v as number) : signed(p.v as number) }]} />}
                      />
                      <Bar dataKey="base" stackId="w" fill="transparent" {...anim} />
                      <Bar dataKey="size" stackId="w" radius={[4, 4, 0, 0]} {...anim}>
                        {waterfall.map((d, i) => (
                          <Cell key={i} fill={wfColor(d)} />
                        ))}
                        {!isMobile && (
                          <LabelList
                            dataKey="v"
                            position="top"
                            formatter={(v: number) => fmt(v, 0)}
                            style={{ fontSize: 11, fill: "#1f2937" }}
                          />
                        )}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap gap-4 px-1 pt-1 text-xs text-muted-foreground">
                    {[
                      [NAVY, "合计"],
                      [BLUE, "加项"],
                      [AMBER, "减项"],
                    ].map(([c, l]) => (
                      <span key={l} className="flex items-center gap-1.5">
                        <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: c }} />
                        {tr(l)}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="min-w-0 lg:col-span-2 overflow-x-auto rounded-lg border border-primary/20 bg-background">
                  <table className="w-full text-sm text-muted-foreground">
                    <thead>
                      <tr className="border-b border-primary/20">
                        <th className={`${thClass} text-left`}>{tr("估值桥")}</th>
                        <th className={`${thClass} text-right`}>{tr("亿元")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bridgeRows.map(([label, v, note], i) => {
                        const hl = i === bridgeRows.length - 1;
                        return (
                          <tr key={label} className={`border-b border-primary/10 last:border-0 ${hl ? "bg-primary/5 font-semibold" : ""}`}>
                            <td className={`${tdClass} ${hl ? "text-primary" : "text-foreground"}`}>
                              <div>{tr(label)}</div>
                              <div className="text-xs font-normal text-muted-foreground whitespace-normal">{tr(note)}</div>
                            </td>
                            <td className={`${tdClass} font-mono text-right tabular-nums align-top ${hl ? "text-foreground" : ""}`}>
                              {i === 0 || hl ? fmt(yi(v)) : signed(yi(v))}
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="bg-primary/10 font-semibold">
                        <td className={`${tdClass} text-primary`}>{tr("每股内在价值（元）")}</td>
                        <td className={`${tdClass} font-mono text-right tabular-nums text-foreground`}>{fmt(s.perShare, 2)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
              <div className={`${textPanelClass} mt-5`}>
                <p>{tr("TCL科技的合并报表同时包含面板（TCL华星）和光伏硅片（TCL中环），两者的周期、资本开支和估值逻辑差别很大，所以分开估值。“华星等”等于 TCL 合并减去中环合并，用 FCFF-DCF 估值；中环 29.91% 的股权按市值计入，中环领先 9.19% 的直接持股按 2026 年 5 月的交易对价计入，长期股权投资按账面值计入，再扣除净负债和少数股东价值。")}</p>
                <p>{tr("净负债、长期股权投资和两项持股在三种情景下相同，情景只改变华星等的 EV，以及按比例扣除的少数股东价值。")}</p>
              </div>
            </section>

            {/* 经营预测 */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("华星等：经营回顾与预测")}</h2>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                <div className={`${chartBoxClass} lg:col-span-2`}>
                  <div className="px-1 pb-2 text-xs text-muted-foreground">
                    {tr("营业收入（亿元）")} · {scenarioLabel}
                  </div>
                  <ResponsiveContainer width="100%" height={260}>
                    <BarChart data={revData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis dataKey="y" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} interval={0} tickFormatter={yearTick} />
                      <YAxis tick={tick} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => fmt(v, 0)} domain={[0, 2400]} />
                      <Tooltip
                        cursor={{ fill: "rgba(37,99,235,0.06)" }}
                        content={
                          <ChartTip
                            rows={(p) => [
                              { name: tr("营业收入（亿元）"), value: fmt(p.rev as number) },
                              ...(p.growth == null ? [] : [{ name: tr("同比增速"), value: `${(p.growth as number) >= 0 ? "+" : "−"}${pct(Math.abs(p.growth as number))}` }]),
                            ]}
                          />
                        }
                      />
                      <Bar dataKey="rev" radius={[4, 4, 0, 0]} {...anim}>
                        {revData.map((d) => (
                          <Cell key={d.y} fill={d.kind === "actual" ? BLUE : BLUE_LIGHT} />
                        ))}
                        {!isMobile && <LabelList dataKey="rev" position="top" formatter={(v: number) => fmt(v, 0)} style={{ fontSize: 11, fill: "#1f2937" }} />}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                  <div className="flex flex-wrap gap-4 px-1 pt-1 text-xs text-muted-foreground">
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: BLUE }} />
                      {tr("实际")}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: BLUE_LIGHT }} />
                      {tr("预测（2026E 为基期估计，三种情景相同）")}
                    </span>
                  </div>
                </div>

                {[
                  { title: "利润率", a: ["ebitda", "EBITDA 率"], b: ["ebit", "EBIT 率"], domain: [-0.05, 0.25], ticks: [-0.05, 0, 0.05, 0.1, 0.15, 0.2, 0.25] },
                  { title: "折旧与资本开支强度", a: ["da", "D&A / 收入"], b: ["capex", "Capex / 收入"], domain: [0, 0.2], ticks: [0, 0.05, 0.1, 0.15, 0.2] },
                ].map((c) => (
                  <div key={c.title} className={chartBoxClass}>
                    <div className="px-1 pb-2 text-xs text-muted-foreground">
                      {tr(c.title)} · {scenarioLabel}
                    </div>
                    <ResponsiveContainer width="100%" height={230}>
                      <LineChart data={marginData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid stroke={GRID} vertical={false} />
                        <XAxis dataKey="y" tick={{ ...tick, fontSize: 10 }} tickLine={false} axisLine={{ stroke: GRID }} interval={0} tickFormatter={(v) => v.replace("20", "'")} />
                        <YAxis tick={tick} tickLine={false} axisLine={false} width={40} domain={c.domain} ticks={c.ticks} tickFormatter={(v) => pct(v, 0)} />
                        <ReferenceLine y={0} stroke="#cbd5e1" />
                        <Tooltip
                          content={
                            <ChartTip
                              rows={(p) => [
                                { name: tr(c.a[1]), value: pct(p[c.a[0]] as number), color: BLUE },
                                { name: tr(c.b[1]), value: pct(p[c.b[0]] as number), color: AMBER },
                              ]}
                            />
                          }
                        />
                        <Legend verticalAlign="top" height={24} iconType="plainline" wrapperStyle={{ fontSize: 11 }} formatter={(v) => <span className="text-muted-foreground">{v}</span>} />
                        <Line type="linear" dataKey={c.a[0]} name={tr(c.a[1])} stroke={BLUE} strokeWidth={2} dot={{ r: 3.5, fill: BLUE, stroke: "#fff", strokeWidth: 1.5 }} activeDot={{ r: 5 }} {...anim} />
                        <Line type="linear" dataKey={c.b[0]} name={tr(c.b[1])} stroke={AMBER} strokeWidth={2} dot={{ r: 3.5, fill: AMBER, stroke: "#fff", strokeWidth: 1.5 }} activeDot={{ r: 5 }} {...anim} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                ))}
              </div>

              {/* 当前情景的假设 */}
              <div className="mt-5 overflow-x-auto rounded-lg border border-primary/20 bg-background">
                <table className="w-full text-sm text-muted-foreground">
                  <thead>
                    <tr className="border-b border-primary/20">
                      <th className={`${thClass} text-left`}>
                        {tr("关键假设")} · {scenarioLabel}
                      </th>
                      {s.rows.map((r) => (
                        <th key={r.y} className={`${thClass} text-right`}>
                          {r.y}
                        </th>
                      ))}
                      <th className={`${thClass} text-right`}>{tr("终值")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[
                      { label: "收入增速", vals: [...s.growth, s.g] },
                      { label: "EBITDA 率", vals: [...s.margin, s.marginT] },
                      { label: "Capex / 收入", vals: [...s.capex, s.capexT] },
                      { label: "D&A / 收入", vals: [...s.da, s.capexT] },
                    ].map((row) => (
                      <tr key={row.label} className="border-b border-primary/10 last:border-0">
                        <td className={`${tdClass} text-foreground`}>{tr(row.label)}</td>
                        {row.vals.map((v, i) => (
                          <td key={i} className={`${tdClass} font-mono text-right tabular-nums`}>
                            {pct(v)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={`${textPanelClass} mt-5`}>
                <p>{tr("2024、2025 年收入分别增长 18.4% 和 13.6%，来自 t9 产线爬坡和并表 LGD 广州产线；9M26 同比只增长 0.7%，产能扩张基本结束。2025 年 Capex 偏低，是因为收购 LGD 广州产线的 63.7 亿元计入了“取得子公司”，不在 Capex 中。")}</p>
                <p>{tr("面板 EBITDA 率高、EBIT 率低，差额主要是折旧。2018–2021 年投产的 LCD 产线陆续折旧完毕，三种情景都假设 D&A／收入从 15% 降到 12%，这部分“折旧红利”推高了预测期的 EBIT 率。终值年按稳态处理，D&A 等于 Capex。营运资本取收入的 6%，所得税率 15%。")}</p>
              </div>
            </section>

            {/* FCFF */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("自由现金流与企业价值")}</h2>
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
                <div className={`${chartBoxClass} lg:col-span-3`}>
                  <div className="px-1 pb-2 text-xs text-muted-foreground">
                    {tr("显性期 FCFF 与现值（亿元）")} · {scenarioLabel}
                  </div>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={fcffData} margin={{ top: 20, right: 8, left: 0, bottom: 0 }} barGap={2}>
                      <CartesianGrid stroke={GRID} vertical={false} />
                      <XAxis dataKey="y" tick={tick} tickLine={false} axisLine={{ stroke: GRID }} />
                      <YAxis tick={tick} tickLine={false} axisLine={false} width={40} domain={[0, 220]} />
                      <Tooltip
                        cursor={{ fill: "rgba(37,99,235,0.06)" }}
                        content={
                          <ChartTip
                            rows={(p) => [
                              { name: "FCFF", value: fmt(p.fcff as number), color: BLUE },
                              { name: tr("FCFF 现值"), value: fmt(p.pv as number), color: AMBER },
                            ]}
                          />
                        }
                      />
                      <Legend verticalAlign="top" height={24} iconType="square" wrapperStyle={{ fontSize: 11 }} formatter={(v) => <span className="text-muted-foreground">{v}</span>} />
                      <Bar dataKey="fcff" name="FCFF" fill={BLUE} radius={[4, 4, 0, 0]} {...anim} />
                      <Bar dataKey="pv" name={tr("FCFF 现值")} fill={AMBER} radius={[4, 4, 0, 0]} {...anim} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div className="min-w-0 lg:col-span-2 rounded-xl border border-primary/20 bg-primary/5 p-5">
                  <h3 className="text-sm font-semibold text-primary mb-3">
                    {tr("企业价值构成（亿元）")} · {scenarioLabel}
                  </h3>
                  <div className="space-y-2 text-sm text-muted-foreground">
                    {[
                      ["显性期 FCFF 现值", fmt(yi(s.pvExplicit))],
                      ["终值现值", fmt(yi(s.pvTerminal))],
                      ["企业价值 EV", fmt(yi(s.ev))],
                      ["终值占 EV", pct(s.tvShare, 0)],
                      ["WACC / 永续增长率 g", `${pct(tclDcf.wacc, 2)} / ${pct(s.g)}`],
                    ].map(([l, v]) => (
                      <div key={l} className="flex items-center justify-between gap-4">
                        <span>{tr(l)}</span>
                        <span className="font-mono text-foreground whitespace-nowrap">{v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-background flex" aria-hidden>
                    <div style={{ width: `${(1 - s.tvShare) * 100}%`, background: BLUE }} className="transition-all duration-500" />
                    <div style={{ width: `${s.tvShare * 100}%`, background: BLUE_LIGHT }} className="transition-all duration-500" />
                  </div>
                  <div className="mt-1 flex justify-between text-xs text-muted-foreground">
                    <span>{tr("显性期")}</span>
                    <span>{tr("终值")}</span>
                  </div>
                </div>
              </div>

              <div className="mt-5 overflow-x-auto rounded-lg border border-primary/20 bg-background">
                <table className="w-full text-sm text-muted-foreground">
                  <thead>
                    <tr className="border-b border-primary/20">
                      <th className={`${thClass} text-left`}>
                        {tr("FCFF（亿元）")} · {scenarioLabel}
                      </th>
                      {s.rows.map((r) => (
                        <th key={r.y} className={`${thClass} text-right`}>
                          {r.y}
                        </th>
                      ))}
                      <th className={`${thClass} text-right`}>{tr("终值年")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {forecastRows.map((row) => (
                      <tr key={row.label} className={`border-b border-primary/10 last:border-0 ${row.bold ? "bg-primary/5 font-semibold" : ""}`}>
                        <td className={`${tdClass} ${row.bold ? "text-primary" : "text-foreground"}`}>{tr(row.label)}</td>
                        {[...s.rows, s.terminal].map((r, i) => (
                          <td key={i} className={`${tdClass} font-mono text-right tabular-nums ${row.bold ? "text-foreground" : ""}`}>
                            {fmt(yi(r[row.field]))}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={`${textPanelClass} mt-5`}>
                <p>{tr("终值用 Gordon 增长模型在 2031 年末计算，年中折现，估值时点 2026-12-31。终值年 Capex 升到与 D&A 相等，“折旧红利”不计入永续期，所以终值年 FCFF 低于 2031E，这是一个偏保守的设定。")}</p>
              </div>
            </section>

            {/* 敏感性 */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">
                {tr("每股价值敏感性：WACC × 永续增长率 g（元）")} · {scenarioLabel}
              </h2>
              <div className="overflow-x-auto rounded-lg border border-primary/20 bg-background p-3">
                <table className="mx-auto border-separate border-spacing-[2px] text-sm">
                  <thead>
                    <tr>
                      <th className="px-2 py-1 text-xs font-medium text-muted-foreground text-left">WACC ↓ / g →</th>
                      {tclDcf.gGrid.map((g) => (
                        <th key={g} className="px-2 py-1 text-xs font-medium text-muted-foreground font-mono">
                          {pct(g)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {tclDcf.waccGrid.map((w, i) => (
                      <tr key={w}>
                        <th className="px-2 py-1 text-xs font-medium text-muted-foreground font-mono text-right">{pct(w)}</th>
                        {s.sens[i].map((v, j) => {
                          const bg = heatColor(v, price);
                          const isG = Math.abs(tclDcf.gGrid[j] - s.g) < 1e-9;
                          return (
                            <td
                              key={j}
                              title={`WACC ${pct(w)}，g ${pct(tclDcf.gGrid[j])}：${fmt(v, 2)}`}
                              className={`min-w-[64px] rounded px-3 py-1.5 text-center font-mono tabular-nums transition-colors duration-300 ${isG ? "font-semibold" : ""}`}
                              style={{ background: `rgb(${bg.join(",")})`, color: textOn(bg) }}
                            >
                              {fmt(v, 2)}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className={`${textPanelClass} mt-5`}>
                <p>{tr("蓝色表示高于现价 4.81 元，橙色表示低于现价，颜色越深离现价越远；加粗列为当前情景的永续增长率。基准 WACC 6.19% 位于 6.0% 和 6.5% 两行之间。")}</p>
                <p>{tr("WACC 是最敏感的变量：在基准情景下，WACC 每变动 0.5 个百分点，每股价值在 6.35–7.97 元之间变动；g 变动 0.5 个百分点，每股价值变动约 0.6–0.7 元。")}</p>
              </div>
            </section>

            {/* WACC */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("折现率 WACC 与可比公司 Beta")}</h2>
              <div className="flex flex-col gap-5">
                <div className="min-w-0 overflow-x-auto rounded-lg border border-primary/20 bg-background">
                  <table className="w-full text-sm text-muted-foreground">
                    <thead>
                      <tr className="border-b border-primary/20">
                        <th className={`${thClass} text-left`}>{tr("参数")}</th>
                        <th className={`${thClass} text-right`}>{tr("取值")}</th>
                        <th className={`${thClass} text-left`}>{tr("依据")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {WACC_ROWS.map((row) => (
                        <tr key={row.label} className={`border-b border-primary/10 last:border-0 ${row.total ? "bg-primary/5 font-semibold" : ""}`}>
                          <td className={`py-2 px-3 min-w-[200px] ${row.total ? "text-primary" : "text-foreground"}`}>
                            {tr(row.label)}
                            {row.flag && (
                              <span className="ml-1.5 rounded bg-[hsl(var(--tag-orange))] px-1.5 py-0.5 text-[10px] font-medium text-[hsl(var(--tag-orange-foreground))] whitespace-nowrap">
                                {tr("假设")}
                              </span>
                            )}
                          </td>
                          <td className={`${tdClass} font-mono text-right tabular-nums align-top ${row.total ? "text-foreground" : ""}`}>{row.value}</td>
                          <td className="py-2 px-3 text-xs min-w-[220px]">{tr(row.basis)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  <div className={chartBoxClass}>
                  <div className="px-1 pb-2 text-xs text-muted-foreground">{tr("去杠杆 Beta βu（104 周周收益率对沪深 300）")}</div>
                  <ResponsiveContainer width="100%" height={250}>
                    <BarChart data={PEERS.map((p) => ({ ...p, label: tr(p.name), tipLabel: tr(p.name) }))} layout="vertical" margin={{ top: 22, right: 40, left: 4, bottom: 4 }}>
                      <CartesianGrid stroke={GRID} horizontal={false} />
                      <XAxis type="number" domain={[0, 1.4]} tick={tick} tickLine={false} axisLine={{ stroke: GRID }} />
                      <YAxis type="category" dataKey="label" tick={{ ...tick, fontSize: 12 }} width={isMobile ? 72 : 96} tickLine={false} axisLine={false} />
                      <Tooltip cursor={{ fill: "rgba(37,99,235,0.06)" }} content={<ChartTip rows={(p) => [{ name: "βu", value: fmt(p.beta as number, 3) }]} />} />
                      <ReferenceLine
                        x={PEER_MEDIAN}
                        stroke={NAVY}
                        strokeDasharray="4 3"
                        label={{ value: `${tr("可比中位数")} ${PEER_MEDIAN}`, position: "top", fill: NAVY, fontSize: 11 }}
                      />
                      <Bar dataKey="beta" barSize={18} radius={[0, 4, 4, 0]}>
                        {PEERS.map((p) => (
                          <Cell key={p.name} fill={p.name === "TCL科技" ? AMBER : BLUE} />
                        ))}
                        <LabelList dataKey="beta" position="insideRight" formatter={(v: number) => fmt(v, 2)} style={{ fontSize: 11, fill: "#ffffff", fontWeight: 600 }} />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              <div className={`${textPanelClass}`}>
                <p>{tr("TCL科技自身的去杠杆 Beta 只有 0.53，比面板同行的中位数 0.76 低约三成，可能是因为它是沪深 300 权重股，且合并报表中含有光伏业务。用 TCL 自身 Beta 再加 2% 的特有风险溢价，WACC 为 6.10%，与可比公司口径的 6.19% 基本一致。各公司回归的 R² 只有 0.16–0.39，所以取中位数而不是某一家。")}</p>
              </div>
                </div>
              </div>
            </section>

            {/* 说明 */}
            <section className={cardClass}>
              <h2 className="text-sm font-semibold text-primary mb-4">{tr("说明")}</h2>
              <div className={textPanelClass}>
                <p>{tr("估值基于 2026-12-01 的公开数据，是建模练习的展示，不构成投资建议。少数股东比例、中环领先股份收购是否交割等参数需在 2026 年报发布后更新。")}</p>
              </div>
            </section>
          </div>
        </motion.div>
      </div>
    </div>
  );
};

export default Task9TclDcf;
