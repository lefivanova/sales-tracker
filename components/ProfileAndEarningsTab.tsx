'use client';

import { useMemo, useState } from 'react';
import { Award, MapPin, Flame, Wallet, ChevronDown, Calendar } from 'lucide-react';
import {
  computeUserAchievements,
  extractAchievementTracksFromCatalog,
  getInitials,
  isCompactedSummaryMeeting,
  getMeetingCountValue,
} from '@/lib/trackerConfig';
import { supabase } from '@/lib/supabase';

const PERIODS = [
  { id: 'today', label: 'Сегодня' },
  { id: 'yesterday', label: 'Вчера' },
  { id: 'week', label: 'Неделя' },
  { id: 'month', label: 'Месяц' },
  { id: 'all', label: 'Всё время' },
];

export function ProfileAndEarningsTab({
  profile,
  meetings = [],
  catalog = [],
  targetDateStr = '',
  onOpenSchedule,
  onProfileUpdated,
}: any) {
  const [viewMode, setViewMode] = useState('profile');
  const [period, setPeriod] = useState('month');
  const [taxDeduction, setTaxDeduction] = useState(false);
  const [convAdj, setConvAdj] = useState(0);
  const [mpAdj, setMpAdj] = useState(0);
  const [vocAdj, setVocAdj] = useState(0);
  const [expandedCat, setExpandedCat] = useState<Record<string, boolean>>({ main: true, cross: true, service: true });
  const [editingMetro, setEditingMetro] = useState(false);
  const [metroInput, setMetroInput] = useState(profile?.metro || '');
  const [savingMetro, setSavingMetro] = useState(false);
  const [selectedTrack, setSelectedTrack] = useState<any>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2200);
  };

  const myAllMeetings = useMemo(
    () => (meetings || []).filter((m) => m.user_id === profile?.id),
    [meetings, profile?.id]
  );

  const periodMeetings = useMemo(() => {
    const baseIso = targetDateStr || new Date().toISOString().slice(0, 10);
    const monthPrefix = baseIso.slice(0, 7);
    const d = new Date(baseIso + 'T00:00:00');
    const yest = new Date(d);
    yest.setDate(yest.getDate() - 1);
    const yestIso = yest.toISOString().slice(0, 10);
    const weekAgo = new Date(d);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekIso = weekAgo.toISOString().slice(0, 10);

    return myAllMeetings.filter((m) => {
      if (period === 'today') return m.meeting_date === baseIso;
      if (period === 'yesterday') return m.meeting_date === yestIso;
      if (period === 'week') return m.meeting_date >= weekIso;
      if (period === 'month') return m.meeting_date?.startsWith(monthPrefix);
      return true;
    });
  }, [myAllMeetings, period, targetDateStr]);

  const monthPrefix = (targetDateStr || new Date().toISOString().slice(0, 10)).slice(0, 7);
  const customAchievementTracks = useMemo(
    () => extractAchievementTracksFromCatalog(catalog),
    [catalog]
  );
  const tracks = useMemo(
    () => computeUserAchievements(myAllMeetings, monthPrefix, customAchievementTracks),
    [myAllMeetings, monthPrefix, customAchievementTracks]
  );
  const pinnedBadgeId = profile?.avatar_badge || null;
  const pinnedBadge = useMemo(
    () => tracks.flatMap((t) => t.levels || []).find((l) => l.id === pinnedBadgeId) || null,
    [tracks, pinnedBadgeId]
  );

  const streak = useMemo(() => {
    const dates = [...new Set(myAllMeetings.map((m) => m.meeting_date).filter(Boolean))].sort();
    if (!dates.length) return 0;
    let count = 1;
    for (let i = dates.length - 1; i > 0; i--) {
      const cur = new Date(dates[i] + 'T00:00:00').getTime();
      const prev = new Date(dates[i - 1] + 'T00:00:00').getTime();
      if (Math.round((cur - prev) / 86400000) === 1) count += 1;
      else break;
    }
    return count;
  }, [myAllMeetings]);

  const breakdown = useMemo(() => {
    let mainTotal = 0;
    let crossTotal = 0;
    let serviceTotal = 0;
    const mainMap = new Map();
    const crossMap = new Map();
    const serviceMap = new Map();

    const addItem = (map, key, name, amount, date, status) => {
      if (!map.has(key)) map.set(key, { key, name, count: 0, amount: 0, entries: [] });
      const entry = map.get(key);
      entry.count += 1;
      entry.amount += Number(amount || 0);
      entry.entries.push({ date, status, amount: Number(amount || 0) });
    };

    for (const m of periodMeetings) {
      if (isCompactedSummaryMeeting(m)) {
        mainTotal += Number(m.main_product?.main_total || 0);
        crossTotal += Number(m.main_product?.cross_total || 0);
        serviceTotal += Number(m.main_product?.service_total || 0);
        const pCounts = m.main_product?.product_counts || {};
        const pAmounts = m.main_product?.product_amounts || {};
        for (const [prodName, amt] of Object.entries(pAmounts)) {
          const cnt = Number(pCounts[prodName] || 1);
          if (!mainMap.has(prodName)) {
            mainMap.set(prodName, {
              key: prodName,
              name: `${prodName} (архив)`,
              count: 0,
              amount: 0,
              entries: [],
            });
          }
          const entry = mainMap.get(prodName);
          entry.count += cnt;
          entry.amount += Number(amt || 0);
        }
        continue;
      }
      if (m.main_product?.name) {
        const amt = Number(m.main_product.price || 0);
        mainTotal += amt;
        addItem(
          mainMap,
          m.main_product.name,
          m.main_product.name,
          amt,
          m.meeting_date,
          m.main_product.variant || ''
        );
      }
      for (const c of m.cross_products || []) {
        if (!c?.name) continue;
        const amt = Number(c.price || 0);
        crossTotal += amt;
        addItem(crossMap, c.name, c.name, amt, m.meeting_date, c.status || '');
      }
      for (const s of m.services || []) {
        if (!s?.name) continue;
        const amt = Number(s.price || 0);
        serviceTotal += amt;
        addItem(serviceMap, s.name, s.name, amt, m.meeting_date, s.status || '');
      }
    }

    const rawTotal = periodMeetings.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
    const factor = 1 + convAdj * 0.05 + mpAdj * 0.05 + vocAdj * 0.05;
    const adjusted = rawTotal * factor;
    const finalSum = Math.round(taxDeduction ? adjusted * 0.87 : adjusted);

    return {
      rawTotal,
      finalSum,
      mainTotal,
      crossTotal,
      serviceTotal,
      mainItems: [...mainMap.values()].sort((a, b) => b.amount - a.amount),
      crossItems: [...crossMap.values()].sort((a, b) => b.amount - a.amount),
      serviceItems: [...serviceMap.values()].sort((a, b) => b.amount - a.amount),
    };
  }, [periodMeetings, convAdj, mpAdj, vocAdj, taxDeduction]);

  const cycleAdj = (setter) => setter((prev) => (prev === 0 ? -1 : prev === -1 ? 1 : 0));

  const saveMetro = async () => {
    if (!profile?.id) return;
    setSavingMetro(true);
    const clean = metroInput.trim().slice(0, 64);
    const { error } = await supabase.from('profiles').update({ metro: clean || null }).eq('id', profile.id);
    setSavingMetro(false);
    if (error) {
      showToast('Ошибка сохранения населенного пункта');
      return;
    }
    setEditingMetro(false);
    showToast(clean ? 'Населенный пункт сохранён' : 'Населенный пункт убран');
    onProfileUpdated?.({ metro: clean || null });
  };

  const setAvatarBadge = async (badgeId) => {
    if (!profile?.id) return;
    const { error } = await supabase.from('profiles').update({ avatar_badge: badgeId }).eq('id', profile.id);
    if (error) {
      showToast('Не удалось обновить бейдж');
      return;
    }
    setSelectedTrack(null);
    showToast(badgeId ? 'Награда поставлена на аватар' : 'Аватар сброшен');
    onProfileUpdated?.({ avatar_badge: badgeId });
  };

  const monthMeetingsCount = myAllMeetings
    .filter((m) => m.meeting_date?.startsWith(monthPrefix))
    .reduce((acc, m) => acc + getMeetingCountValue(m), 0);
  const periodMeetingsCount = periodMeetings.reduce((acc, m) => acc + getMeetingCountValue(m), 0);
  const monthIncomeSum = myAllMeetings
    .filter((m) => m.meeting_date?.startsWith(monthPrefix))
    .reduce((acc, m) => acc + Number(m.total_amount || 0), 0);

  return (
    <div className="space-y-4 pb-20">
      <div className="bg-white p-1.5 rounded-2xl grid grid-cols-2 max-w-md shadow-sm">
        <button
          type="button"
          onClick={() => setViewMode('profile')}
          className={`py-2 rounded-xl text-xs font-extrabold transition ${
            viewMode === 'profile' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Профиль и награды
        </button>
        <button
          type="button"
          onClick={() => setViewMode('earnings')}
          className={`py-2 rounded-xl text-xs font-extrabold transition ${
            viewMode === 'earnings' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
          }`}
        >
          Заработок
        </button>
      </div>

      {viewMode === 'profile' ? (
        <>
          <section className="bg-white rounded-3xl overflow-hidden shadow-sm border border-gray-100">
            <div
              className="h-20 relative"
              style={{
                background: 'linear-gradient(120deg, rgba(79,70,229,0.22), rgba(245,158,11,0.16), rgba(79,70,229,0.06))',
              }}
            >
              {streak > 0 && (
                <div className="absolute top-3 right-3 bg-white/95 border border-amber-200 text-amber-600 px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1 shadow-sm">
                  <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                  <span>{streak} дн. подряд</span>
                </div>
              )}
            </div>

            <div className="px-5 pb-5 -mt-9 space-y-3">
              <div className="w-18 h-18 rounded-2xl bg-[#4F46E5] text-white font-extrabold text-2xl flex items-center justify-center border-4 border-white shadow-md">
                {pinnedBadge?.icon || getInitials(profile?.full_name)}
              </div>

              <div>
                <h2 className="text-xl font-extrabold text-gray-900">{profile?.full_name || 'Сотрудник'}</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  {profile?.role || 'agent'} {profile?.lc_name ? `· ${profile.lc_name}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {!editingMetro ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMetroInput(profile?.metro || '');
                      setEditingMetro(true);
                    }}
                    className="px-3 py-1.5 rounded-full bg-gray-50 hover:bg-gray-100 border border-gray-200 text-xs font-bold text-gray-700 inline-flex items-center gap-1.5"
                  >
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    <span>{profile?.metro ? profile.metro : 'Указать Населенный пункт'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-2 flex-wrap w-full bg-gray-50 p-2.5 rounded-2xl border border-gray-200">
                    <input
                      type="text"
                      value={metroInput}
                      onChange={(e) => setMetroInput(e.target.value)}
                      placeholder="Например, Москва"
                      className="flex-1 min-w-36 bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs font-bold"
                    />
                    <button
                      type="button"
                      disabled={savingMetro}
                      onClick={saveMetro}
                      className="px-3 py-1.5 rounded-xl bg-[#4F46E5] text-white text-xs font-bold"
                    >
                      Сохранить
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingMetro(false)}
                      className="px-3 py-1.5 rounded-xl bg-gray-200 text-gray-700 text-xs font-bold"
                    >
                      Отмена
                    </button>
                  </div>
                )}

                {onOpenSchedule && (
                  <button
                    type="button"
                    onClick={onOpenSchedule}
                    className="px-3 py-1.5 rounded-full bg-indigo-50 text-[#4F46E5] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-indigo-100"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Открыть график</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 border-t border-gray-100 bg-gray-50/50 divide-x divide-gray-100">
              <button
                type="button"
                onClick={() => setViewMode('earnings')}
                className="p-3.5 text-center hover:bg-gray-100/70 transition"
              >
                <div className="text-[11px] font-bold text-gray-400">Заработок за месяц</div>
                <div className="text-lg font-extrabold text-emerald-700 mt-0.5">
                  {monthIncomeSum.toLocaleString('ru-RU')} ₽
                </div>
                <div className="text-[10px] font-bold text-[#4F46E5] mt-0.5">детализация →</div>
              </button>
              <div className="p-3.5 text-center">
                <div className="text-[11px] font-bold text-gray-400">Встреч за месяц</div>
                <div className="text-lg font-extrabold text-gray-900 mt-0.5">{monthMeetingsCount}</div>
                <div className="text-[10px] text-gray-400 mt-0.5">всего встреч</div>
              </div>
            </div>
          </section>

          <section className="bg-white rounded-3xl p-4 shadow-sm border border-gray-100 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-extrabold text-sm text-gray-900">
                <Award className="w-4 h-4 text-[#4F46E5]" />
                <span>Достижения и треки</span>
              </div>
              <span className="text-xs font-bold text-gray-400">
                {tracks.filter((t) => t.best).length} / {tracks.length}
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5">
              {tracks.map((tr) => {
                const activeBadge = tr.best || tr.levels?.[0];
                const pct = Math.round((tr.progress || 0) * 100);
                return (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setSelectedTrack(tr)}
                    className="p-3 rounded-2xl border border-gray-100 bg-gray-50/70 hover:bg-indigo-50/50 hover:border-indigo-200 text-left space-y-2 transition"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xl">{activeBadge?.icon || '🏅'}</span>
                      <span className="text-[11px] font-extrabold text-[#4F46E5]">{pct}%</span>
                    </div>
                    <div>
                      <div className="text-[11px] font-bold text-gray-400 truncate">{tr.title}</div>
                      <div className="text-xs font-extrabold text-gray-900 truncate">
                        {activeBadge?.name || tr.title}
                      </div>
                    </div>
                    <div className="h-1.5 rounded-full bg-gray-200 overflow-hidden">
                      <div
                        className="h-full bg-[#4F46E5] rounded-full transition-all"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </>
      ) : (
        <section className="bg-white rounded-3xl p-4 md:p-5 shadow-sm border border-gray-100 space-y-4">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {PERIODS.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => setPeriod(p.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition ${
                  period === p.id ? 'bg-[#4F46E5] text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          <div className="bg-gray-900 text-white rounded-2xl p-4 flex items-center justify-between gap-3">
            <div>
              <div className="text-[11px] uppercase tracking-wider text-gray-400 font-bold">
                Примерный заработок
              </div>
              <div className="text-2xl font-extrabold text-emerald-400 mt-1">
                {breakdown.finalSum.toLocaleString('ru-RU')} ₽
              </div>
              <div className="text-[11px] text-gray-400 mt-0.5">
                {periodMeetingsCount} встреч {taxDeduction ? '· с учётом −13% НДФЛ' : ''}
              </div>
            </div>
            <Wallet className="w-8 h-8 text-indigo-400 shrink-0" />
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setTaxDeduction((v) => !v)}
              className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition ${
                taxDeduction
                  ? 'bg-[#4F46E5] text-white border-[#4F46E5]'
                  : 'bg-gray-50 text-gray-600 border-gray-200'
              }`}
            >
              −13% налог
            </button>
            {[
              { state: convAdj, setter: setConvAdj, label: 'конверсия' },
              { state: mpAdj, setter: setMpAdj, label: 'МП' },
              { state: vocAdj, setter: setVocAdj, label: 'VOC' },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => cycleAdj(item.setter)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition ${
                  item.state === 1
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : item.state === -1
                    ? 'bg-red-600 text-white border-red-600'
                    : 'bg-gray-50 text-gray-600 border-gray-200'
                }`}
              >
                {item.state === 1 ? '+5%' : item.state === -1 ? '−5%' : '±5%'} {item.label}
              </button>
            ))}
          </div>

          {[
            { key: 'main', title: 'Продажи', total: breakdown.mainTotal, items: breakdown.mainItems },
            { key: 'cross', title: 'Кросс-продажи', total: breakdown.crossTotal, items: breakdown.crossItems },
            { key: 'service', title: 'Услуги', total: breakdown.serviceTotal, items: breakdown.serviceItems },
          ].map((cat) => {
            const open = Boolean(expandedCat[cat.key]);
            return (
              <div key={cat.key} className="border-t border-gray-100 pt-2">
                <button
                  type="button"
                  onClick={() => setExpandedCat((prev) => ({ ...prev, [cat.key]: !prev[cat.key] }))}
                  className="w-full py-2 flex items-center justify-between text-left"
                >
                  <span className="font-extrabold text-sm text-gray-900">{cat.title}</span>
                  <span className="inline-flex items-center gap-2 text-xs font-extrabold text-gray-700">
                    <span>{cat.total.toLocaleString('ru-RU')} ₽</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {open && (
                  <div className="space-y-1.5 pb-2">
                    {cat.items.length === 0 ? (
                      <div className="text-xs text-gray-400 py-1">Нет данных</div>
                    ) : (
                      cat.items.map((it) => (
                        <div
                          key={it.key}
                          className="flex items-center justify-between text-xs bg-gray-50 px-3 py-2 rounded-xl"
                        >
                          <div>
                            <div className="font-bold text-gray-800">{it.name}</div>
                            <div className="text-[10px] text-gray-400">{it.count} раз</div>
                          </div>
                          <span className="font-extrabold text-emerald-700">
                            {it.amount.toLocaleString('ru-RU')} ₽
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </section>
      )}

      {selectedTrack && (
        <div
          onClick={() => setSelectedTrack(null)}
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-sm rounded-3xl p-5 shadow-2xl space-y-3"
          >
            <div className="flex items-center gap-3">
              <span className="text-3xl">{(selectedTrack.best || selectedTrack.levels?.[0])?.icon || '🏅'}</span>
              <div>
                <div className="font-extrabold text-base text-gray-900">{selectedTrack.title}</div>
                <div className="text-xs text-gray-500">
                  Набрано: <strong>{selectedTrack.val || 0}</strong> из{' '}
                  <strong>{(selectedTrack.next || selectedTrack.best || selectedTrack.levels?.[0])?.target || 1}</strong>{' '}
                  ({Math.round((selectedTrack.progress || 0) * 100)}%)
                </div>
              </div>
            </div>

            {selectedTrack.levels && selectedTrack.levels.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {selectedTrack.levels.map((lvl: any) => {
                  const achieved = Number(selectedTrack.val || 0) >= Number(lvl.target || 0);
                  return (
                    <div
                      key={lvl.id}
                      className={`flex items-center justify-between px-3 py-2 rounded-2xl text-xs border ${
                        achieved
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : 'bg-gray-50 border-gray-100 text-gray-600'
                      }`}
                    >
                      <span className="font-bold flex items-center gap-1.5">
                        <span>{lvl.icon || selectedTrack.icon || '🏅'}</span>
                        <span>{lvl.name}</span>
                      </span>
                      <span className="font-extrabold">
                        {achieved ? '✓ ' : ''}Цель: {lvl.target}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {selectedTrack.best && (
              <button
                type="button"
                onClick={() =>
                  setAvatarBadge(pinnedBadgeId === selectedTrack.best.id ? null : selectedTrack.best.id)
                }
                className="w-full py-2.5 rounded-2xl bg-[#4F46E5] text-white text-xs font-extrabold"
              >
                {pinnedBadgeId === selectedTrack.best.id
                  ? 'Убрать награду с аватара'
                  : `Поставить на аватар: ${selectedTrack.best.name}`}
              </button>
            )}

            <button
              type="button"
              onClick={() => setSelectedTrack(null)}
              className="w-full py-2 rounded-2xl bg-gray-100 text-gray-700 text-xs font-bold"
            >
              Закрыть
            </button>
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