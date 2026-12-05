'use client';

import { useMemo, useState } from 'react';
import { Award, Flame, Eye, EyeOff, ChevronDown } from 'lucide-react';
import { computeUserAchievements, getInitials } from '@/lib/trackerConfig';

function calcPlanPoints(fact, base, plan) {
  const target = Number(plan.target_value || 0);
  const weight = Number(plan.weight || 1);
  if (target <= 0) return 0;
  let pct = 0;
  if (plan.type === 'count') {
    pct = (fact / target) * 100;
  } else {
    pct = base > 0 ? ((fact / base) * 100 / target) * 100 : 0;
  }
  const rawScore = (pct / 100) * 6 - 3;
  const clamped = Math.max(-3, Math.min(3, rawScore));
  return clamped * weight;
}

function getMeetingProductStats(meetings, plan) {
  const targetName = String(plan.target_product || '').toLowerCase();
  const baseList = Array.isArray(plan.base_products)
    ? plan.base_products.map((s) => String(s).toLowerCase())
    : [];

  let fact = 0;
  let base = 0;

  for (const m of meetings || []) {
    const names: string[] = [];
    if (m.main_product?.name) names.push(String(m.main_product.name).toLowerCase());
    for (const c of m.cross_products || []) {
      if (c?.name) names.push(String(c.name).toLowerCase());
    }
    for (const s of m.services || []) {
      if (s?.name) names.push(String(s.name).toLowerCase());
    }

    const matchedTarget = names.some((n) => n.includes(targetName) || targetName.includes(n));
    if (matchedTarget) fact += 1;

    if (plan.type === 'percent') {
      const matchedBase =
        baseList.length === 0
          ? true
          : names.some((n) => baseList.some((b) => n.includes(b) || b.includes(n)));
      if (matchedBase) base += 1;
    }
  }

  return { fact, base };
}

