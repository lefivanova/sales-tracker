'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  TrendingUp,
  Layers,
  Users,
  Calendar,
  Target,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { getMonthNorm } from '@/components/ScheduleHistoryModule';

const NAV_GROUPS = [
  { key: 'dashboard', label: 'Сегодня', icon: LayoutDashboard },
  { key: 'analytics', label: 'Показатели', icon: TrendingUp },
  { key: 'attach', label: 'Кросс-матрица', icon: Layers },
  { key: 'plans', label: 'Планы', icon: Target },
  { key: 'users', label: 'Сотрудники', icon: Users },
  { key: 'schedules', label: 'Графики смен', icon: Calendar },
];

export function ManagementAdminPanel({
  profile,
  profiles = [],
  meetings = [],
  catalog = [],
  photoReports = [],
  targetDateStr = '',
  onRefreshData,
}: any) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [pendingSchedules, setPendingSchedules] = useState<any[]>([]);
  const [schedFilterMonth, setSchedFilterMonth] = useState(() =>
    (targetDateStr || new Date().toISOString().slice(0, 10)).slice(0, 7)
  );
  const [busyId, setBusyId] = useState<any>(null);
  const [userSearch, setUserSearch] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const loadPendingSchedules = async () => {
    const { data, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('status', 'pending')
      .order('date', { ascending: true });
    if (!error) setPendingSchedules(data || []);
  };

  useEffect(() => {
    let active = true;
    supabase
      .from('schedules')
      .select('*')
      .eq('status', 'pending')
      .order('date', { ascending: true })
      .then(({ data, error }) => {
        if (active && !error) setPendingSchedules(data || []);
      });
    return () => { active = false; };
  }, []);

  const handleScheduleDecision = async (item, approved) => {
    setBusyId(item.id);
    const nextStatus = approved ? 'approved' : 'rejected';
    const { error } = await supabase
      .from('schedules')
      .update({
        status: nextStatus,
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .eq('id', item.id);
    setBusyId(null);
    if (error) {
      showToast('Ошибка: ' + error.message);
      return;
    }
    setPendingSchedules((prev) => prev.filter((r) => r.id !== item.id));
    showToast(approved ? 'Заявка одобрена' : 'Заявка отклонена');
  };

  const handleApproveAllForUser = async (userId, items) => {
    setBusyId('all-' + userId);
    const ids = items.map((i) => i.id);
    const { error } = await supabase
      .from('schedules')
      .update({
        status: 'approved',
        reviewed_by: profile?.id || null,
        reviewed_at: new Date().toISOString(),
      })
      .in('id', ids);
    setBusyId(null);
    if (error) {
      showToast('Ошибка массового одобрения');
      return;
    }
    setPendingSchedules((prev) => prev.filter((r) => !ids.includes(r.id)));
    showToast(`Одобрено заявок: ${ids.length}`);
  };

  const toggleUserDisabled = async (emp) => {
    setBusyId(emp.id);
    const nextDisabled = !emp.disabled;
    const { error } = await supabase
      .from('profiles')
      .update({ disabled: nextDisabled })
      .eq('id', emp.id);
    setBusyId(null);
    if (error) {
      showToast('Ошибка обновления статуса');
      return;
    }
    showToast(nextDisabled ? `${emp.full_name} отключён` : `${emp.full_name} активен`);
    onRefreshData?.();
  };

  const todayStr = targetDateStr || new Date().toISOString().slice(0, 10);
  const todayMeetings = useMemo(
    () => meetings.filter((m) => m.meeting_date === todayStr),
    [meetings, todayStr]
  );

  const activeUsers = useMemo(
    () => profiles.filter((u) => !u.disabled && !['admin', 'team_lead', 'teamlead', 'srkp'].includes(u.role)),
    [profiles]
  );

  const enteredTodayCount = useMemo(
    () => new Set(todayMeetings.map((m) => m.user_id)).size,
    [todayMeetings]
  );

  const photoDoneTodayCount = useMemo(
    () => new Set(photoReports.filter((p) => p.report_date === todayStr).map((p) => p.user_id)).size,
    [photoReports, todayStr]
  );

  const groupedPending = useMemo(() => {
    const map = new Map();
    for (const item of pendingSchedules) {
      if (!map.has(item.user_id)) {
        const u = profiles.find((p) => p.id === item.user_id);
        map.set(item.user_id, {
          userId: item.user_id,
          name: u?.full_name || 'Сотрудник',
          items: [],
        });
      }
      map.get(item.user_id).items.push(item);
    }
    return [...map.values()];
  }, [pendingSchedules, profiles]);

  const attachMatrix = useMemo(() => {
    const mains = catalog.filter((c) => c.category === 'main');
    const crosses = catalog.filter((c) => c.category === 'cross' || c.category === 'service');
    const matrix = mains.map((main) => {
      const matchedMeets = meetings.filter(
        (m) => m.main_product?.id === main.id || m.main_product?.name === main.name
      );
      const counts = {};
      for (const cr of crosses) {
        const hit = matchedMeets.filter((m) =>
          [...(m.cross_products || []), ...(m.services || [])].some(
            (x) => x?.id === cr.id || x?.name === cr.name
          )
        ).length;
        counts[cr.id] = hit;
      }
      return { main, meetsCount: matchedMeets.length, counts };
    });
    return { mains, crosses, matrix };
  }, [catalog, meetings]);

  const [yStr, mStr] = schedFilterMonth.split('-').map(Number);
  const monthNorm = useMemo(() => getMonthNorm(yStr || 2026, (mStr || 1) - 1), [yStr, mStr]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return profiles;
    return profiles.filter(
      (u) =>
        String(u.full_name || '').toLowerCase().includes(q) ||
        String(u.role || '').toLowerCase().includes(q) ||
        String(u.lc_name || '').toLowerCase().includes(q)
    );
  }, [profiles, userSearch]);

  return (
    <div className="space-y-4 pb-20">
      <div className="bg-white rounded-3xl p-3 shadow-sm border border-gray-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {NAV_GROUPS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            const badge = tab.key === 'schedules' ? pendingSchedules.length : 0;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition ${
                  active
                    ? 'bg-[#4F46E5] text-white shadow-sm'
                    : 'bg-gray-50 text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                      active ? 'bg-white text-[#4F46E5]' : 'bg-amber-500 text-white'
                    }`}
                  >
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {onRefreshData && (
          <button
            type="button"
            onClick={() => {
              onRefreshData();
              loadPendingSchedules();
              showToast('Данные обновлены');
            }}
            className="p-2 rounded-xl bg-gray-50 hover:bg-gray-100 text-gray-600 border border-gray-200"
            title="Обновить данные"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        )}
      </div>

      {activeTab === 'dashboard' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="text-[11px] font-bold text-gray-400">Встреч за {todayStr}</div>
              <div className="text-2xl font-extrabold text-gray-900 mt-1">{todayMeetings.length}</div>
              <div className="text-[11px] text-emerald-600 font-bold mt-0.5">
                {todayMeetings
                  .reduce((a, m) => a + Number(m.total_amount || 0), 0)
                  .toLocaleString('ru-RU')}{' '}
                ₽
              </div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="text-[11px] font-bold text-gray-400">Ввели встречи</div>
              <div className="text-2xl font-extrabold text-gray-900 mt-1">
                {enteredTodayCount} / {activeUsers.length}
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">сотрудников</div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="text-[11px] font-bold text-gray-400">Фото SFA Go</div>
              <div className="text-2xl font-extrabold text-gray-900 mt-1">{photoDoneTodayCount}</div>
              <div className="text-[11px] text-gray-400 mt-0.5">подтвердили сегодня</div>
            </div>
            <div className="bg-white rounded-2xl p-4 shadow-sm border border-gray-100">
              <div className="text-[11px] font-bold text-gray-400">Заявок по графику</div>
              <div className="text-2xl font-extrabold text-amber-600 mt-1">
                {pendingSchedules.length}
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">ждут проверки</div>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-2.5">
            <div className="font-extrabold text-sm text-gray-900">Что сделать сегодня</div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50">
                <span className="font-semibold text-gray-700">Заявки на смены ждут согласования</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('schedules')}
                  className="font-extrabold text-[#4F46E5] hover:underline"
                >
                  {pendingSchedules.length} шт. →
                </button>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-gray-50">
                <span className="font-semibold text-gray-700">Активный штат сотрудников</span>
                <button
                  type="button"
                  onClick={() => setActiveTab('users')}
                  className="font-extrabold text-[#4F46E5] hover:underline"
                >
                  {activeUsers.length} чел. →
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'analytics' && (
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
          <div>
            <h3 className="font-extrabold text-sm text-gray-900">Отчёт по сотрудникам</h3>
            <p className="text-xs text-gray-400">Итоговые суммы и количество встреч по всем записям</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-gray-400 uppercase text-[10px]">
                  <th className="py-2.5 px-3">Сотрудник</th>
                  <th className="py-2.5 px-3">Роль</th>
                  <th className="py-2.5 px-3 text-right">Встреч</th>
                  <th className="py-2.5 px-3 text-right">Сумма</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {profiles.map((emp) => {
                  const uMeets = meetings.filter((m) => m.user_id === emp.id);
                  const sum = uMeets.reduce((a, m) => a + Number(m.total_amount || 0), 0);
                  return (
                    <tr key={emp.id} className="hover:bg-gray-50/70">
                      <td className="py-2.5 px-3 font-bold text-gray-900">{emp.full_name}</td>
                      <td className="py-2.5 px-3 text-gray-500">{emp.role || 'agent'}</td>
                      <td className="py-2.5 px-3 text-right font-bold text-gray-700">{uMeets.length}</td>
                      <td className="py-2.5 px-3 text-right font-extrabold text-emerald-700">
                        {sum.toLocaleString('ru-RU')} ₽
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'attach' && (
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
          <div>
            <h3 className="font-extrabold text-sm text-gray-900">Матрица кросс-продаж</h3>
            <p className="text-xs text-gray-400">
              Сколько раз кросс-продукты и услуги оформлялись вместе с основным продуктом
            </p>
          </div>

          {attachMatrix.matrix.length === 0 || attachMatrix.crosses.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              Недостаточно продуктов в каталоге для построения матрицы
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-gray-100 text-gray-400 text-[10px] uppercase">
                    <th className="py-2.5 px-3">Основной продукт</th>
                    {attachMatrix.crosses.map((cr) => (
                      <th key={cr.id} className="py-2.5 px-2 text-center">
                        {cr.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {attachMatrix.matrix.map(({ main, meetsCount, counts }) => (
                    <tr key={main.id}>
                      <td className="py-2.5 px-3 font-bold text-gray-900">
                        {main.name} <span className="text-gray-400 font-normal">({meetsCount})</span>
                      </td>
                      {attachMatrix.crosses.map((cr) => {
                        const val = counts[cr.id] || 0;
                        const pct = meetsCount > 0 ? Math.round((val / meetsCount) * 100) : 0;
                        return (
                          <td key={cr.id} className="py-2.5 px-2 text-center">
                            {val > 0 ? (
                              <span className="inline-block px-2 py-0.5 rounded-lg bg-indigo-50 text-[#4F46E5] font-extrabold">
                                {val} <span className="text-[10px] font-semibold">({pct}%)</span>
                              </span>
                            ) : (
                              <span className="text-gray-300">—</span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'plans' && (
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
          <h3 className="font-extrabold text-sm text-gray-900">Цели и план-факт</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {catalog
              .filter((c) => c.category === 'main')
              .map((item) => {
                const fact = meetings.filter(
                  (m) => m.main_product?.id === item.id || m.main_product?.name === item.name
                ).length;
                const target = Number(item.daily_plan || 5);
                const pct = target > 0 ? Math.min(100, Math.round((fact / target) * 100)) : 0;
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl border border-gray-100 bg-gray-50/60 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-extrabold text-xs text-gray-900">{item.name}</span>
                      <span className="text-xs font-extrabold text-[#4F46E5]">{pct}%</span>
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Факт: <b>{fact}</b> · Цель: <b>{target}</b>
                    </div>
                    <div className="h-2 rounded-full bg-gray-200 overflow-hidden">
                      <div className="h-full bg-[#4F46E5] rounded-full" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="font-extrabold text-sm text-gray-900">Сотрудники ({filteredUsers.length})</h3>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
              placeholder="Поиск по имени или роли…"
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold w-60"
            />
          </div>

          <div className="divide-y divide-gray-100">
            {filteredUsers.map((emp) => (
              <div key={emp.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-extrabold text-xs text-gray-900">{emp.full_name}</div>
                  <div className="text-[11px] text-gray-400">
                    Роль: {emp.role || 'agent'} {emp.lc_name ? `· ${emp.lc_name}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={busyId === emp.id}
                  onClick={() => toggleUserDisabled(emp)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    emp.disabled
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-red-50 text-red-600 border-red-200'
                  }`}
                >
                  {emp.disabled ? 'Включить' : 'Отключить'}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'schedules' && (
        <div className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <h3 className="font-extrabold text-sm text-gray-900">Заявки по графику смен</h3>
              <p className="text-xs text-gray-400">
                Норма месяца: {monthNorm.exact ? '' : '≈'}
                {monthNorm.hours} ч · {monthNorm.days} раб. дн.
              </p>
            </div>
            <input
              type="month"
              value={schedFilterMonth}
              onChange={(e) => e.target.value && setSchedFilterMonth(e.target.value)}
              className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold"
            />
          </div>

          {groupedPending.length === 0 ? (
            <div className="py-8 text-center text-xs text-gray-400">
              Новых заявок на проверку нет
            </div>
          ) : (
            <div className="space-y-3">
              {groupedPending.map((grp) => (
                <div
                  key={grp.userId}
                  className="rounded-2xl border border-gray-200 bg-gray-50/60 p-3.5 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <div className="font-extrabold text-xs text-gray-900">{grp.name}</div>
                      <div className="text-[11px] text-gray-400">{grp.items.length} заявок</div>
                    </div>
                    <button
                      type="button"
                      disabled={busyId === 'all-' + grp.userId}
                      onClick={() => handleApproveAllForUser(grp.userId, grp.items)}
                      className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-extrabold"
                    >
                      Одобрить все
                    </button>
                  </div>

                  <div className="space-y-1.5">
                    {grp.items.map((it) => (
                      <div
                        key={it.id}
                        className="bg-white rounded-xl p-2.5 border border-gray-100 flex items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <span className="font-bold text-gray-900">{it.date}</span>{' '}
                          <span className="text-gray-500">
                            · {it.type}{' '}
                            {it.start_time && it.end_time
                              ? `(${String(it.start_time).slice(0, 5)}–${String(it.end_time).slice(0, 5)})`
                              : ''}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === it.id}
                            onClick={() => handleScheduleDecision(it, true)}
                            className="p-1.5 rounded-lg bg-emerald-600 text-white"
                            title="Одобрить"
                          >
                            <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === it.id}
                            onClick={() => handleScheduleDecision(it, false)}
                            className="p-1.5 rounded-lg bg-red-600 text-white"
                            title="Отклонить"
                          >
                            <X className="w-3.5 h-3.5" strokeWidth={2.5} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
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