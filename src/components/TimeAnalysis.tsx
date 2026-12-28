import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import type { Index } from "../data";
import { useT } from "../i18n";
import { attemptScore, type Db } from "../store";
import { TOPICS } from "../topics";
import { pct } from "../lib/format";

/** 6 hours for 120 points: a 12-point maths question gets 36 minutes, a 15-point physics one 45. */
/** Answers finished in under a minute (pasted, or opened and submitted blank) say nothing about pace. */
const MIN_SEC = 60;
const MIN_PER_POINT = 3;

type Pt = {
  id: string;
  x: number;
  y: number;
  mock: boolean;
  label: string;
  to: string;
  score: number;
  max: number;
};

/** Time spent vs score, one dot per graded attempt, plus a per-topic summary table. */
export default function TimeAnalysis({ index, db }: { index: Index; db: Db }) {
  const { t, lang } = useT();
  const navigate = useNavigate();
  const physics = index.exams[0]?.subject === "fy";
  // no exam, no pace to keep
  const paced = index.exams[0]?.subject !== "bop";
  const budget = MIN_PER_POINT * (physics ? 15 : 12);
  const [hover, setHover] = useState<Pt | null>(null);

  const qById = useMemo(
    () => Object.fromEntries(index.questions.map((q) => [q.id, q])),
    [index],
  );
  const pts: Pt[] = useMemo(
    () =>
      db.attempts.flatMap((a) => {
        const s = attemptScore(a);
        const q = qById[a.questionId];
        if (s === undefined || !a.durationSec || a.durationSec < MIN_SEC || !q)
          return [];
        return [
          {
            id: a.id,
            x: a.durationSec / 60,
            y: s / a.maxPoints,
            mock: a.mode === "mock",
            label: `${q.examId.replace("fy-", "").replace("-kevat", " K").replace("-syksy", " S")} · ${q.number}. ${q.title}`,
            to: `/practice/${q.examId}/${q.number}`,
            score: s,
            max: a.maxPoints,
          },
        ];
      }),
    [db.attempts, qById],
  );

  const rows = useMemo(() => {
    const acc = new Map<
      string,
      { n: number; min: number; score: number; max: number }
    >();
    for (const a of db.attempts) {
      const s = attemptScore(a);
      const q = qById[a.questionId];
      if (s === undefined || !a.durationSec || a.durationSec < MIN_SEC || !q)
        continue;
      for (const tp of q.topics) {
        const r = acc.get(tp) ?? { n: 0, min: 0, score: 0, max: 0 };
        r.n++;
        r.min += a.durationSec / 60;
        r.score += s;
        r.max += a.maxPoints;
        acc.set(tp, r);
      }
    }
    return TOPICS.filter((tp) => acc.has(tp.id))
      .map((tp) => {
        const r = acc.get(tp.id)!;
        return {
          topic: tp,
          n: r.n,
          avgMin: r.min / r.n,
          slow: paced && r.min > r.max * MIN_PER_POINT,
          rate: r.score / r.max,
          per10: (r.score / r.min) * 10,
        };
      })
      .sort((a, b) => a.per10 - b.per10);
  }, [db.attempts, qById, paced]);

  if (pts.length < 3) return <p className="muted small">{t("timeEmpty")}</p>;

  // --- chart geometry
  const W = 640;
  const H = 280;
  const m = { l: 44, r: 16, t: 14, b: 36 };
  const xMax = Math.max(
    60,
    Math.ceil(Math.max(...pts.map((p) => p.x)) / 15) * 15,
  );
  const sx = (x: number) => m.l + (Math.min(x, xMax) / xMax) * (W - m.l - m.r);
  const sy = (y: number) => m.t + (1 - y) * (H - m.t - m.b);
  const xTicks = Array.from({ length: xMax / 15 + 1 }, (_, i) => i * 15);
  const yTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="time-analysis">
      <div className="chart-legend small">
        <span>
          <svg width="12" height="12" aria-hidden>
            <circle cx="6" cy="6" r="4.5" className="dot-fill" />
          </svg>{" "}
          {t("modePractice")}
        </span>
        <span>
          <svg width="12" height="12" aria-hidden>
            <circle cx="6" cy="6" r="4" className="dot-ring" />
          </svg>{" "}
          {t("modeMock")}
        </span>
        {paced && (
          <span>
            <svg width="16" height="12" aria-hidden>
              <line x1="0" x2="16" y1="6" y2="6" className="budget-line" />
            </svg>{" "}
            {t(physics ? "timeBudgetFy" : "timeBudget", { n: budget })}
          </span>
        )}
      </div>
      <div className="chart-wrap">
        <div className="chart-inner">
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="scatter"
            role="img"
            aria-label={t("timeChartLabel")}
          >
            {yTicks.map((y) => (
              <g key={y}>
                <line
                  x1={m.l}
                  x2={W - m.r}
                  y1={sy(y)}
                  y2={sy(y)}
                  className="grid"
                />
                <text
                  x={m.l - 8}
                  y={sy(y)}
                  className="tick"
                  textAnchor="end"
                  dominantBaseline="middle"
                >
                  {Math.round(y * 100)}%
                </text>
              </g>
            ))}
            {xTicks.map((x) => (
              <text
                key={x}
                x={sx(x)}
                y={H - m.b + 18}
                className="tick"
                textAnchor="middle"
              >
                {x}
              </text>
            ))}
            <text x={W - m.r} y={H - 4} className="tick" textAnchor="end">
              {t("minutes")}
            </text>
            {paced && (
              <line
                x1={sx(budget)}
                x2={sx(budget)}
                y1={m.t}
                y2={H - m.b}
                className="budget-line"
              />
            )}
            {pts.map((p) => (
              <circle
                key={p.id}
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={hover?.id === p.id ? 6.5 : 5}
                className={p.mock ? "dot-ring" : "dot-fill"}
              />
            ))}
            {pts.map((p) => (
              <circle
                key={p.id + "h"}
                cx={sx(p.x)}
                cy={sy(p.y)}
                r={12}
                className="hit"
                tabIndex={0}
                role="link"
                aria-label={`${p.label}: ${p.score}/${p.max}, ${Math.round(p.x)} min`}
                onPointerEnter={() => setHover(p)}
                onPointerLeave={() =>
                  setHover((h) => (h?.id === p.id ? null : h))
                }
                onFocus={() => setHover(p)}
                onBlur={() => setHover(null)}
                onClick={() => navigate(p.to)}
                onKeyDown={(e) => e.key === "Enter" && navigate(p.to)}
              />
            ))}
          </svg>
          {hover && (
            <div
              className={`chart-tip${sy(hover.y) / H < 0.4 ? " below" : ""}${sx(hover.x) / W > 0.8 ? " left" : sx(hover.x) / W < 0.2 ? " right" : ""}`}
              style={{
                left: `${(sx(hover.x) / W) * 100}%`,
                top: `${(sy(hover.y) / H) * 100}%`,
              }}
            >
              <strong>
                {hover.score}/{hover.max} · {Math.round(hover.x)} min
              </strong>
              <span className="muted">{hover.label}</span>
            </div>
          )}
        </div>
      </div>

      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="data-table small">
            <thead>
              <tr>
                <th>{t("topic")}</th>
                <th className="num">{t("attempts")}</th>
                <th className="num">{t("avgTime")}</th>
                <th className="num">{t("scoreRate")}</th>
                <th className="num" title={t("per10Hint")}>
                  {t("per10")}
                </th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.topic.id}>
                  <td>{r.topic.name[lang]}</td>
                  <td className="num">{r.n}</td>
                  <td className={`num ${r.slow ? "warn" : ""}`}>
                    {Math.round(r.avgMin)} min
                  </td>
                  <td className="num">{pct(r.rate)}</td>
                  <td className="num">
                    <strong>{r.per10.toFixed(1)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">{t("timeNote")}</p>
    </div>
  );
}
