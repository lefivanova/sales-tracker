'use client';

import { useMemo, useState } from 'react';
import {
  Calendar,
  Download,
  Search,
  RefreshCw,
  ArrowUpDown,
  ChevronDown,
  LayoutGrid,
  BarChart2,
  Users,
  Layers,
  Lightbulb,
  SlidersHorizontal,
  CheckCircle2,
  AlertCircle,
  Activity,
} from 'lucide-react';
import {
  DEFAULT_GLOBAL_PLANS,
  evaluatePlanForMeetings,
  isCompactedSummaryMeeting,
  getMeetingCountValue,
} from '@/lib/trackerConfig';

export default function TeamReportView({
  profiles,
  meetings,
  catalog,
  globalPlans,
  onBack,
}) {
  const [topNav, setTopNav] = useState('today'); // today | metrics | team
  const [subNav, setSubNav] = useState('period_report'); // period_report | cross_sales | insights

  const [preset, setPreset] = useState('month');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  const [selectedTeamlead, setSelectedTeamlead] = useState('ALL');
  const [selectedLC, setSelectedLC] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [groupBy, setGroupBy] = useState('teamlead');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortCol, setSortCol] = useState('total_sum');
  const [sortAsc, setSortAsc] = useState(false);
  const [showColPicker, setShowColPicker] = useState(false);

  const activePlans = useMemo(
    () => (globalPlans && globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS),
    [globalPlans]
  );

  const dynamicProductNames = useMemo(() => {
    const namesSet = new Set();
    for (const c of catalog || []) {
      if (c?.category === 'lc' || c?.category === 'achievement') continue;
      if (c?.name) namesSet.add(String(c.name));
    }
    for (const m of meetings || []) {
      if (isCompactedSummaryMeeting(m)) continue;
      if (m.main_product?.name) namesSet.add(String(m.main_product.name));
      for (const cr of m.cross_products || []) {
        if (cr?.name) namesSet.add(String(cr.name));
      }
      for (const sr of m.services || []) {
        if (sr?.name) namesSet.add(String(sr.name));
      }
    }
    return Array.from(namesSet);
  }, [catalog, meetings]);

  const allColumns = useMemo(() => {
    const baseCols = [
      { id: 'meetings_cnt', label: 'Встречи (шт.)', type: 'count', category: 'base' },
      { id: 'total_sum', label: 'Заработок (₽)', type: 'money', category: 'base' },
      { id: 'mp_conv', label: '% Установка МП', type: 'percent', category: 'base' },
    ];

    const planCols = (activePlans || []).map((pl) => ({
      id: `plan__${pl.id}`,
      label: pl.title || pl.target_product,
      type: pl.type === 'count' ? 'count' : 'percent',
      category: 'kpi',
      planObj: pl,
    }));

    const existingLabels = new Set(
      [...baseCols, ...planCols].map((c) => String(c.label).toLowerCase())
    );

    const productCols = [];
    for (const prodName of dynamicProductNames) {
      const lower = prodName.toLowerCase();
      const catItem = (catalog || []).find((c) => c.name === prodName);
      const catType = catItem?.category || 'product';
      productCols.push({
        id: `prod__${prodName}`,
        label: existingLabels.has(lower) ? `${prodName} (шт.)` : prodName,
        type: 'count',
        category: catType,
        productName: prodName,
      });
    }

    return [...baseCols, ...planCols, ...productCols];
  }, [activePlans, dynamicProductNames, catalog]);

  const [visibleCols, setVisibleCols] = useState(() => [
    'meetings_cnt',
    'total_sum',
    'mp_conv',
    ...(globalPlans && globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS).map(
      (p) => `plan__${p.id}`
    ),
  ]);

  const applyPreset = (id) => {
    setPreset(id);
    const now = new Date();
    const toStr = now.toISOString().split('T')[0];
    const from = new Date(now);

    if (id === 'today') {
      setDateFrom(toStr);
      setDateTo(toStr);
    } else if (id === 'yesterday') {
      from.setDate(from.getDate() - 1);
      const yStr = from.toISOString().split('T')[0];
      setDateFrom(yStr);
      setDateTo(yStr);
    } else if (id === '3days') {
      from.setDate(from.getDate() - 2);
      setDateFrom(from.toISOString().split('T')[0]);
      setDateTo(toStr);
    } else if (id === '4days') {
      from.setDate(from.getDate() - 3);
      setDateFrom(from.toISOString().split('T')[0]);
      setDateTo(toStr);
    } else if (id === 'week') {
      from.setDate(from.getDate() - 6);
      setDateFrom(from.toISOString().split('T')[0]);
      setDateTo(toStr);
    } else if (id === 'month') {
      setDateFrom(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
      setDateTo(toStr);
    } else if (id === 'prev_month') {
      const prevFirst = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const prevLast = new Date(now.getFullYear(), now.getMonth(), 0);
      setDateFrom(
        `${prevFirst.getFullYear()}-${String(prevFirst.getMonth() + 1).padStart(2, '0')}-01`
      );
      setDateTo(
        `${prevLast.getFullYear()}-${String(prevLast.getMonth() + 1).padStart(2, '0')}-${String(
          prevLast.getDate()
        ).padStart(2, '0')}`
      );
    }
    setShowDatePicker(false);
  };

  const presetLabels = {
    today: 'Сегодня',
    yesterday: 'Вчера',
    '3days': '3 дня',
    '4days': '4 дня',
    week: 'Неделя',
    month: 'Текущий месяц',
    prev_month: 'Прошлый месяц (архив)',
  };

  const teamleadsList = useMemo(() => {
    const tls = profiles
      .filter((p) => p.role === 'teamlead' || p.role === 'admin')
      .map((p) => p.full_name);
    const extra = profiles.map((p) => p.teamlead_name).filter(Boolean);
    return Array.from(new Set([...tls, ...extra]));
  }, [profiles]);

  const lcList = useMemo(() => {
    const fromCatalog = (catalog || [])
      .filter((c) => c.category === 'lc' && c.is_active !== false && String(c.name || '').trim())
      .map((c) => String(c.name).trim());
    const fromProfiles = profiles
      .map((p) => String(p.lc_name || '').trim())
      .filter(Boolean);
    return Array.from(new Set([...fromCatalog, ...fromProfiles]));
  }, [catalog, profiles]);

  const kpiCards = useMemo(() => {
    const monthPrefix = new Date().toISOString().slice(0, 7);
    const mList = meetings.filter((m) => m.meeting_date?.startsWith(monthPrefix));

    return (activePlans || []).map((pl) => {
      const { fact, base, pct } = evaluatePlanForMeetings(mList, pl);
      return {
        id: pl.id,
        title: pl.title || pl.target_product,
        type: pl.type || 'percent',
        val: pl.type === 'count' ? fact : pct,
        plan: Number(pl.target_value || 0),
        fact,
        base,
      };
    });
  }, [meetings, activePlans]);

  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (dateFrom && m.meeting_date < dateFrom) return false;
      if (dateTo && m.meeting_date > dateTo) return false;
      const emp = profiles.find((p) => p.id === m.user_id);
      if (!emp) return false;
      const empLc = emp.lc_name || '';
      if (selectedLC !== 'ALL' && empLc !== selectedLC) return false;
      if (
        selectedTeamlead !== 'ALL' &&
        emp.teamlead_name !== selectedTeamlead &&
        emp.full_name !== selectedTeamlead
      ) {
        return false;
      }
      if (categoryFilter === 'cross' && (!m.cross_products || m.cross_products.length === 0))
        return false;
      if (categoryFilter === 'service' && (!m.services || m.services.length === 0))
        return false;
      return true;
    });
  }, [meetings, profiles, dateFrom, dateTo, selectedLC, selectedTeamlead, categoryFilter]);

  const tableRows = useMemo(() => {
    const groups = new Map();
    const filteredProfiles = profiles.filter((p) => {
      const pLc = p.lc_name || '';
      if (selectedLC !== 'ALL' && pLc !== selectedLC) return false;
      if (
        selectedTeamlead !== 'ALL' &&
        p.teamlead_name !== selectedTeamlead &&
        p.full_name !== selectedTeamlead
      ) {
        return false;
      }
      return true;
    });

    filteredProfiles.forEach((emp) => {
      const key =
        groupBy === 'teamlead'
          ? emp.teamlead_name || (emp.role !== 'employee' ? emp.full_name : 'Без тимлида')
          : groupBy === 'lc'
          ? emp.lc_name || 'Без ЛЦ'
          : emp.full_name;
      if (!groups.has(key)) groups.set(key, { name: key, userIds: new Set() });
      groups.get(key).userIds.add(emp.id);
    });

    return Array.from(groups.values())
      .map((g) => {
        const gMeetings = filteredMeetings.filter((m) => g.userIds.has(m.user_id));
        const total_sum = gMeetings.reduce((a, m) => a + Number(m.total_amount || 0), 0);
        const meetings_cnt = gMeetings.reduce((a, m) => a + getMeetingCountValue(m), 0);

        let mpEligibleCnt = 0;
        let mpYesCnt = 0;
        for (const m of gMeetings) {
          if (isCompactedSummaryMeeting(m)) {
            mpEligibleCnt += Number(m.main_product?.mp_eligible || 0);
            mpYesCnt += Number(m.main_product?.mp_yes || 0);
          } else if (m.mp_installed !== null) {
            mpEligibleCnt += 1;
            if (m.mp_installed === true) mpYesCnt += 1;
          }
        }
        const mp_conv =
          mpEligibleCnt > 0 ? Math.round((mpYesCnt / mpEligibleCnt) * 100) : 0;

        const rowObj = {
          name: g.name,
          meetings_cnt,
          total_sum,
          mp_conv,
        };

        for (const pl of activePlans || []) {
          const { fact, pct } = evaluatePlanForMeetings(gMeetings, pl);
          rowObj[`plan__${pl.id}`] = pl.type === 'count' ? fact : pct;
        }

        for (const prodName of dynamicProductNames) {
          const lower = prodName.toLowerCase();
          const cnt = gMeetings.reduce((acc, m) => {
            if (isCompactedSummaryMeeting(m)) {
              const pCounts = m.main_product?.product_counts || {};
              return acc + Number(pCounts[lower] ?? pCounts[prodName] ?? 0);
            }
            if (m.main_product?.name && String(m.main_product.name).toLowerCase() === lower) {
              return acc + 1;
            }
            if (
              (m.cross_products || []).some(
                (c) => c?.name && String(c.name).toLowerCase() === lower
              )
            ) {
              return acc + 1;
            }
            if (
              (m.services || []).some((s) => s?.name && String(s.name).toLowerCase() === lower)
            ) {
              return acc + 1;
            }
            return acc;
          }, 0);
          rowObj[`prod__${prodName}`] = cnt;
        }

        return rowObj;
      })
      .filter((r) => r.name.toLowerCase().includes(searchQuery.toLowerCase()))
      .sort((a, b) => {
        const diff = (a[sortCol] || 0) - (b[sortCol] || 0);
        return sortAsc ? diff : -diff;
      });
  }, [
    profiles,
    filteredMeetings,
    groupBy,
    selectedLC,
    selectedTeamlead,
    searchQuery,
    sortCol,
    sortAsc,
    activePlans,
    dynamicProductNames,
  ]);

  const totalsRow = useMemo(() => {
    const sum = (key) => tableRows.reduce((acc, r) => acc + (r[key] || 0), 0);
    const avg = (key) =>
      tableRows.length > 0
        ? Math.round(tableRows.reduce((acc, r) => acc + (r[key] || 0), 0) / tableRows.length)
        : 0;

    const tot = {
      meetings_cnt: sum('meetings_cnt'),
      total_sum: sum('total_sum'),
      mp_conv: avg('mp_conv'),
    };

    for (const pl of activePlans || []) {
      const colId = `plan__${pl.id}`;
      if (pl.type === 'count') {
        tot[colId] = sum(colId);
      } else {
        const { pct } = evaluatePlanForMeetings(filteredMeetings, pl);
        tot[colId] = pct;
      }
    }

    for (const prodName of dynamicProductNames) {
      const colId = `prod__${prodName}`;
      tot[colId] = sum(colId);
    }

    return tot;
  }, [tableRows, activePlans, dynamicProductNames, filteredMeetings]);

  const getCellHeatClass = (colId, val) => {
    const col = allColumns.find((c) => c.id === colId);
    if (!col || val === 0) return 'text-gray-300 bg-white';
    if (col.type === 'percent') {
      if (val >= 75) return 'bg-emerald-200/80 text-gray-900 font-bold';
      if (val >= 45) return 'bg-amber-100/90 text-gray-900 font-semibold';
      return 'bg-rose-200/80 text-gray-900 font-semibold';
    }
    if (val >= 10) return 'bg-emerald-200/80 text-gray-900 font-bold';
    if (val >= 5) return 'bg-amber-100/90 text-gray-900 font-semibold';
    return 'bg-rose-200/70 text-gray-900 font-semibold';
  };

  const handleExportExcel = () => {
    const activeCols = allColumns.filter((c) => visibleCols.includes(c.id));
    const header = ['Название', ...activeCols.map((c) => c.label)].join(';');
    const lines = tableRows.map((r) =>
      [
        r.name,
        ...activeCols.map((c) => (c.type === 'percent' ? `${r[c.id]}%` : r[c.id])),
      ].join(';')
    );
    const csv = '\uFEFF' + [header, ...lines].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `report_${dateFrom}_${dateTo}.csv`;
    a.click();
  };

  return (
    <div className="space-y-5 pb-10">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          {onBack && (
            <button
              onClick={onBack}
              className="w-9 h-9 rounded-full bg-white shadow-sm flex items-center justify-center text-gray-600 font-bold"
            >
              ‹
            </button>
          )}
          <div className="w-10 h-10 rounded-2xl bg-[#4F46E5] text-white font-extrabold flex items-center justify-center">
            <Activity className="w-5 h-5 stroke-[2.4]" />
          </div>
          <div>
            <div className="text-xs text-gray-400">Моя команда</div>
            <h1 className="text-lg md:text-xl font-extrabold text-gray-900 leading-tight">
              {topNav === 'today'
                ? 'Сегодня'
                : topNav === 'team'
                ? 'Сотрудники'
                : 'Отчёт за период'}
            </h1>
          </div>
        </div>
      </div>

      {/* Верхние вкладки: Сегодня / Показатели / Команда */}
      <div className="bg-white p-1.5 rounded-2xl grid grid-cols-3 shadow-sm max-w-xl">
        {[
          { id: 'today', label: 'Сегодня', icon: LayoutGrid },
          { id: 'metrics', label: 'Показатели', icon: BarChart2 },
          { id: 'team', label: 'Команда', icon: Users },
        ].map((item) => {
          const Icon = item.icon;
          const active = topNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setTopNav(item.id)}
              className={`py-2 rounded-xl text-xs font-bold flex flex-col items-center gap-1 transition ${
                active ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* ==================== ЭКРАН «СЕГОДНЯ» (КАК НА СКРИНШОТЕ ДЕВТУЛЗ) ==================== */}
      {topNav === 'today' && (
        <div className="space-y-5">
          {/* Чек-лист руководителя */}
          <div className="bg-white rounded-3xl p-5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-gray-900">Что сделать сегодня</span>
              <span className="text-[11px] bg-amber-50 text-amber-700 font-bold px-2.5 py-0.5 rounded-full">
                Контроль
              </span>
            </div>
            <div className="space-y-1.5 text-xs">
              <div className="p-2.5 rounded-xl bg-rose-50/70 text-rose-800 font-medium flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
                <span>Проверьте сотрудников без встреч за последние дни</span>
              </div>
              <div className="p-2.5 rounded-xl bg-emerald-50/70 text-emerald-800 font-medium flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>Всего встреч в базе: {meetings.length}</span>
              </div>
            </div>
          </div>

          {/* 4 карточки сводки */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="text-[11px] text-gray-400">В команде</div>
              <div className="text-2xl font-extrabold text-gray-900 mt-1">
                {profiles.length}
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5">активных сотрудников</div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="text-[11px] text-gray-400">Встреч сегодня</div>
              <div className="text-2xl font-extrabold text-emerald-700 mt-1">
                {
                  meetings.filter(
                    (m) => m.meeting_date === new Date().toISOString().split('T')[0]
                  ).length
                }
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5">за текущую смену</div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="text-[11px] text-gray-400">Сумма за месяц</div>
              <div className="text-2xl font-extrabold text-indigo-600 mt-1">
                {Math.round(totalsRow.total_sum / 1000)}к ₽
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5">по выбранному фильтру</div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm">
              <div className="text-[11px] text-gray-400">Всего записей</div>
              <div className="text-2xl font-extrabold text-amber-500 mt-1">
                {meetings.length}
              </div>
              <div className="text-[10px] text-gray-400 mt-0.5">встреч в системе</div>
            </div>
          </div>

          {/* Сводная по команде (9 плашек KPI с планами из global_plans) */}
          <div className="bg-white rounded-3xl p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-extrabold text-base text-gray-900">
                  Сводная по команде{' '}
                  <span className="text-[11px] bg-indigo-50 text-indigo-600 px-2 py-0.5 rounded-full ml-1">
                    ЗА МЕСЯЦ
                  </span>
                </div>
                <div className="text-xs text-gray-400 mt-0.5">
                  Выполнение целевых планов KPI
                </div>
              </div>
              <button
                onClick={() => setTopNav('metrics')}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                Подробный отчёт →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {kpiCards.map((k, idx) => {
                const isGood = k.val >= k.plan;
                const isMid = k.val >= k.plan * 0.7;
                return (
                  <div
                    key={idx}
                    className={`rounded-2xl p-3.5 text-center border ${
                      k.base === 0
                        ? 'bg-gray-50 border-gray-100'
                        : isGood
                        ? 'bg-emerald-50/80 border-emerald-200'
                        : isMid
                        ? 'bg-amber-50/80 border-amber-200'
                        : 'bg-rose-50/80 border-rose-200'
                    }`}
                  >
                    <div className="text-[11px] font-bold text-gray-700 truncate">
                      {k.title}
                    </div>
                    <div className="text-2xl font-extrabold text-gray-900 my-1">
                      {k.val}{k.type === 'count' ? ' шт' : '%'}
                    </div>
                    <div className="text-[10px] text-gray-500">
                      {k.type === 'count'
                        ? `план ${k.plan} шт · факт ${k.fact}`
                        : `план ${k.plan}% · ${k.fact}/${k.base}`}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== ЭКРАН «КОМАНДА» ==================== */}
      {topNav === 'team' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {profiles.map((emp) => (
            <div key={emp.id} className="bg-white rounded-2xl p-4 shadow-sm space-y-1">
              <div className="font-bold text-sm text-gray-900">{emp.full_name}</div>
              <div className="text-xs text-gray-500">
                {emp.position_title || emp.role}{emp.lc_name ? ` · ${emp.lc_name}` : ''}
              </div>
              <div className="text-[11px] text-indigo-600 font-semibold">
                Тимлид: {emp.teamlead_name || 'Не назначен'}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ==================== ЭКРАН «ПОКАЗАТЕЛИ» (ОТЧЁТ ЗА ПЕРИОД) ==================== */}
      {topNav === 'metrics' && (
        <>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {[
              { id: 'period_report', label: 'Отчёт за период', icon: BarChart2 },
              { id: 'cross_sales', label: 'Кросс-продажи', icon: Layers },
              { id: 'insights', label: 'Инсайты', icon: Lightbulb },
            ].map((pill) => {
              const Icon = pill.icon;
              const active = subNav === pill.id;
              return (
                <button
                  key={pill.id}
                  onClick={() => setSubNav(pill.id)}
                  className={`px-4 py-2 rounded-full text-xs font-bold flex items-center gap-1.5 whitespace-nowrap transition ${
                    active
                      ? 'bg-[#4F46E5] text-white shadow-sm'
                      : 'bg-white text-gray-600 border border-gray-100'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{pill.label}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 relative">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="px-3.5 py-2 rounded-2xl bg-white border border-indigo-400 text-gray-900 text-xs font-bold flex items-center gap-2 shadow-sm"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>{presetLabels[preset] || 'Период'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              <select
                value={selectedTeamlead}
                onChange={(e) => setSelectedTeamlead(e.target.value)}
                className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700"
              >
                <option value="ALL">Все тимлиды</option>
                {teamleadsList.map((tl) => (
                  <option key={tl} value={tl}>
                    {tl}
                  </option>
                ))}
              </select>

              <select
                value={selectedLC}
                onChange={(e) => setSelectedLC(e.target.value)}
                className={`px-3.5 py-2 rounded-2xl border text-xs font-semibold ${
                  selectedLC !== 'ALL'
                    ? 'bg-indigo-50 border-indigo-400 text-indigo-700'
                    : 'bg-white border-gray-200 text-gray-700'
                }`}
              >
                <option value="ALL">Все ЛЦ</option>
                {lcList.map((lc) => (
                  <option key={lc} value={lc}>
                    {lc}
                  </option>
                ))}
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700"
              >
                <option value="ALL">Все встречи</option>
                <option value="cross">С кросс-картами</option>
                <option value="service">С услугами</option>
              </select>
            </div>

            {showDatePicker && (
              <div className="bg-white rounded-3xl p-4 shadow-xl border border-gray-100 max-w-sm space-y-3 z-30">
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'today', label: 'Сегодня' },
                    { id: 'yesterday', label: 'Вчера' },
                    { id: '3days', label: '3 дня' },
                    { id: '4days', label: '4 дня' },
                    { id: 'week', label: 'Неделя' },
                    { id: 'month', label: 'Текущий месяц' },
                    { id: 'prev_month', label: 'Прошлый месяц (архив)' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      onClick={() => applyPreset(p.id)}
                      className={`px-3 py-1.5 rounded-full text-xs font-bold border ${
                        preset === p.id
                          ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                          : 'bg-white text-gray-700 border-gray-200'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <div className="text-[10px] text-gray-400 mb-1">С</div>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold"
                    />
                  </div>
                  <div>
                    <div className="text-[10px] text-gray-400 mb-1">По</div>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-bold"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowColPicker(!showColPicker)}
                className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-semibold text-gray-700 flex items-center gap-1.5"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-600" />
                <span>
                  Колонки {visibleCols.length}/{allColumns.length}
                </span>
              </button>

              <button
                onClick={() => setShowDatePicker(false)}
                className="flex-1 sm:flex-none px-6 py-2.5 rounded-2xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Пересчитать
              </button>
            </div>

            {showColPicker && (
              <div className="bg-white rounded-2xl p-4 shadow-lg border border-gray-100 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-gray-100">
                  <span className="text-xs font-extrabold text-gray-800">
                    Выберите отображаемые колонки ({visibleCols.length} из {allColumns.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => setVisibleCols(allColumns.map((c) => c.id))}
                      className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 text-[11px] font-bold hover:bg-indigo-100"
                    >
                      Выбрать все ({allColumns.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCols(
                          allColumns
                            .filter((c) => c.category === 'base' || c.category === 'kpi')
                            .map((c) => c.id)
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-gray-100 text-gray-700 text-[11px] font-bold hover:bg-gray-200"
                    >
                      Только KPI и планы
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setVisibleCols(
                          allColumns
                            .filter((c) => c.category !== 'kpi')
                            .map((c) => c.id)
                        )
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-bold hover:bg-emerald-100"
                    >
                      Все продукты (шт.)
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {allColumns.map((col) => {
                    const checked = visibleCols.includes(col.id);
                    return (
                      <button
                        key={col.id}
                        type="button"
                        onClick={() =>
                          setVisibleCols((prev) =>
                            checked ? prev.filter((x) => x !== col.id) : [...prev, col.id]
                          )
                        }
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition ${
                          checked
                            ? 'bg-indigo-50 border-indigo-400 text-indigo-700'
                            : 'bg-gray-50 border-gray-200 text-gray-500 hover:bg-gray-100'
                        }`}
                      >
                        {checked ? '✓ ' : '+ '}
                        {col.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-3xl shadow-sm overflow-hidden border border-gray-100">
            <div className="p-4 sm:p-5 bg-indigo-50/40 space-y-3">
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-extrabold text-base text-gray-900">
                    {groupBy === 'teamlead'
                      ? 'Сводная по тимлидам'
                      : groupBy === 'lc'
                      ? 'Сводная по ЛЦ'
                      : 'Сводная по сотрудникам'}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">
                    {dateFrom} — {dateTo}
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-[#15803D]">
                  {totalsRow.total_sum.toLocaleString('ru-RU')} ₽
                </div>
              </div>

              <div className="bg-white p-1 rounded-2xl grid grid-cols-3 max-w-md shadow-sm">
                {[
                  { id: 'teamlead', label: 'По тимлидам' },
                  { id: 'lc', label: 'По ЛЦ' },
                  { id: 'employee', label: 'По сотрудникам' },
                ].map((g) => (
                  <button
                    key={g.id}
                    onClick={() => setGroupBy(g.id)}
                    className={`py-1.5 rounded-xl text-xs font-bold transition ${
                      groupBy === g.id
                        ? 'bg-[#4F46E5] text-white'
                        : 'text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 relative">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Поиск по имени..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-white border border-gray-200 rounded-2xl pl-9 pr-3 py-2 text-xs"
                  />
                </div>
                <button
                  onClick={handleExportExcel}
                  className="px-3.5 py-2 rounded-2xl bg-white border border-gray-200 text-xs font-bold text-gray-800 flex items-center gap-1.5 hover:bg-gray-50"
                >
                  <Download className="w-3.5 h-3.5 text-emerald-600" /> Excel
                </button>
                <span className="text-xs text-gray-400 whitespace-nowrap">
                  {tableRows.length} строк
                </span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-y border-gray-100">
                    <th className="sticky left-0 z-10 bg-gray-50 text-left px-4 py-3 font-extrabold text-gray-800 min-w-[150px]">
                      {groupBy === 'teamlead'
                        ? 'Тимлид'
                        : groupBy === 'lc'
                        ? 'ЛЦ'
                        : 'Сотрудник'}
                    </th>
                    {allColumns
                      .filter((c) => visibleCols.includes(c.id))
                      .map((col) => (
                        <th
                          key={col.id}
                          onClick={() => {
                            if (sortCol === col.id) setSortAsc(!sortAsc);
                            else {
                              setSortCol(col.id);
                              setSortAsc(false);
                            }
                          }}
                          className="px-2 py-3 font-bold text-gray-700 cursor-pointer hover:bg-gray-100 select-none min-w-[68px]"
                        >
                          <div className="flex flex-col items-center justify-end h-32 gap-1.5">
                            <span
                              style={{ writingMode: 'vertical-rl' }}
                              className="rotate-180 text-[11px] leading-tight text-left max-h-24 overflow-hidden"
                            >
                              {col.label}
                            </span>
                            <ArrowUpDown className="w-3 h-3 text-gray-400 shrink-0" />
                          </div>
                        </th>
                      ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {tableRows.map((row, idx) => (
                    <tr key={idx} className="hover:bg-gray-50/60">
                      <td className="sticky left-0 z-10 bg-white px-4 py-3 font-bold text-gray-900 border-r border-gray-100">
                        {row.name}
                      </td>
                      {allColumns
                        .filter((c) => visibleCols.includes(c.id))
                        .map((col) => {
                          const val = row[col.id] || 0;
                          return (
                            <td
                              key={col.id}
                              className={`px-2 py-3 text-center border-r border-white ${getCellHeatClass(
                                col.id,
                                val
                              )}`}
                            >
                              {col.type === 'percent' ? `${val}%` : val}
                            </td>
                          );
                        })}
                    </tr>
                  ))}

                  {tableRows.length > 0 && (
                    <tr className="bg-indigo-50/40 font-extrabold border-t-2 border-gray-200">
                      <td className="sticky left-0 z-10 bg-indigo-50/90 px-4 py-3 text-gray-900">
                        Общий итог
                      </td>
                      {allColumns
                        .filter((c) => visibleCols.includes(c.id))
                        .map((col) => {
                          const val = totalsRow[col.id] || 0;
                          return (
                            <td key={col.id} className="px-2 py-3 text-center text-indigo-700">
                              {col.type === 'percent' ? `${val}%` : val}
                            </td>
                          );
                        })}
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
