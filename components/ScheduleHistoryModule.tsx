'use client';

import { useState } from 'react';
import { History, ChevronDown } from 'lucide-react';
import { supabase } from '@/lib/supabase';

const WORK_HOURS_PER_DAY = 8;

const RU_PRODUCTION_CALENDAR = {
  2026: {
    off: ['01-01', '01-02', '01-05', '01-06', '01-07', '01-08', '01-09', '02-23', '03-09', '05-01', '05-11', '06-12', '11-04', '12-31'],
    short: ['04-30', '05-08', '06-11', '11-03'],
  },
  2027: {
    off: ['01-01', '01-04', '01-05', '01-06', '01-07', '01-08', '02-22', '02-23', '03-08', '05-03', '05-10', '06-14', '11-04', '11-05', '12-31'],
    short: ['04-30', '06-11', '11-03'],
  },
};

const FALLBACK_OFF = ['01-01', '01-02', '01-03', '01-04', '01-05', '01-06', '01-07', '01-08', '02-23', '03-08', '05-01', '05-09', '06-12', '11-04'];

const toMmDd = (monthIdx, day) => `${String(monthIdx + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

export function getMonthNorm(year, monthIdx) {
  const cfg = RU_PRODUCTION_CALENDAR[year];
  const offSet = new Set(cfg ? cfg.off : FALLBACK_OFF);
  const shortSet = new Set(cfg ? cfg.short : []);
  const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();
  let workDays = 0;
  let shortDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const dow = new Date(year, monthIdx, day).getDay();
    const mmdd = toMmDd(monthIdx, day);
    if (dow !== 0 && dow !== 6 && !offSet.has(mmdd)) {
      workDays += 1;
      if (shortSet.has(mmdd)) shortDays += 1;
    }
  }

  return {
    days: workDays,
    hours: workDays * WORK_HOURS_PER_DAY - shortDays,
    exact: Boolean(cfg),
  };
}

const ACTION_META = {
  insert: { label: 'Создано', color: '#16a34a', bg: 'rgba(22, 163, 74, 0.14)' },
  update: { label: 'Изменено', color: '#0284c7', bg: 'rgba(2, 132, 199, 0.14)' },
  delete: { label: 'Удалено', color: '#dc2626', bg: 'rgba(220, 38, 38, 0.14)' },
};

const TYPE_LABELS = {
  work: 'Рабочий день',
  absent: 'Выходной',
  sick: 'Больничный',
  vacation: 'Отпуск',
  extra: 'Доп. смена',
};

const STATUS_LABELS = {
  pending: 'ждёт',
  approved: 'утв.',
  rejected: 'откл.',
};

function formatSnapshot(row) {
  if (!row) return '—';
  const parts = [TYPE_LABELS[row.type] || row.type || '?'];
  if (row.type === 'work' && row.start_time && row.end_time) {
    parts.push(`${String(row.start_time).slice(0, 5)}–${String(row.end_time).slice(0, 5)}`);
  }
  if (row.is_to) parts.push('ТО');
  if (row.status && STATUS_LABELS[row.status]) parts.push(STATUS_LABELS[row.status]);
  return parts.join(' · ');
}

function formatDateTime(val) {
  try {
    return new Date(val).toLocaleString('ru-RU', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return val;
  }
}

export function ScheduleHistoryAccordion({ userId, date }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<any[] | null>(null);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const { data } = await supabase
        .from('schedule_history')
        .select('*')
        .eq('target_user_id', userId)
        .eq('date', date)
        .order('changed_at', { ascending: true });
      setItems(data || []);
    } catch {
      setItems([]);
    }
    setLoading(false);
  };

  const handleToggle = () => {
    const nextOpen = !open;
    setOpen(nextOpen);
    if (nextOpen && items === null) {
      loadHistory();
    }
  };

  return (
    <div className="mt-2 mb-3 border-t border-gray-100 pt-3">
      <button
        type="button"
        onClick={handleToggle}
        className="flex items-center gap-2 w-full text-left text-xs font-bold text-gray-500 hover:text-gray-800 transition"
      >
        <History className="w-4 h-4 text-gray-400" />
        <span>История изменений</span>
        <ChevronDown
          className={`w-4 h-4 ml-auto transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open && (
        <div className="mt-2.5 space-y-2">
          {loading && <div className="text-xs text-gray-400">Загрузка…</div>}
          {!loading && items && items.length === 0 && (
            <div className="text-xs text-gray-400">
              Изменений пока нет (история ведётся с момента включения).
            </div>
          )}
          {!loading && items && items.length > 0 && (
            <div className="space-y-2">
              {items.map((row) => {
                const meta = ACTION_META[row.action] || {
                  label: row.action,
                  color: '#6b7280',
                  bg: 'rgba(107, 114, 128, 0.14)',
                };
                const snap = row.action === 'delete' ? row.old_data : row.new_data;
                return (
                  <div
                    key={row.id}
                    className="p-2.5 rounded-xl bg-gray-50 border border-gray-100"
                    style={{ borderLeftWidth: 3, borderLeftColor: meta.color }}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className="text-[10px] font-extrabold px-2 py-0.5 rounded"
                        style={{ background: meta.bg, color: meta.color }}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] text-gray-400 ml-auto">
                        {formatDateTime(row.changed_at)}
                      </span>
                    </div>
                    <div className="text-xs font-semibold text-gray-900">{formatSnapshot(snap)}</div>
                    {row.action === 'update' && row.old_data && (
                      <div className="text-[11px] text-gray-500 mt-0.5">
                        было: {formatSnapshot(row.old_data)}
                      </div>
                    )}
                    <div className="text-[11px] text-gray-400 mt-1">
                      {row.changed_by_name || 'Система'}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}