export function TopSectionTab({
  currentUserId,
  profiles = [],
  meetings = [],
  plans = [],
  targetDateStr = '',
}: any) {
  const [subTab, setSubTab] = useState('plans');
  const [period, setPeriod] = useState('month');
  const [metric, setMetric] = useState('total');
  const [hideMyIncome, setHideMyIncome] = useState(false);
  const [expandedId, setExpandedId] = useState<any>(null);
  const [selectedLc, setSelectedLc] = useState('');

  const filteredMeetings = useMemo(() => {
    const baseIso = targetDateStr || new Date().toISOString().slice(0, 10);
    const monthPrefix = baseIso.slice(0, 7);
    const d = new Date(baseIso + 'T00:00:00');
    const yest = new Date(d);
    yest.setDate(yest.getDate() - 1);
    const yestIso = yest.toISOString().slice(0, 10);
    const weekAgo = new Date(d);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekIso = weekAgo.toISOString().slice(0, 10);

    return (meetings || []).filter((m) => {
      if (period === 'today') return m.meeting_date === baseIso;
      if (period === 'yesterday') return m.meeting_date === yestIso;
      if (period === 'week') return m.meeting_date >= weekIso;
      if (period === 'month') return m.meeting_date?.startsWith(monthPrefix);
      return true;
    });
  }, [meetings, period, targetDateStr]);

  const activeUsers = useMemo(
    () =>
      (profiles || []).filter(
        (u) => !u.disabled && !['admin', 'team_lead', 'teamlead', 'srkp'].includes(u.role)
      ),
    [profiles]
  );

  const lcList = useMemo(() => {
    const set = new Set<string>();
    for (const u of activeUsers) {
      if (u.lc_name) set.add(String(u.lc_name));
    }
    return [...set].sort();
  }, [activeUsers]);

  const visibleUsers = useMemo(
    () => (selectedLc ? activeUsers.filter((u) => u.lc_name === selectedLc) : activeUsers),
    [activeUsers, selectedLc]
  );

  const monthPrefix = (targetDateStr || new Date().toISOString().slice(0, 10)).slice(0, 7);

  const ratingsList = useMemo(() => {
    const list = visibleUsers.map((u) => {
      const uMeets = filteredMeetings.filter((m) => m.user_id === u.id);
      const allUserMeets = (meetings || []).filter((m) => m.user_id === u.id);
      const total = uMeets.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
      const activeDays = new Set(uMeets.map((m) => m.meeting_date)).size || 1;
      const avgShift = Math.round(total / activeDays);
      const avgMeet = uMeets.length > 0 ? Math.round(total / uMeets.length) : 0;

      const sortedDates = [...new Set(allUserMeets.map((m) => m.meeting_date).filter(Boolean))].sort();
      let streak = 0;
      if (sortedDates.length > 0) {
        streak = 1;
        for (let i = sortedDates.length - 1; i > 0; i--) {
          const cur = new Date(sortedDates[i] + 'T00:00:00').getTime();
          const prev = new Date(sortedDates[i - 1] + 'T00:00:00').getTime();
          if (Math.round((cur - prev) / 86400000) === 1) streak += 1;
          else break;
        }
      }

      let earned = 0;
      let lost = 0;
      const perPlan = (plans || []).map((pl) => {
        const { fact, base } = getMeetingProductStats(uMeets, pl);
        const pts = calcPlanPoints(fact, base, pl);
        if (pts >= 0) earned += pts;
        else lost += pts;
        const targetVal = Number(pl.target_value || 0);
        const achievedPct =
          pl.type === 'count'
            ? targetVal > 0
              ? Math.round((fact / targetVal) * 100)
              : 0
            : base > 0
            ? Math.round(((fact / base) * 100 / Math.max(1, targetVal)) * 100)
            : 0;
        return { plan: pl, fact, base, pts, achievedPct };
      });

      const score = Math.round((earned + lost) * 10) / 10;
      const isHidden = u.id === currentUserId ? hideMyIncome : Boolean(u.hide_income);
      const achs = computeUserAchievements(allUserMeets, monthPrefix);

      return {
        user: u,
        meetsCount: uMeets.length,
        total,
        avgShift,
        avgMeet,
        streak,
        score,
        earned: Math.round(earned * 10) / 10,
        lost: Math.round(Math.abs(lost) * 10) / 10,
        perPlan,
        isHidden,
        topBadge: achs.find((a) => a.best)?.best || null,
      };
    });

    if (subTab === 'plans') {
      return [...list].sort((a, b) => b.score - a.score || b.total - a.total);
    }

    return [...list].sort((a, b) => {
      if (metric === 'avg') return b.avgShift - a.avgShift;
      if (metric === 'avg_meet') return b.avgMeet - a.avgMeet;
      return b.total - a.total;
    });
  }, [visibleUsers, filteredMeetings, meetings, plans, subTab, metric, currentUserId, hideMyIncome, monthPrefix]);

  const nominations = useMemo(() => {
    if (!visibleUsers.length) return [];
    const enriched = visibleUsers.map((u) => {
      const mList = filteredMeetings.filter((m) => m.user_id === u.id);
      const sum = mList.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
      const bestSingle = mList.reduce((mx, m) => Math.max(mx, Number(m.total_amount || 0)), 0);
      const byDay = new Map();
      for (const m of mList) {
        byDay.set(m.meeting_date, (byDay.get(m.meeting_date) || 0) + 1);
      }
      const bestDayCnt = [...byDay.values()].reduce((mx, v) => Math.max(mx, v), 0);
      const avgCheck = mList.length > 0 ? Math.round(sum / mList.length) : 0;

      const countProd = (kw) =>
        mList.reduce((acc, m) => {
          const all = [
            m.main_product?.name,
            ...(m.cross_products || []).map((c) => c?.name),
            ...(m.services || []).map((s) => s?.name),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase();
          return acc + (all.includes(kw) ? 1 : 0);
        }, 0);

      return {
        userId: u.id,
        name: u.full_name || 'Сотрудник',
        sum,
        bestSingle,
        bestDayCnt,
        avgCheck,
        bs: countProd('брокер'),
        kl: countProd('лимит'),
        pension: countProd('пенс'),
        kids: countProd('детск'),
        sim: countProd('сим'),
      };
    });

    const buildNom = (id, title, subtitle, getter, fmt) => {
      const leaders = enriched
        .map((item) => ({ userId: item.userId, name: item.name, val: getter(item) }))
        .filter((x) => x.val > 0)
        .sort((a, b) => b.val - a.val)
        .slice(0, 5)
        .map((x) => ({ ...x, label: fmt(x.val) }));
      return leaders.length > 0 ? { id, title, subtitle, leaders } : null;
    };

    return [
      buildNom('sniper', 'Снайпер', 'Лучший средний чек за встречу', (x) => x.avgCheck, (v) => `${v.toLocaleString('ru-RU')} ₽`),
      buildNom('machine', 'Машина продаж', 'Лучшая одиночная встреча', (x) => x.bestSingle, (v) => `${v.toLocaleString('ru-RU')} ₽`),
      buildNom('speedster', 'Спидстер', 'Максимум встреч за день', (x) => x.bestDayCnt, (v) => `${v} встр.`),
      buildNom('broker', 'Брокер-чемпион', 'Больше всего брокерских счетов', (x) => x.bs, (v) => `${v} шт.`),
      buildNom('limit', 'Лимит-мастер', 'Больше всего кредитных лимитов', (x) => x.kl, (v) => `${v} шт.`),
      buildNom('pension', 'Пенсионатор', 'Больше всего пенсий', (x) => x.pension, (v) => `${v} шт.`),
      buildNom('kids', 'Картмейкер', 'Больше всего детских карт', (x) => x.kids, (v) => `${v} шт.`),
      buildNom('sim', 'Абонент не абонент', 'Больше всего выдач СИМ', (x) => x.sim, (v) => `${v} шт.`),
    ].filter((x): x is NonNullable<typeof x> => Boolean(x));
  }, [visibleUsers, filteredMeetings]);

  const maxScore = Math.max(1, ...(plans || []).map((p) => Number(p.weight || 1) * 3));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="bg-white p-1 rounded-2xl inline-flex gap-1 shadow-sm">
          <button
            type="button"
            onClick={() => setSubTab('plans')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              subTab === 'plans' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Рейтинг по планам
          </button>
          <button
            type="button"
            onClick={() => setSubTab('rating')}
            className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
              subTab === 'rating' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
            }`}
          >
            Топ и номинации
          </button>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {lcList.length > 0 && (
            <select
              value={selectedLc}
              onChange={(e) => setSelectedLc(e.target.value)}
              className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700"
            >
              <option value="">Все ЛЦ</option>
              {lcList.map((lc) => (
                <option key={lc} value={lc}>{lc}</option>
              ))}
            </select>
          )}

          <div className="bg-white p-1 rounded-xl inline-flex gap-1 shadow-sm">
            {[
              { id: 'today', label: 'Сегодня' },
              { id: 'yesterday', label: 'Вчера' },
              { id: 'week', label: 'Неделя' },
              { id: 'month', label: 'Месяц' },
            ].map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                  period === p.id ? 'bg-[#4F46E5] text-white' : 'text-gray-500 hover:bg-gray-100'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {subTab === 'rating' && (
        <>
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'total', label: '₽ Сумма' },
                { id: 'avg', label: '₽/день' },
                { id: 'avg_meet', label: '₽/встреча' },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMetric(m.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    metric === m.id
                      ? 'bg-indigo-50 text-[#4F46E5] border-indigo-200'
                      : 'bg-white text-gray-600 border-gray-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setHideMyIncome((v) => !v)}
              className="px-3 py-1.5 rounded-xl bg-white border border-gray-200 text-xs font-bold text-gray-700 inline-flex items-center gap-1.5"
            >
              {hideMyIncome ? <EyeOff className="w-3.5 h-3.5 text-amber-500" /> : <Eye className="w-3.5 h-3.5 text-emerald-600" />}
              <span>{hideMyIncome ? 'Мой доход скрыт' : 'Мой доход виден'}</span>
            </button>
          </div>

          {nominations.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {nominations.map((nom) => {
                const top1 = nom.leaders[0];
                return (
                  <div key={nom.id} className="bg-white rounded-2xl p-3.5 shadow-sm border border-gray-100 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-extrabold text-indigo-600">{nom.title}</span>
                      <Award className="w-4 h-4 text-amber-500" />
                    </div>
                    <div className="font-extrabold text-sm text-gray-900 truncate">{top1.name}</div>
                    <div className="text-xs font-extrabold text-emerald-700">{top1.label}</div>
                    <div className="text-[10px] text-gray-400 truncate">{nom.subtitle}</div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <div className="space-y-2.5">
        {ratingsList.map((row, idx) => {
          const isMe = row.user.id === currentUserId;
          const isOpen = expandedId === row.user.id;
          const mainValue =
            subTab === 'plans'
              ? `${row.score > 0 ? '+' : ''}${row.score} бал.`
              : row.isHidden && !isMe
              ? '🔒'
              : metric === 'avg'
              ? `${row.avgShift.toLocaleString('ru-RU')} ₽`
              : metric === 'avg_meet'
              ? `${row.avgMeet.toLocaleString('ru-RU')} ₽`
              : `${row.total.toLocaleString('ru-RU')} ₽`;

          return (
            <div
              key={row.user.id}
              className={`bg-white rounded-2xl shadow-sm border transition overflow-hidden ${
                isMe ? 'border-indigo-300 ring-1 ring-indigo-100' : 'border-gray-100'
              }`}
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : row.user.id)}
                className="w-full p-3.5 flex items-center justify-between gap-3 text-left"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className={`w-8 h-8 rounded-xl font-extrabold text-xs flex items-center justify-center shrink-0 ${
                      idx === 0
                        ? 'bg-amber-100 text-amber-700'
                        : idx === 1
                        ? 'bg-gray-200 text-gray-700'
                        : idx === 2
                        ? 'bg-orange-100 text-orange-700'
                        : 'bg-gray-50 text-gray-500'
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <div className="w-9 h-9 rounded-full bg-indigo-50 text-[#4F46E5] font-extrabold text-xs flex items-center justify-center shrink-0">
                    {row.topBadge?.icon || getInitials(row.user.full_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-sm text-gray-900 truncate">
                        {row.user.full_name || 'Сотрудник'}
                      </span>
                      {isMe && (
                        <span className="text-[10px] font-extrabold bg-indigo-50 text-[#4F46E5] px-2 py-0.5 rounded-full">
                          ВЫ
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-gray-500 mt-0.5 flex-wrap">
                      <span>{row.meetsCount} встр.</span>
                      {subTab === 'plans' && (
                        <>
                          <span className="text-emerald-600 font-bold">▲ {row.earned}</span>
                          <span className="text-red-500 font-bold">▼ {row.lost}</span>
                        </>
                      )}
                      {row.streak > 1 && (
                        <span className="text-amber-600 font-bold inline-flex items-center gap-0.5">
                          <Flame className="w-3 h-3 fill-amber-500 text-amber-500" /> {row.streak} дн
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right">
                    <div
                      className={`font-extrabold text-sm ${
                        subTab === 'plans'
                          ? row.score >= 0
                            ? 'text-emerald-700'
                            : 'text-red-600'
                          : 'text-emerald-700'
                      }`}
                    >
                      {mainValue}
                    </div>
                    {subTab === 'plans' && (
                      <div className="text-[10px] text-gray-400">из {maxScore}</div>
                    )}
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-gray-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                  />
                </div>
              </button>

              {isOpen && row.perPlan.length > 0 && (
                <div className="px-4 pb-3.5 pt-2 border-t border-gray-100 bg-gray-50/60 space-y-2">
                  {row.perPlan.map((item) => (
                    <div key={item.plan.id} className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-gray-700 truncate pr-2">
                        {item.plan.target_product}
                        {(item.plan.weight || 1) > 1 && (
                          <span className="ml-1 text-[10px] font-extrabold text-[#4F46E5]">
                            ×{item.plan.weight}
                          </span>
                        )}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-gray-500 font-semibold">
                          {item.plan.type === 'count'
                            ? `${item.fact} / ${item.plan.target_value} шт`
                            : `${item.fact} / ${item.base} (${item.achievedPct}%)`}
                        </span>
                        <span
                          className={`font-extrabold px-2 py-0.5 rounded-full text-[11px] ${
                            item.pts >= 0 ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-600'
                          }`}
                        >
                          {item.pts > 0 ? `+${Math.round(item.pts * 10) / 10}` : Math.round(item.pts * 10) / 10}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}

        {ratingsList.length === 0 && (
          <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-400 shadow-sm">
            Нет данных за выбранный период
          </div>
        )}
      </div>
    </div>
  );
}