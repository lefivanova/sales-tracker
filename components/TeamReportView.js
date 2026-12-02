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
} from 'lucide-react';

export default function TeamReportView({ profiles, meetings, catalog, onBack }) {
  const [topNav, setTopNav] = useState('metrics'); // today | metrics | team
  const [subNav, setSubNav] = useState('period_report'); // period_report | cross_sales | insights

  // Фильтры периода
  const [preset, setPreset] = useState('month'); // today | yesterday | 3days | 4days | week | month
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateFrom, setDateFrom] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [dateTo, setDateTo] = useState(() => new Date().toISOString().split('T')[0]);

  // Фильтры срезов
  const [selectedTeamlead, setSelectedTeamlead] = useState('ALL');
  const [selectedLC, setSelectedLC] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL'); // ALL | main | cross | service
  const [groupBy, setGroupBy] = useState('teamlead'); // teamlead | lc | employee
  const [searchQuery, setSearchQuery] = useState('');
  const [sortCol, setSortCol] = useState('total_sum');
  const [sortAsc, setSortAsc] = useState(false);
  const [showColPicker, setShowColPicker] = useState(false);

  // Доступные колонки метрик
  const allColumns = useMemo(
    () => [
      { id: 'meetings_cnt', label: 'Встречи (шт.)', type: 'count' },
      { id: 'total_sum', label: 'Заработок (₽)', type: 'money' },
      { id: 'bs_cnt', label: 'БС (покупка акций от 1000р)', type: 'count' },
      { id: 'friend_cnt', label: 'Приведи друга', type: 'count' },
      { id: 'conv_dk', label: '% Транзакция ДК', type: 'percent' },
      { id: 'conv_kl', label: '% Транзакции КЛ', type: 'percent' },
      { id: 'fz_kk2', label: 'Финансовая защита КК2', type: 'count' },
      { id: 'voc_5', label: 'VOC 5 на встрече', type: 'count' },
      { id: 'voc_said', label: 'VOC проговорил', type: 'count' },
      { id: 'smart_cnt', label: 'Смарт (30+30)', type: 'count' },
      { id: 'mp_conv', label: '% Установка МП', type: 'percent' },
    ],
    []
  );

  const [visibleCols, setVisibleCols] = useState([
    'bs_cnt',
    'friend_cnt',
    'conv_dk',
    'conv_kl',
    'fz_kk2',
    'voc_5',
    'mp_conv',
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
  };

  const teamleadsList = useMemo(() => {
    const tls = profiles
      .filter((p) => p.role === 'teamlead' || p.role === 'admin')
      .map((p) => p.full_name);
    const extra = profiles.map((p) => p.teamlead_name).filter(Boolean);
    return Array.from(new Set([...tls, ...extra]));
  }, [profiles]);

  const lcList = useMemo(
    () => Array.from(new Set(profiles.map((p) => p.lc_name).filter(Boolean))),
    [profiles]
  );

  // Фильтрация встреч по датам и срезам
  const filteredMeetings = useMemo(() => {
    return meetings.filter((m) => {
      if (dateFrom && m.meeting_date < dateFrom) return false;
      if (dateTo && m.meeting_date > dateTo) return false;

      const emp = profiles.find((p) => p.id === m.user_id);
      if (!emp) return false;

      if (selectedLC !== 'ALL' && emp.lc_name !== selectedLC) return false;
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

  // Построение строк сводной таблицы
  const tableRows = useMemo(() => {
    const groups = new Map();

    const filteredProfiles = profiles.filter((p) => {
      if (selectedLC !== 'ALL' && p.lc_name !== selectedLC) return false;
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

      if (!groups.has(key)) {
        groups.set(key, { name: key, userIds: new Set() });
      }
      groups.get(key).userIds.add(emp.id);
    });

    const rows = Array.from(groups.values()).map((g) => {
      const gMeetings = filteredMeetings.filter((m) => g.userIds.has(m.user_id));
      const total_sum = gMeetings.reduce((a, m) => a + Number(m.total_amount || 0), 0);
      const meetings_cnt = gMeetings.length;

      const bs_cnt = gMeetings.filter((m) =>
        (m.services || []).some((s) => s.name.includes('БС'))
      ).length;

      const friend_cnt = gMeetings.filter(
        (m) =>
          (m.cross_products || []).some((c) => c.name.includes('Приведи друга')) ||
          (m.services || []).some((s) => s.name.includes('Приведи друга'))
      ).length;

      const fz_kk2 = gMeetings.filter((m) =>
        (m.services || []).some((s) => s.name.includes('Финансовая защита КК2'))
      ).length;

      const voc_5 = gMeetings.filter((m) =>
        (m.services || []).some((s) => s.name.includes('VOC 5'))
      ).length;

      const voc_said = gMeetings.filter((m) =>
        (m.services || []).some((s) => s.name.includes('VOC проговорил'))
      ).length;

      const smart_cnt = gMeetings.filter((m) =>
        (m.services || []).some((s) => s.name.includes('Смарт'))
      ).length;

      const dkMeetings = gMeetings.filter((m) => m.main_product?.name?.includes('ДК'));
      const dkWithCross = dkMeetings.filter(
        (m) => (m.cross_products?.length || 0) > 0 || (m.services?.length || 0) > 0
      );
      const conv_dk =
        dkMeetings.length > 0 ? Math.round((dkWithCross.length / dkMeetings.length) * 100) : 0;

      const comboMeetings = gMeetings.filter((m) => m.combo_approved === true);
      const klCount = gMeetings.filter((m) =>
        (m.cross_products || []).some((c) => c.name === 'Кредитный лимит')
      ).length;
      const conv_kl =
        comboMeetings.length > 0
          ? Math.min(100, Math.round((klCount / comboMeetings.length) * 100))
          : meetings_cnt > 0
          ? Math.round((klCount / meetings_cnt) * 100)
          : 0;

      const mpEligible = gMeetings.filter((m) => m.mp_installed !== null);
      const mpYes = mpEligible.filter((m) => m.mp_installed === true);
      const mp_conv =
        mpEligible.length > 0 ? Math.round((mpYes.length / mpEligible.length) * 100) : 0;

      return {
        name: g.name,
        meetings_cnt,
        total_sum,
        bs_cnt,
        friend_cnt,
        conv_dk,
        conv_kl,
        fz_kk2,
        voc_5,
        voc_said,
        smart_cnt,
        mp_conv,
      };
    });

    return rows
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
  ]);

  // Общий итог по таблице
  const totalsRow = useMemo(() => {
    const sum = (key) => tableRows.reduce((acc, r) => acc + (r[key] || 0), 0);
    const avg = (key) =>
      tableRows.length > 0
        ? Math.round(tableRows.reduce((acc, r) => acc + (r[key] || 0), 0) / tableRows.length)
        : 0;

    return {
      meetings_cnt: sum('meetings_cnt'),
      total_sum: sum('total_sum'),
      bs_cnt: sum('bs_cnt'),
      friend_cnt: sum('friend_cnt'),
      conv_dk: avg('conv_dk'),
      conv_kl: avg('conv_kl'),
      fz_kk2: sum('fz_kk2'),
      voc_5: sum('voc_5'),
      voc_said: sum('voc_said'),
      smart_cnt: sum('smart_cnt'),
      mp_conv: avg('mp_conv'),
    };
  }, [tableRows]);

  // Тепловая подсветка ячеек как на скриншоте 2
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

  // Экспорт в Excel (CSV с разделителем ; для русского Excel)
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
    <div className="space-y-4 pb-10">
      {/* Верхняя шапка модуля "Моя команда" */}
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
            S
          </div>
          <div>
            <div className="text-xs text-gray-400">Моя команда</div>
            <h1 className="text-lg md:text-xl font-extrabold text-gray-900 leading-tight">
              Отчёт за период
            </h1>
          </div>
        </div>
      </div>

      {/* Переключатели верхнего уровня: Сегодня / Показатели / Команда */}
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

      {/* Подвкладки: Отчёт за период / Кросс-продажи / Инсайты */}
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

      {subNav === 'insights' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
            <div className="text-xs text-gray-400">Всего встреч за период</div>
            <div className="text-3xl font-extrabold text-gray-900">
              {filteredMeetings.length}
            </div>
          </div>
          <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
            <div className="text-xs text-gray-400">Общая сумма</div>
            <div className="text-3xl font-extrabold text-emerald-700">
              {totalsRow.total_sum.toLocaleString('ru-RU')} ₽
            </div>
          </div>
          <div className="bg-white rounded-3xl p-5 shadow-sm space-y-1">
            <div className="text-xs text-gray-400">Упущенная выгода команды</div>
            <div className="text-3xl font-extrabold text-amber-500">
              +
              {filteredMeetings
                .reduce(
                  (a, m) =>
                    a +
                    (m.missed_items || []).reduce((s, x) => s + Number(x.price || 0), 0),
                  0
                )
                .toLocaleString('ru-RU')}{' '}
              ₽
            </div>
          </div>
        </div>
      ) : (
        <>
          {/* Панель фильтров (скриншоты 1–2) */}
          <div className="space-y-2.5 relative">
            <div className="flex flex-wrap gap-2">
              {/* Кнопка выбора периода */}
              <button
                onClick={() => setShowDatePicker(!showDatePicker)}
                className="px-3.5 py-2 rounded-2xl bg-white border border-indigo-400 text-gray-900 text-xs font-bold flex items-center gap-2 shadow-sm"
              >
                <Calendar className="w-3.5 h-3.5 text-indigo-600" />
                <span>{presetLabels[preset] || 'Период'}</span>
                <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
              </button>

              {/* Фильтр тимлидов */}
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

              {/* Фильтр ЛЦ */}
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

              {/* Фильтр категории */}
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

            {/* Выпадающий календарь пресетов и дат С / По (как на скриншоте 1) */}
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

            {/* Кнопка выбора колонок и Пересчитать */}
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
              <div className="bg-white rounded-2xl p-3.5 shadow-lg border border-gray-100 flex flex-wrap gap-2">
                {allColumns.map((col) => {
                  const checked = visibleCols.includes(col.id);
                  return (
                    <button
                      key={col.id}
                      onClick={() =>
                        setVisibleCols((prev) =>
                          checked ? prev.filter((x) => x !== col.id) : [...prev, col.id]
                        )
                      }
                      className={`px-3 py-1 rounded-full text-xs font-semibold border ${
                        checked
                          ? 'bg-indigo-50 border-indigo-400 text-indigo-700'
                          : 'bg-gray-50 border-gray-200 text-gray-500'
                      }`}
                    >
                      {checked ? '✓ ' : '+ '}
                      {col.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Основная карточка сводной таблицы (скриншот 2) */}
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

              {/* Переключатель группировки: По тимлидам / По ЛЦ / По сотрудникам */}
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

              {/* Поиск и кнопка Excel */}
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

            {/* Таблица с вертикальными заголовками и тепловой подсветкой */}
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-gray-50/80 border-y border-gray-100">
                    <th className="sticky left-0 z-10 bg-gray-50 text-left px-4 py-3 font-extrabold text-gray-800 min-w-[150px]">
                      {groupBy === 'teamlead'
                        ? 'Тимлид'
                        : groupBy === 'lc'
                        ? 'Локация ЛЦ'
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

                  {/* Строка Общий итог */}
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
