'use client';

import { useEffect, useMemo, useState } from 'react';
import { CalendarPlus, HelpCircle, Check, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getMonthNorm, ScheduleHistoryAccordion } from '@/components/ScheduleHistoryModule';

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];
const DAY_TYPES = [
  { key: 'work', label: 'Рабочий день' },
  { key: 'absent', label: 'Выходной' },
  { key: 'sick', label: 'Больничный' },
  { key: 'vacation', label: 'Отпуск' },
];
const TEMPLATES = [
  { key: '5/2', label: '5/2', hint: 'Пн–Пт рабочие, Сб–Вс выходные' },
  { key: '2/2', label: '2/2', hint: 'Два рабочих, два выходных — от выбранного дня', cycle: [2, 2] },
  { key: '3/3', label: '3/3', hint: 'Три рабочих, три выходных — от выбранного дня', cycle: [3, 3] },
];

const pad2 = (n) => String(n).padStart(2, '0');
const ymStr = (y, m) => `${y}-${pad2(m + 1)}`;
const dateStr = (y, m, d) => `${ymStr(y, m)}-${pad2(d)}`;

function calcHours(entries) {
  let total = 0;
  for (const e of entries || []) {
    if ((e.type === 'work' || e.type === 'extra') && e.start_time && e.end_time) {
      const [sh, sm] = String(e.start_time).slice(0, 5).split(':').map(Number);
      const [eh, em] = String(e.end_time).slice(0, 5).split(':').map(Number);
      const diff = (eh + em / 60) - (sh + sm / 60);
      if (diff > 0) total += diff;
    }
  }
  return total;
}

function dayStatus(entries) {
  if (!entries || entries.length === 0) return null;
  if (entries.some((e) => e.status === 'pending' || e.pending_change || e.pending_delete)) return 'pending';
  if (entries.some((e) => e.status === 'rejected')) return 'rejected';
  return 'approved';
}

export function EmployeeScheduleTab({ profile, currentDateStr }) {
  const todayStr = currentDateStr || '';
  const initialYM = useMemo(() => {
    if (!todayStr) return { year: 2026, month: 11 };
    const [y, m] = todayStr.split('-').map(Number);
    return { year: y, month: m - 1 };
  }, [todayStr]);

  const [viewMonth, setViewMonth] = useState(initialYM);
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);

  const [multiMode, setMultiMode] = useState(false);
  const [intervalView, setIntervalView] = useState(false);
  const [selectedDates, setSelectedDates] = useState<Set<string>>(new Set());
  const [showHelp, setShowHelp] = useState(false);
  const [showTemplate, setShowTemplate] = useState(false);

  const [modalState, setModalState] = useState<any>(null);
  const [formType, setFormType] = useState('work');
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('21:00');
  const [isTo, setIsTo] = useState(false);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const [tplKey, setTplKey] = useState('5/2');
  const [tplStartDay, setTplStartDay] = useState(1);
  const [tplMarkOff, setTplMarkOff] = useState(true);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2400);
  };

  const loadMonth = async (ymObj = viewMonth) => {
    if (!profile?.id) return;
    setLoading(true);
    const prefix = ymStr(ymObj.year, ymObj.month);
    const lastDay = new Date(ymObj.year, ymObj.month + 1, 0).getDate();
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('user_id', profile.id)
      .gte('date', `${prefix}-01`)
      .lte('date', `${prefix}-${pad2(lastDay)}`)
      .neq('status', 'deleted')
      .order('date', { ascending: true });
    if (!error) setRows(data || []);
    setLoading(false);
  };

  useEffect(() => {
    if (!profile?.id) return;
    let active = true;
    const prefix = ymStr(viewMonth.year, viewMonth.month);
    const lastDay = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    supabase
      .from('schedules')
      .select('*')
      .eq('user_id', profile.id)
      .gte('date', `${prefix}-01`)
      .lte('date', `${prefix}-${pad2(lastDay)}`)
      .neq('status', 'deleted')
      .order('date', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (!error) setRows(data || []);
        setLoading(false);
      });
    return () => { active = false; };
  }, [viewMonth, profile?.id]);

  const entriesByDate = useMemo(() => {
    const map = new Map();
    for (const r of rows) {
      if (!map.has(r.date)) map.set(r.date, []);
      map.get(r.date).push(r);
    }
    return map;
  }, [rows]);

  const summary = useMemo(() => {
    let hours = 0;
    let workDays = 0;
    let absent = 0;
    let sick = 0;
    let vacation = 0;
    let toCount = 0;

    for (const [, list] of entriesByDate) {
      const valid = list.filter((e) => e.status !== 'rejected');
      if (!valid.length) continue;
      const first = valid[0];
      if (first.type === 'absent') absent += 1;
      else if (first.type === 'sick') sick += 1;
      else if (first.type === 'vacation') vacation += 1;
      else {
        const h = calcHours(valid);
        if (h > 0) {
          hours += h;
          workDays += 1;
        }
      }
      if (valid.some((e) => e.is_to)) toCount += 1;
    }

    return { hours, workDays, absent, sick, vacation, toCount };
  }, [entriesByDate]);

  const norm = useMemo(() => getMonthNorm(viewMonth.year, viewMonth.month), [viewMonth]);

  const openEditor = (datesList: string[], existing: any[] = []) => {
    const first = existing[0];
    setFormType(first?.type || 'work');
    setStartTime(first?.start_time ? String(first.start_time).slice(0, 5) : '09:00');
    setEndTime(first?.end_time ? String(first.end_time).slice(0, 5) : '21:00');
    setIsTo(Boolean(first?.is_to));
    setNote(first?.note || '');
    setModalState({ dates: datesList, existing });
  };

  const handleDayClick = (ds, list) => {
    if (multiMode) {
      setSelectedDates((prev) => {
        const next = new Set(prev);
        if (next.has(ds)) next.delete(ds);
        else next.add(ds);
        return next;
      });
      return;
    }
    openEditor([ds], list);
  };

  const handleSaveModal = async () => {
    if (!modalState || !profile?.id) return;
    setSaving(true);
    const isWork = formType === 'work';
    const payloadList = modalState.dates.map((d) => ({
      user_id: profile.id,
      team_lead_id: profile.team_lead_id || null,
      date: d,
      type: formType,
      start_time: isWork ? startTime : null,
      end_time: isWork ? endTime : null,
      is_to: isWork ? isTo : false,
      note: note.trim() || null,
      status: 'pending',
      pending_change: null,
      pending_delete: false,
    }));

    const { error } = await supabase.from('schedules').upsert(payloadList, { onConflict: 'user_id,date' });
    setSaving(false);
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }
    setModalState(null);
    setSelectedDates(new Set());
    setMultiMode(false);
    await loadMonth(viewMonth);
    showToast('Заявка отправлена на проверку');
  };

  const handleDeleteDay = async (d) => {
    if (!profile?.id) return;
    await supabase.from('schedules').delete().eq('user_id', profile.id).eq('date', d);
    setModalState(null);
    await loadMonth(viewMonth);
    showToast('Запись удалена');
  };

  const handleApplyTemplate = async () => {
    if (!profile?.id) return;
    setSaving(true);
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const tpl = TEMPLATES.find((t) => t.key === tplKey) || TEMPLATES[0];
    const batch: any[] = [];

    for (let day = 1; day <= daysInMonth; day++) {
      const ds = dateStr(viewMonth.year, viewMonth.month, day);
      if (entriesByDate.has(ds) || (todayStr && ds < todayStr)) continue;
      let isWork = false;
      if (tpl.cycle) {
        const [wLen, rLen] = tpl.cycle;
        isWork = (((day - tplStartDay) % (wLen + rLen)) + (wLen + rLen)) % (wLen + rLen) < wLen;
      } else {
        const dow = new Date(viewMonth.year, viewMonth.month, day).getDay();
        isWork = dow !== 0 && dow !== 6;
      }
      if (!isWork && !tplMarkOff) continue;
      batch.push({
        user_id: profile.id,
        team_lead_id: profile.team_lead_id || null,
        date: ds,
        type: isWork ? 'work' : 'absent',
        start_time: isWork ? '09:00' : null,
        end_time: isWork ? '21:00' : null,
        is_to: false,
        status: 'pending',
      });
    }

    if (batch.length) {
      await supabase.from('schedules').upsert(batch, { onConflict: 'user_id,date' });
      await loadMonth(viewMonth);
      showToast(`Отправлено на проверку: ${batch.length} дн.`);
    } else {
      showToast('Нет свободных дат для заполнения');
    }
    setSaving(false);
    setShowTemplate(false);
  };

  const shiftMonth = (delta) => {
    setLoading(true);
    setViewMonth((prev) => {
      let m = prev.month + delta;
      let y = prev.year;
      if (m < 0) { m = 11; y -= 1; }
      if (m > 11) { m = 0; y += 1; }
      return { year: y, month: m };
    });
  };

  const monthTitle = new Date(viewMonth.year, viewMonth.month, 1).toLocaleString('ru-RU', {
    month: 'long',
    year: 'numeric',
  });

  const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
  const leadingPads = (new Date(viewMonth.year, viewMonth.month, 1).getDay() + 6) % 7;
  const dotColors = { pending: '#f59e0b', approved: '#16a34a', rejected: '#ef4444' };

  return (
    <div className="space-y-4 pb-20">
      <div className="bg-white rounded-3xl p-4 shadow-sm space-y-3">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 font-bold text-gray-700 flex items-center justify-center"
          >
            ‹
          </button>
          <div className="text-center">
            <div className="font-extrabold text-sm text-gray-900 capitalize">{monthTitle}</div>
            <div className="text-[11px] text-gray-400">
              Норма: {norm.exact ? '' : '≈'}{norm.hours} ч · {norm.days} раб. дн.
            </div>
          </div>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            className="w-9 h-9 rounded-xl bg-gray-100 hover:bg-gray-200 font-bold text-gray-700 flex items-center justify-center"
          >
            ›
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap pt-1 border-t border-gray-100">
          <button
            type="button"
            onClick={() => setShowTemplate(true)}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 text-[#4F46E5] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-indigo-100 transition"
          >
            <CalendarPlus className="w-4 h-4" /> Заполнить по шаблону
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setMultiMode((v) => !v);
                setSelectedDates(new Set());
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                multiMode ? 'bg-[#4F46E5] text-white border-[#4F46E5]' : 'bg-gray-50 text-gray-600 border-gray-200'
              }`}
            >
              Мультивыбор
            </button>
            <button
              type="button"
              onClick={() => setIntervalView((v) => !v)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                intervalView ? 'bg-indigo-50 text-[#4F46E5] border-indigo-200' : 'bg-gray-50 text-gray-600 border-gray-200'
              }`}
            >
              Интервал
            </button>
            <button
              type="button"
              onClick={() => setShowHelp(true)}
              className="text-xs font-bold text-gray-400 hover:text-gray-700 inline-flex items-center gap-1"
            >
              <HelpCircle className="w-4 h-4" /> Как заполнить
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl px-4 py-3 shadow-sm flex flex-wrap items-center gap-3 text-xs font-bold">
        <span className="text-gray-900 text-sm">
          {Math.round(summary.hours)}ч <span className="text-gray-400 font-medium text-xs">из {norm.hours} · {summary.workDays} дн.</span>
        </span>
        {summary.toCount > 0 && <span className="text-[#4F46E5]">ТО · {summary.toCount}</span>}
        {summary.absent > 0 && <span className="text-red-500">В · {summary.absent}</span>}
        {summary.sick > 0 && <span className="text-amber-500">Б · {summary.sick}</span>}
        {summary.vacation > 0 && <span className="text-sky-500">О · {summary.vacation}</span>}
      </div>

      <div className="bg-white rounded-3xl p-3.5 shadow-sm">
        <div className="grid grid-cols-7 gap-1.5 mb-2">
          {WEEKDAYS.map((wd, idx) => (
            <div
              key={wd}
              className={`text-center text-[10px] font-bold uppercase ${idx >= 5 ? 'text-red-400' : 'text-gray-400'}`}
            >
              {wd}
            </div>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs text-gray-400">Загрузка графика…</div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5">
            {Array.from({ length: leadingPads }, (_, i) => (
              <div key={`pad-${i}`} className="h-14 rounded-xl" />
            ))}
            {Array.from({ length: daysInMonth }, (_, i) => {
              const day = i + 1;
              const ds = dateStr(viewMonth.year, viewMonth.month, day);
              const list = entriesByDate.get(ds) || [];
              const first = list[0];
              const isToday = ds === todayStr;
              const isSelected = selectedDates.has(ds);
              const st = dayStatus(list);
              const hrs = Math.round(calcHours(list));

              let centerContent = <span className="text-gray-300 text-base">+</span>;
              if (first?.type === 'absent') centerContent = <span className="text-red-500 font-extrabold text-sm">В</span>;
              else if (first?.type === 'sick') centerContent = <span className="text-amber-500 font-extrabold text-sm">Б</span>;
              else if (first?.type === 'vacation') centerContent = <span className="text-sky-500 font-extrabold text-sm">О</span>;
              else if (hrs > 0) {
                centerContent = intervalView && first?.start_time && first?.end_time ? (
                  <span className="text-[9px] font-extrabold text-gray-800 leading-tight">
                    {String(first.start_time).slice(0, 5)}–{String(first.end_time).slice(0, 5)}
                  </span>
                ) : (
                  <span className="text-sm font-extrabold text-gray-900">{hrs}ч</span>
                );
              }

              return (
                <button
                  key={ds}
                  type="button"
                  onClick={() => handleDayClick(ds, list)}
                  className={`h-14 rounded-xl p-1.5 border flex flex-col justify-between transition ${
                    isSelected
                      ? 'border-[#4F46E5] bg-indigo-50'
                      : isToday
                      ? 'border-[#4F46E5] bg-white'
                      : 'border-gray-100 bg-gray-50/70 hover:bg-gray-100'
                  }`}
                >
                  <div className="flex items-center justify-between w-full leading-none">
                    <span className={`text-[11px] font-extrabold ${isToday ? 'text-[#4F46E5]' : 'text-gray-800'}`}>
                      {day}
                    </span>
                    {st && (
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: dotColors[st] || '#9ca3af' }}
                      />
                    )}
                  </div>
                  <div className="flex items-center justify-center flex-1 w-full">
                    {multiMode ? (
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center ${
                          isSelected ? 'bg-[#4F46E5] border-[#4F46E5] text-white' : 'border-gray-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3" strokeWidth={3} />}
                      </span>
                    ) : (
                      centerContent
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {multiMode && selectedDates.size > 0 && (
        <div className="fixed bottom-16 md:bottom-4 left-4 right-4 max-w-md mx-auto bg-white border border-gray-200 rounded-2xl p-3 shadow-xl flex items-center gap-2 z-40">
          <button
            type="button"
            onClick={() => openEditor([...selectedDates], [])}
            className="flex-1 py-2.5 rounded-xl bg-[#4F46E5] text-white text-xs font-extrabold"
          >
            Заполнить ({selectedDates.size})
          </button>
          <button
            type="button"
            onClick={() => {
              setSelectedDates(new Set());
              setMultiMode(false);
            }}
            className="px-4 py-2.5 rounded-xl bg-gray-100 text-gray-700 text-xs font-bold"
          >
            Отмена
          </button>
        </div>
      )}

      {modalState && (
        <div
          onClick={() => setModalState(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-[#4F46E5]">Подать заявку</div>
                <div className="font-extrabold text-base text-gray-900">
                  {modalState.dates.length === 1 ? modalState.dates[0] : `Выбрано дней: ${modalState.dates.length}`}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalState(null)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {DAY_TYPES.map((dt) => (
                <button
                  key={dt.key}
                  type="button"
                  onClick={() => setFormType(dt.key)}
                  className={`py-2.5 px-3 rounded-xl text-xs font-bold border transition ${
                    formType === dt.key
                      ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]'
                      : 'border-gray-200 text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  {dt.label}
                </button>
              ))}
            </div>

            {formType === 'work' && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">Начало</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-500 mb-1">Окончание</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold"
                    />
                  </div>
                </div>
                <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isTo}
                    onChange={(e) => setIsTo(e.target.checked)}
                    className="w-4 h-4 accent-[#4F46E5]"
                  />
                  <span>Отметить как ТО</span>
                </label>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold text-gray-500 mb-1">Заметка руководителю</label>
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Необязательно"
                className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm"
              />
            </div>

            {modalState.dates.length === 1 && (
              <ScheduleHistoryAccordion userId={profile.id} date={modalState.dates[0]} />
            )}

            <div className="flex items-center gap-2 pt-1">
              {modalState.dates.length === 1 && modalState.existing?.length > 0 && (
                <button
                  type="button"
                  onClick={() => handleDeleteDay(modalState.dates[0])}
                  className="px-4 py-3 rounded-2xl bg-red-50 text-red-600 text-xs font-bold"
                >
                  Удалить
                </button>
              )}
              <button
                type="button"
                disabled={saving}
                onClick={handleSaveModal}
                className="flex-1 py-3 rounded-2xl bg-[#4F46E5] text-white text-xs font-extrabold shadow-sm hover:bg-indigo-700 transition"
              >
                {saving ? 'Отправка…' : 'Отправить'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showTemplate && (
        <div
          onClick={() => setShowTemplate(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-base text-gray-900">Заполнить по шаблону</div>
              <button
                type="button"
                onClick={() => setShowTemplate(false)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              {TEMPLATES.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setTplKey(t.key)}
                  className={`flex-1 py-2.5 rounded-xl text-xs font-extrabold border transition ${
                    tplKey === t.key ? 'border-[#4F46E5] bg-indigo-50 text-[#4F46E5]' : 'border-gray-200 text-gray-700'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <div className="text-xs text-gray-500">
              {TEMPLATES.find((t) => t.key === tplKey)?.hint}
            </div>

            {TEMPLATES.find((t) => t.key === tplKey)?.cycle && (
              <div>
                <label className="block text-[11px] font-bold text-gray-500 mb-1">Первый рабочий день цикла</label>
                <select
                  value={tplStartDay}
                  onChange={(e) => setTplStartDay(Number(e.target.value))}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm font-bold"
                >
                  {Array.from({ length: daysInMonth }, (_, idx) => idx + 1).map((d) => (
                    <option key={d} value={d}>{d} число</option>
                  ))}
                </select>
              </div>
            )}

            <label className="flex items-center gap-2 text-xs font-bold text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                checked={tplMarkOff}
                onChange={(e) => setTplMarkOff(e.target.checked)}
                className="w-4 h-4 accent-[#4F46E5]"
              />
              <span>Остальные дни отметить выходными</span>
            </label>

            <button
              type="button"
              disabled={saving}
              onClick={handleApplyTemplate}
              className="w-full py-3 rounded-2xl bg-[#4F46E5] text-white text-xs font-extrabold"
            >
              {saving ? 'Отправка…' : 'Отправить на проверку'}
            </button>
          </div>
        </div>
      )}

      {showHelp && (
        <div
          onClick={() => setShowHelp(false)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-base text-gray-900">Как заполнить график на месяц</div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="text-xs text-gray-600 space-y-2 leading-relaxed list-disc pl-4">
              <li>Нажмите на дату с «+», чтобы подать заявку на один день.</li>
              <li>Включите <b>Мультивыбор</b>, чтобы отметить сразу несколько дат и заполнить их одной заявкой.</li>
              <li>Кнопка <b>Заполнить по шаблону</b> проставит график 5/2, 2/2 или 3/3 на свободные даты месяца.</li>
              <li>Точка в углу дня показывает статус проверки: жёлтая — ждёт, зелёная — утверждено, красная — отклонено.</li>
            </ul>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs font-bold px-4 py-2.5 rounded-full shadow-lg z-50">
          {toast}
        </div>
      )}
    </div>
  );
}