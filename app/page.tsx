// @ts-nocheck
'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  BarChart2,
  Trophy,
  Users,
  User,
  Bell,
  MoreVertical,
  Check,
  Plus,
  Shield,
  Award,
  MapPin,
  EyeOff,
  Calendar,
  Send,
  LogOut,
  Megaphone,
  ChevronDown,
  ChevronUp,
  Pencil,
  Copy,
  Trash2,
  Smartphone,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  isItemAllowedForMain,
  isItemFocusForMain,
  calculateMissedAndPotential,
  getInitials,
  getTieredPrice,
  computeUserAchievements,
  REACTION_EMOJIS,
  ROLES,
} from '@/lib/trackerConfig';
import AdminModal from '@/components/AdminModal';
import TeamReportView from '@/components/TeamReportView';

export default function SalesTrackerApp() {
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [loading, setLoading] = useState(true);

  // Основные данные приложения
  const [activeTab, setActiveTab] = useState('report');
  const [showTeamReport, setShowTeamReport] = useState(false);
  const [profile, setProfile] = useState(null);
  const [profiles, setProfiles] = useState([]);
  const [catalog, setCatalog] = useState([]);
  const [meetings, setMeetings] = useState([]);
  const [shifts, setShifts] = useState([]);
  const [posts, setPosts] = useState([]);

  // Состояния UI
  const [showAdmin, setShowAdmin] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [baseTimestamp, setBaseTimestamp] = useState(0);

  // Конструктор встречи (вкладка Отчёт)
  const [editingMeetingId, setEditingMeetingId] = useState(null);
  const [selectedMain, setSelectedMain] = useState(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [showCrossPicker, setShowCrossPicker] = useState(false);
  const [selectedCross, setSelectedCross] = useState([]);
  const [selectedServices, setSelectedServices] = useState([]);
  const [mpPlatform, setMpPlatform] = useState('Android');
  const [mpInstalled, setMpInstalled] = useState(null);
  const [comboApproved, setComboApproved] = useState(null);
  const [isPensioner, setIsPensioner] = useState(null);

  // Фильтры и раскрытие карточек в "Сегодняшние встречи"
  const [reportSubTab, setReportSubTab] = useState('meetings');
  const [historyPeriod, setHistoryPeriod] = useState('today'); // today | yesterday | week | month | prev_month
  const [expandedMeetings, setExpandedMeetings] = useState({});
  const [reportCommentDrafts, setReportCommentDrafts] = useState({});

  // Фильтры вкладок Топ и Кросс
  const [topSubTab, setTopSubTab] = useState('plans');
  const [selectedLC, setSelectedLC] = useState('Все ЛЦ');
  const [crossEmployeeFilter, setCrossEmployeeFilter] = useState('ALL');
  const [commentDrafts, setCommentDrafts] = useState({});

  useEffect(() => {
    setBaseTimestamp(Date.now());

    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setSession(s);
      if (s) loadAllData(s.user.id);
      else setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) loadAllData(s.user.id);
      else setLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadAllData = async (uid) => {
    setLoading(true);
    const [pRes, allPRes, catRes, mRes, sRes, postRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).single(),
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('catalog_items').select('*').order('sort_order'),
      supabase.from('meetings').select('*').order('created_at', { ascending: false }),
      supabase.from('shifts').select('*'),
      supabase.from('posts').select('*').order('created_at', { ascending: false }),
    ]);

    if (pRes.data) setProfile(pRes.data);
    if (allPRes.data) setProfiles(allPRes.data);
    if (catRes.data) setCatalog(catRes.data);
    if (mRes.data) setMeetings(mRes.data);
    if (sRes.data) setShifts(sRes.data);
    if (postRes.data) setPosts(postRes.data);
    setLoading(false);
  };

  const handleAuth = async (e) => {
    e.preventDefault();
    if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) alert(error.message);
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullNameInput || email.split('@')[0] } },
      });
      if (error) alert(error.message);
      else alert('Регистрация успешна! Теперь войдите в аккаунт.');
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
  };

  const targetDateStr = useMemo(() => {
    if (!baseTimestamp) return '';
    const d = new Date(baseTimestamp);
    d.setDate(d.getDate() + selectedDayOffset);
    return d.toISOString().split('T')[0];
  }, [baseTimestamp, selectedDayOffset]);

  const activeMainObject = useMemo(() => {
    if (!selectedMain) return null;
    const variant = selectedMain.variants?.[selectedVariantIdx] || {
      label: 'Стандарт',
      price: 0,
    };
    return {
      id: selectedMain.id,
      name: selectedMain.name,
      variant: variant.label,
      price: Number(variant.price || 0),
      show_cross: selectedMain.show_cross,
      show_services: selectedMain.show_services,
      show_mp: selectedMain.show_mp, allowed_ids: selectedMain.allowed_ids, potential_ids: selectedMain.potential_ids, is_combo: selectedMain.is_combo, is_pension: selectedMain.is_pension,
    };
  }, [selectedMain, selectedVariantIdx]);

  const calcResult = useMemo(() => {
    return calculateMissedAndPotential({
      mainProduct: activeMainObject,
      selectedCross,
      selectedServices,
      catalog,
      comboApproved,
      isPensioner,
    });
  }, [activeMainObject, selectedCross, selectedServices, catalog, comboApproved]);

  const resetConstructor = () => {
    setEditingMeetingId(null);
    setSelectedMain(null);
    setSelectedVariantIdx(0);
    setSelectedCross([]);
    setSelectedServices([]);
    setShowCrossPicker(false);
    setMpInstalled(null);
    setComboApproved(null);
    setIsPensioner(null);
  };

  const handleSelectMain = (item) => {
    setSelectedMain(item);
    setSelectedVariantIdx(0);
    setSelectedCross([]);
    setSelectedServices([]);
    setShowCrossPicker(false);
    setMpInstalled(null);
    setComboApproved(null);
    setIsPensioner(null);
  };

  const toggleCrossProduct = (item) => {
    const exists = selectedCross.find((c) => c.id === item.id);
    if (exists) {
      setSelectedCross((prev) => prev.filter((c) => c.id !== item.id));
    } else {
      const v = item.variants?.[0] || { label: 'Стандарт', price: 0 };
      setSelectedCross((prev) => [
        ...prev,
        { id: item.id, external_id: item.external_id, name: item.name, variant: v.label, price: Number(v.price || 0) },
      ]);
    }
    setShowCrossPicker(false);
    if (!exists && (item.external_id === 204 || item.name.toLowerCase().includes('кредитный лимит'))) {
      setComboApproved(true);
    }
  };

  const toggleService = (item) => {
    const exclId = item.external_id === 301 ? 302 : item.external_id === 302 ? 301 : null;
    const exists = selectedServices.find((s) => s.id === item.id);
    if (exists) {
      setSelectedServices((prev) => prev.filter((s) => s.id !== item.id));
    } else {
      const v = item.variants?.[0] || { label: 'Стандарт', price: 0 };
      setSelectedServices((prev) => [
        ...(exclId ? prev.filter((s) => s.external_id !== exclId) : prev),
        ...prev,
        { id: item.id, external_id: item.external_id, name: item.name, variant: v.label, price: Number(v.price || 0) },
      ]);
    }
  };

  const handleSaveMeeting = async () => {
    if (!activeMainObject || !session) return;
    if (activeMainObject.show_mp && mpInstalled === null) return;

    const tags = [];
    if (mpInstalled) tags.push('МП');
    if (activeMainObject.name.includes('Х5')) tags.push('Х5');
    if (comboApproved) tags.push('Комбо');

    const nowTime = new Date().toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const payload = {
      user_id: session.user.id,
      meeting_date: targetDateStr,
      meeting_time: nowTime,
      main_product: activeMainObject,
      cross_products: selectedCross,
      services: selectedServices,
      missed_items: calcResult.missed,
      mp_platform: activeMainObject.show_mp ? mpPlatform : null,
      mp_installed: activeMainObject.show_mp ? mpInstalled : null,
      combo_approved: comboApproved,
      is_pensioner: isPensioner,
      total_amount: calcResult.total,
      potential_amount: calcResult.potential,
      tags,
    };

    const { error } = editingMeetingId
      ? await supabase.from('meetings').update(payload).eq('id', editingMeetingId)
      : await supabase.from('meetings').insert(payload);

    if (error) {
      alert('Ошибка сохранения: ' + error.message);
      return;
    }

    resetConstructor();
    await loadAllData(session.user.id);
  };

  const handleEditMeeting = (m) => {
    const catalogMain = catalog.find((c) => c.name === m.main_product?.name);
    if (!catalogMain) return;
    const vIdx = Math.max(
      0,
      (catalogMain.variants || []).findIndex((v) => v.label === m.main_product?.variant)
    );
    setEditingMeetingId(m.id);
    setSelectedMain(catalogMain);
    setSelectedVariantIdx(vIdx);
    setSelectedCross(m.cross_products || []);
    setSelectedServices(m.services || []);
    setMpPlatform(m.mp_platform || 'Android');
    setMpInstalled(m.mp_installed ?? null);
    setComboApproved(m.combo_approved ?? null);
    setIsPensioner(m.is_pensioner ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyMeeting = (m) => {
    const lines = [
      `Встреча: ${m.main_product?.name} (${m.main_product?.variant}) — ${m.main_product?.price} ₽`,
      ...(m.cross_products || []).map((c) => `+ Кросс: ${c.name} — ${c.price} ₽`),
      ...(m.services || []).map((s) => `+ Услуга: ${s.name} — ${s.price} ₽`),
      `МП (${m.mp_platform || 'Android'}): ${m.mp_installed ? 'Установил' : 'Не установил'}`,
      `Комбо: ${m.combo_approved ? 'Одобрили' : 'Не одобрили'}`,
      `Пенсионер: ${m.is_pensioner ? 'Да' : 'Нет'}`,
      `Итого: ${m.total_amount} ₽ (упущено: +${
        (m.missed_items || []).reduce((a, x) => a + Number(x.price || 0), 0)
      } ₽)`,
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    alert('Отчёт по встрече скопирован!');
  };

  const handleDeleteOwnMeeting = async (meetingId) => {
    if (!confirm('Удалить эту встречу?')) return;
    await supabase.from('meetings').delete().eq('id', meetingId);
    await loadAllData(session.user.id);
  };

  const handleToggleShift = async (dateStr) => {
    if (!session) return;
    const existing = shifts.find(
      (s) => s.user_id === session.user.id && s.shift_date === dateStr
    );
    const order = ['empty', 'scheduled', 'worked'];
    const nextStatus =
      order[(order.indexOf(existing?.status || 'empty') + 1) % order.length];
    const nextPoints = nextStatus === 'worked' ? 3 : nextStatus === 'scheduled' ? 0 : -3;

    await supabase.from('shifts').upsert(
      {
        user_id: session.user.id,
        shift_date: dateStr,
        status: nextStatus,
        plan_points: nextPoints,
      },
      { onConflict: 'user_id,shift_date' }
    );
    await loadAllData(session.user.id);
  };

  const handleAddReaction = async (meeting, emoji) => {
    const current = meeting.reactions || {};
    const updated = { ...current, [emoji]: (current[emoji] || 0) + 1 };
    await supabase.from('meetings').update({ reactions: updated }).eq('id', meeting.id);
    await loadAllData(session.user.id);
  };

  const handleAddComment = async (meeting, customDraftMap, setCustomDraftMap) => {
    const text = (customDraftMap[meeting.id] || '').trim();
    if (!text) return;
    const updated = [
      ...(meeting.comments || []),
      {
        author: profile?.full_name || 'Коллега',
        text,
        time: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      },
    ];
    await supabase.from('meetings').update({ comments: updated }).eq('id', meeting.id);
    setCustomDraftMap((prev) => ({ ...prev, [meeting.id]: '' }));
    await loadAllData(session.user.id);
  };

  const myMeetings = useMemo(
    () => meetings.filter((m) => m.user_id === session?.user?.id),
    [meetings, session]
  );

  // Фильтрация встреч по выбранному периоду (Сегодня / Вчера / Неделя / Месяц / Прошлый мес.)
  const filteredHistoryMeetings = useMemo(() => {
    if (!baseTimestamp) return [];
    const base = new Date(baseTimestamp);
    const todayIso = base.toISOString().split('T')[0];

    const yest = new Date(base);
    yest.setDate(yest.getDate() - 1);
    const yestIso = yest.toISOString().split('T')[0];

    const weekAgo = new Date(base);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const weekIso = weekAgo.toISOString().split('T')[0];

    const curMonthPrefix = todayIso.slice(0, 7);
    const prevM = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    const prevMonthPrefix = `${prevM.getFullYear()}-${String(prevM.getMonth() + 1).padStart(
      2,
      '0'
    )}`;

    return myMeetings.filter((m) => {
      if (historyPeriod === 'today') return m.meeting_date === (targetDateStr || todayIso);
      if (historyPeriod === 'yesterday') return m.meeting_date === yestIso;
      if (historyPeriod === 'week') return m.meeting_date >= weekIso;
      if (historyPeriod === 'month') return m.meeting_date?.startsWith(curMonthPrefix);
      if (historyPeriod === 'prev_month') return m.meeting_date?.startsWith(prevMonthPrefix);
      return true;
    });
  }, [myMeetings, historyPeriod, baseTimestamp, targetDateStr]);

  const myTodayMeetings = useMemo(
    () => myMeetings.filter((m) => m.meeting_date === targetDateStr),
    [myMeetings, targetDateStr]
  );
  const todaySum = myTodayMeetings.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
  const monthSum = myMeetings.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
  const avgCheck =
    myTodayMeetings.length > 0 ? Math.round(todaySum / myTodayMeetings.length) : 0;

  const weekDays = useMemo(() => {
    if (!baseTimestamp) return [];
    const names = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseTimestamp);
      d.setDate(d.getDate() + i);
      return {
        offset: i,
        dayNum: d.getDate(),
        dayName: names[d.getDay()],
        dateStr: d.toISOString().split('T')[0],
      };
    });
  }, [baseTimestamp]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center text-gray-500 text-sm">
        Загрузка трекера...
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center p-4">
        <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-sm space-y-5">
          <div className="text-center space-y-1">
            <div className="w-14 h-14 rounded-2xl bg-[#4F46E5] text-white font-bold text-xl flex items-center justify-center mx-auto">
              SL
            </div>
            <h1 className="text-2xl font-bold text-gray-900 pt-2">Трекер продаж</h1>
            <p className="text-xs text-gray-500">Вход в рабочее пространство команды</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'register' && (
              <input
                type="text"
                required
                placeholder="Фамилия И. (например, Иванов М.)"
                value={fullNameInput}
                onChange={(e) => setFullNameInput(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm"
              />
            )}
            <input
              type="email"
              required
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm"
            />
            <input
              type="password"
              required
              placeholder="Пароль (минимум 6 символов)"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm"
            />
            <button
              type="submit"
              className="w-full bg-[#4F46E5] text-white font-semibold py-3.5 rounded-2xl text-sm shadow-sm hover:bg-indigo-700 transition"
            >
              {authMode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </form>

          <button
            onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')}
            className="w-full text-center text-xs text-indigo-600 font-medium"
          >
            {authMode === 'login'
              ? 'Нет аккаунта? Регистрация'
              : 'Уже есть аккаунт? Войти'}
          </button>
        </div>
      </div>
    );
  }

  const isAdminOrTL = profile?.role === 'admin' || profile?.role === 'teamlead';
  const mainProducts = catalog.filter((c) => c.is_active && c.category === 'main');
  const availableCross = selectedMain
    ? catalog.filter(
        (c) =>
          c.is_active &&
          c.category === 'cross' &&
          isItemAllowedForMain(c, selectedMain)
      )
    : [];
  const availableServices = selectedMain
    ? catalog.filter(
        (c) =>
          c.is_active &&
          c.category === 'service' &&
          isItemAllowedForMain(c, selectedMain)
      )
    : [];

  const navItems = [
    { id: 'report', label: 'Отчёт', icon: FileText },
    { id: 'info', label: 'Инфо', icon: BarChart2 },
    { id: 'top', label: 'Топ', icon: Trophy },
    { id: 'cross', label: 'Кросс', icon: Users },
    { id: 'profile', label: 'Профиль', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-gray-900 flex flex-col md:flex-row">
      {/* ==================== ДЕСКТОПНЫЙ САЙДБАР ==================== */}
      <aside className="hidden md:flex md:w-64 lg:w-72 md:flex-col md:fixed md:inset-y-0 bg-white border-r border-gray-200/80 z-30">
        <div className="p-5 border-b border-gray-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-[#4F46E5] text-white font-bold text-base flex items-center justify-center shrink-0">
            SL
          </div>
          <div>
            <div className="font-extrabold text-base text-gray-900 leading-tight">
              Трекер продаж
            </div>
            <div className="text-xs text-gray-400">{profile?.lc_name || 'Команда'}</div>
          </div>
        </div>

        <div className="p-4 mx-3 mt-4 rounded-2xl bg-[#F4F5F8] flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-[#4F46E5] text-white font-bold text-sm flex items-center justify-center shrink-0">
            {getInitials(profile?.full_name)}
          </div>
          <div className="min-w-0">
            <div className="font-bold text-sm text-gray-900 truncate">
              {profile?.full_name || 'Сотрудник'}
            </div>
            <div className="text-xs text-gray-500 truncate">
              {profile?.position_title || 'Специалист'}
            </div>
          </div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition ${
                  active
                    ? 'bg-[#4F46E5] text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-100'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-gray-100 space-y-2">
          {isAdminOrTL && (
            <button
              onClick={() => setShowAdmin(true)}
              className="w-full py-2.5 px-4 rounded-2xl bg-indigo-50 hover:bg-indigo-100 text-[#4F46E5] text-xs font-bold flex items-center justify-center gap-2 transition"
            >
              <Shield className="w-4 h-4" /> Панель администратора
            </button>
          )}
          <button
            onClick={handleLogout}
            className="w-full py-2 px-4 rounded-2xl text-xs font-semibold text-gray-500 hover:text-red-600 hover:bg-red-50 flex items-center justify-center gap-2 transition"
          >
            <LogOut className="w-4 h-4" /> Выйти из аккаунта
          </button>
        </div>
      </aside>

      {/* ==================== ОСНОВНАЯ ОБЛАСТЬ КОНТЕНТА ==================== */}
      <div className="flex-1 md:pl-64 lg:pl-72 pb-24 md:pb-8">
        {/* Мобильная шапка */}
        <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur px-4 py-3 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-full bg-[#4F46E5] text-white font-bold text-sm flex items-center justify-center">
              {getInitials(profile?.full_name)}
            </div>
            <div>
              <div className="font-bold text-sm text-gray-900 leading-tight">
                {profile?.full_name || 'Сотрудник'}
              </div>
              <div className="text-xs text-gray-500">
                {profile?.position_title || 'Специалист'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 relative">
            {isAdminOrTL && (
              <button
                onClick={() => setShowAdmin(true)}
                className="px-3 py-1.5 rounded-full bg-indigo-50 text-[#4F46E5] text-xs font-semibold flex items-center gap-1"
              >
                <Shield className="w-3.5 h-3.5" /> Админ
              </button>
            )}
            <button
              onClick={() => { setActiveTab('info'); setShowTeamReport(true); }}
              className="px-3 py-1.5 rounded-full border border-indigo-200 text-[#4F46E5] text-xs font-semibold"
            >
              Команда
            </button>
            <button
              onClick={() => { setActiveTab('info'); setShowTeamReport(true); }}
              className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center relative text-gray-600"
            >
              <Bell className="w-4 h-4" />
              {posts.length > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold px-1 rounded-full">
                  {posts.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setShowHeaderMenu(!showHeaderMenu)}
              className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600"
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            {showHeaderMenu && (
              <div className="absolute right-0 top-10 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-1.5 z-40">
                {isAdminOrTL && (
                  <button
                    onClick={() => {
                      setShowHeaderMenu(false);
                      setShowAdmin(true);
                    }}
                    className="w-full px-4 py-2 text-left text-xs font-semibold text-indigo-600 flex items-center gap-2 hover:bg-gray-50"
                  >
                    <Shield className="w-3.5 h-3.5" /> Панель администратора
                  </button>
                )}
                <button
                  onClick={handleLogout}
                  className="w-full px-4 py-2 text-left text-xs font-semibold text-red-600 flex items-center gap-2 hover:bg-gray-50"
                >
                  <LogOut className="w-3.5 h-3.5" /> Выйти из аккаунта
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Верхняя панель на ПК */}
        <div className="hidden md:flex items-center justify-between bg-white border-b border-gray-100 px-8 py-4 sticky top-0 z-20">
          <div>
            <h1 className="text-xl font-extrabold text-gray-900">
              {navItems.find((n) => n.id === activeTab)?.label}
            </h1>
            <p className="text-xs text-gray-400">
              Рабочая дата: {targetDateStr || 'Сегодня'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => { setActiveTab('info'); setShowTeamReport(true); }}
              className="px-4 py-2 rounded-full border border-indigo-200 text-[#4F46E5] text-xs font-semibold hover:bg-indigo-50 transition"
            >
              Команда ({profiles.length})
            </button>
            {isAdminOrTL && (
              <button
                onClick={() => setShowAdmin(true)}
                className="px-4 py-2 rounded-full bg-[#4F46E5] text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm hover:bg-indigo-700 transition"
              >
                <Shield className="w-3.5 h-3.5" /> Админ-панель
              </button>
            )}
          </div>
        </div>

        <div className="max-w-md md:max-w-6xl mx-auto">
          {/* ==================== 1. ВКЛАДКА «ОТЧЁТ» ==================== */}
          {activeTab === 'report' && (
            <main className="p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* ЛЕВАЯ КОЛОНКА: Конструктор встречи */}
              <div className="lg:col-span-7 space-y-4">
                <div className="flex md:hidden items-end justify-between">
                  <div>
                    <div className="text-xs text-gray-500">Примерный заработок сегодня</div>
                    <div className="text-3xl font-extrabold text-[#15803D] tracking-tight">
                      {todaySum.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <div className="bg-white px-2.5 py-1.5 rounded-2xl text-center shadow-sm min-w-[54px]">
                      <div className="text-[10px] text-gray-400">Встречи</div>
                      <div className="font-bold text-sm">{myTodayMeetings.length}</div>
                    </div>
                    <div className="bg-white px-2.5 py-1.5 rounded-2xl text-center shadow-sm min-w-[54px]">
                      <div className="text-[10px] text-gray-400">Ср. чек</div>
                      <div className="font-bold text-sm">
                        {avgCheck > 0 ? `${avgCheck}₽` : '—'}
                      </div>
                    </div>
                    <div className="bg-white px-2.5 py-1.5 rounded-2xl text-center shadow-sm min-w-[54px]">
                      <div className="text-[10px] text-gray-400">Месяц</div>
                      <div className="font-bold text-sm">
                        {Math.round(monthSum / 1000)}к
                      </div>
                    </div>
                  </div>
                </div>

                {/* График на 7 дней */}
                <div className="bg-white rounded-2xl p-3.5 md:p-4 shadow-sm space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-gray-700">График на 7 дней</span>
                    <button
                      onClick={() => setActiveTab('profile')}
                      className="text-indigo-600 font-semibold hover:underline"
                    >
                      подробнее →
                    </button>
                  </div>
                  <div className="grid grid-cols-7 gap-1.5 md:gap-2">
                    {weekDays.map((d) => {
                      const active = d.offset === selectedDayOffset;
                      return (
                        <button
                          key={d.dateStr}
                          onClick={() => setSelectedDayOffset(d.offset)}
                          className={`py-1.5 md:py-2.5 rounded-xl flex flex-col items-center border transition ${
                            active
                              ? 'border-indigo-500 bg-indigo-50/70'
                              : 'border-gray-100 bg-gray-50 hover:bg-gray-100'
                          }`}
                        >
                          <span className="text-xs font-bold text-gray-800">{d.dayNum}</span>
                          <span className="text-[10px] text-gray-400">{d.dayName}</span>
                          <span className="text-xs text-gray-400 mt-0.5">+</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 6 полосок прогресса */}
                <div className="grid grid-cols-6 gap-1.5">
                  {[
                    Boolean(selectedMain),
                    selectedCross.length > 0,
                    selectedServices.length > 0,
                    mpInstalled !== null,
                    comboApproved !== null,
                    isPensioner !== null,
                  ].map((done, i) => (
                    <div
                      key={i}
                      className={`h-1.5 rounded-full ${
                        done ? 'bg-emerald-500' : i === 0 ? 'bg-indigo-600' : 'bg-gray-200'
                      }`}
                    />
                  ))}
                </div>

                {editingMeetingId && (
                  <div className="bg-indigo-50 border border-indigo-200 rounded-2xl px-4 py-2.5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-indigo-800">
                      Редактирование сохранённой встречи
                    </span>
                    <button
                      onClick={resetConstructor}
                      className="text-indigo-600 font-bold underline"
                    >
                      Отменить
                    </button>
                  </div>
                )}

                {/* Основной продукт */}
                <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm md:text-base text-gray-900 flex items-center gap-2">
                      <span>💳 Основной продукт</span>
                    </div>
                    {selectedMain && (
                      <button
                        onClick={resetConstructor}
                        className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-semibold hover:bg-emerald-100"
                      >
                        <span>
                          {selectedMain.name} · {activeMainObject?.variant}
                        </span>
                        <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      </button>
                    )}
                  </div>

                  {!selectedMain ? (
                    <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                      {mainProducts.map((item) => {
                        const basePrice = item.variants?.[0]?.price ?? 0;
                        const hasMore = (item.variants?.length || 0) > 1;
                        return (
                          <button
                            key={item.id}
                            onClick={() => handleSelectMain(item)}
                            className="p-2.5 rounded-2xl border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50/30 bg-white flex flex-col items-center justify-center text-center min-h-[68px] transition"
                          >
                            <span className="text-[11px] md:text-xs font-bold text-gray-900 leading-tight">
                              {item.name}
                            </span>
                            <span className="text-[10px] md:text-[11px] text-gray-500 mt-1">
                              {basePrice}₽{hasMore ? '+' : ''}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="inline-block bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-lg">
                        {selectedMain.name} · {activeMainObject?.variant} —{' '}
                        {activeMainObject?.price}₽
                      </div>
                      {selectedMain.variants?.length > 1 && (
                        <div className="flex flex-wrap gap-2">
                          {selectedMain.variants.map((v, idx) => (
                            <button
                              key={idx}
                              onClick={() => setSelectedVariantIdx(idx)}
                              className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                                selectedVariantIdx === idx
                                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                                  : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                              }`}
                            >
                              {v.label} {v.price}₽
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Кросс-карты */}
                {selectedMain?.show_cross && (
                  <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm md:text-base text-gray-900">
                        💎 Кросс-карты
                      </span>
                      <span className="text-[11px] text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full font-medium">
                        необязательно
                      </span>
                    </div>

                    {selectedCross.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {selectedCross.map((c) => (
                          <button
                            key={c.id}
                            onClick={() => toggleCrossProduct(c)}
                            className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-800 text-xs font-semibold"
                          >
                            {c.name} · {c.price}₽ ✕
                          </button>
                        ))}
                      </div>
                    )}

                    {!showCrossPicker ? (
                      <button
                        onClick={() => setShowCrossPicker(true)}
                        className="w-full py-2.5 rounded-2xl border border-dashed border-indigo-300 text-indigo-600 text-xs font-bold flex items-center justify-center gap-1 hover:bg-indigo-50/40 transition"
                      >
                        <Plus className="w-4 h-4" /> Добавить продукт
                      </button>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex justify-between text-[11px] text-gray-400">
                          <span>ВЫБЕРИТЕ ПРОДУКТ:</span>
                          <button
                            onClick={() => setShowCrossPicker(false)}
                            className="text-gray-600 font-semibold"
                          >
                            Отмена
                          </button>
                        </div>
                        <div className="grid grid-cols-4 gap-2">
                          {availableCross.map((item) => {
                            const isFocus = isItemFocusForMain(item, selectedMain);
                            const isPicked = selectedCross.some((c) => c.id === item.id);
                            return (
                              <button
                                key={item.id}
                                onClick={() => toggleCrossProduct(item)}
                                className={`p-2 rounded-2xl border text-center min-h-[56px] flex flex-col items-center justify-center ${
                                  isPicked
                                    ? 'border-emerald-500 bg-emerald-50'
                                    : isFocus
                                    ? 'border-amber-400 bg-amber-50/30'
                                    : 'border-gray-200 hover:bg-gray-50'
                                }`}
                              >
                                <span className="text-[11px] font-bold text-gray-900 leading-tight">
                                  {item.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Услуги */}
                {selectedMain?.show_services && (
                  <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm md:text-base text-gray-900">
                        ⚙️ Услуги
                      </span>
                      <span className="text-[11px] text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full font-medium">
                        необязательно
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                      {availableServices.map((srv) => {
                        const isFocus = isItemFocusForMain(srv, selectedMain);
                        const isPicked = selectedServices.some((s) => s.id === srv.id);
                        const price = srv.variants?.[0]?.price ?? 0;
                        return (
                          <button
                            key={srv.id}
                            onClick={() => toggleService(srv)}
                            className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between min-h-[64px] transition ${
                              isPicked
                                ? 'border-emerald-500 bg-emerald-50'
                                : isFocus
                                ? 'border-amber-400 bg-white hover:bg-amber-50/20'
                                : 'border-gray-200 bg-white hover:bg-gray-50'
                            }`}
                          >
                            <span className="text-[11px] font-bold text-gray-900 leading-tight">
                              {srv.name}
                            </span>
                            <span className="text-[10px] text-gray-500 mt-1">
                              {price === 0 ? 'бесплатно' : `${price}₽`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Блок МП + Комбо + Пенсионер (как на скринах 5–7) */}
                {selectedMain && (
                  <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm divide-y divide-gray-100">
                    {/* МП */}
                    {selectedMain.show_mp && (
                      <div className="pb-3.5 space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-sm text-gray-900 flex items-center gap-2">
                            <Smartphone className="w-4 h-4 text-gray-500" /> МП
                          </span>
                          <div className="flex bg-gray-100 rounded-xl p-0.5 text-xs font-semibold w-52">
                            {['Android', 'iOS'].map((os) => (
                              <button
                                key={os}
                                onClick={() => setMpPlatform(os)}
                                className={`flex-1 py-1 rounded-lg transition ${
                                  mpPlatform === os
                                    ? 'bg-white shadow-sm text-gray-900'
                                    : 'text-gray-500'
                                }`}
                              >
                                {os}
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="flex justify-end">
                          <div className="grid grid-cols-2 gap-1.5 w-full sm:w-64">
                            <button
                              onClick={() => setMpInstalled(true)}
                              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                                mpInstalled === true
                                  ? 'bg-emerald-50 border-emerald-600 text-emerald-700'
                                  : 'bg-gray-100 border-transparent text-gray-700'
                              }`}
                            >
                              Установил
                            </button>
                            <button
                              onClick={() => setMpInstalled(false)}
                              className={`py-2 rounded-xl text-xs font-semibold border transition ${
                                mpInstalled === false
                                  ? 'bg-red-50 border-red-500 text-red-700'
                                  : 'bg-gray-100 border-transparent text-gray-700'
                              }`}
                            >
                              Не установил
                            </button>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* + Комбо */}
                    <div className="py-3.5 flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
                        <span className="text-gray-400">+</span> Комбо
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 w-52 sm:w-64">
                        <button
                          onClick={() => setComboApproved(true)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${
                            comboApproved === true
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-700'
                              : 'bg-gray-100 border-transparent text-gray-700'
                          }`}
                        >
                          Одобрили
                        </button>
                        <button
                          onClick={() => setComboApproved(false)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${
                            comboApproved === false
                              ? 'bg-red-50 border-red-500 text-red-700'
                              : 'bg-gray-100 border-transparent text-gray-700'
                          }`}
                        >
                          Не одобрили
                        </button>
                      </div>
                    </div>

                    {/* Пенсионер */}
                    <div className="pt-3.5 flex items-center justify-between gap-2">
                      <span className="font-bold text-sm text-gray-900 flex items-center gap-1.5">
                        <User className="w-4 h-4 text-gray-400" /> Пенсионер
                      </span>
                      <div className="grid grid-cols-2 gap-1.5 w-52 sm:w-64">
                        <button
                          onClick={() => setIsPensioner(true)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${
                            isPensioner === true
                              ? 'bg-emerald-50 border-emerald-600 text-emerald-700'
                              : 'bg-gray-100 border-transparent text-gray-700'
                          }`}
                        >
                          Да
                        </button>
                        <button
                          onClick={() => setIsPensioner(false)}
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${
                            isPensioner === false
                              ? 'bg-red-50 border-red-500 text-red-700'
                              : 'bg-gray-100 border-transparent text-gray-700'
                          }`}
                        >
                          Нет
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Блок УПУЩЕНО */}
                {selectedMain && calcResult.missed.length > 0 && (
                  <div className="bg-amber-50/70 border border-dashed border-amber-300 rounded-2xl p-3.5 space-y-1.5">
                    <div className="text-[11px] font-bold text-amber-700 uppercase">Упущено</div>
                    {calcResult.missed.map((m, idx) => (
                      <div key={idx} className="flex justify-between text-xs text-gray-700">
                        <span>
                          <strong>{m.name}</strong> · не оформили
                        </span>
                        <span className="text-amber-600 font-semibold">+{m.price} ₽</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Сумма и кнопка сохранения */}
                <div className="bg-white md:p-5 md:rounded-3xl md:shadow-sm space-y-2.5 pt-1">
                  <div className="flex items-center justify-between px-1">
                    <span className="text-sm text-gray-500">Сумма:</span>
                    <span className="text-2xl font-extrabold text-[#15803D]">
                      {calcResult.total.toLocaleString('ru-RU')} ₽
                    </span>
                  </div>

                  <button
                    onClick={handleSaveMeeting}
                    disabled={
                      !selectedMain || (selectedMain.show_mp && mpInstalled === null)
                    }
                    className={`w-full py-3.5 rounded-2xl font-bold text-sm transition ${
                      !selectedMain || (selectedMain.show_mp && mpInstalled === null)
                        ? 'bg-gray-200 text-gray-500'
                        : 'bg-[#4F46E5] text-white shadow-md hover:bg-indigo-700'
                    }`}
                  >
                    {!selectedMain
                      ? 'Выберите продукт'
                      : selectedMain.show_mp && mpInstalled === null
                      ? 'Отметьте установку МП'
                      : editingMeetingId
                      ? 'Сохранить изменения'
                      : 'Сохранить встречу'}
                  </button>
                </div>
              </div>

              {/* ПРАВАЯ КОЛОНКА: Сводка заработка и Сегодняшние встречи */}
              <div className="lg:col-span-5 space-y-4">
                <div className="hidden md:block bg-white rounded-3xl p-5 shadow-sm space-y-4">
                  <div>
                    <div className="text-xs text-gray-500">Примерный заработок сегодня</div>
                    <div className="text-4xl font-extrabold text-[#15803D] tracking-tight mt-0.5">
                      {todaySum.toLocaleString('ru-RU')} ₽
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-100">
                    <div className="bg-[#F4F5F8] p-3 rounded-2xl text-center">
                      <div className="text-[11px] text-gray-400">Встречи</div>
                      <div className="font-extrabold text-base mt-0.5">
                        {myTodayMeetings.length}
                      </div>
                    </div>
                    <div className="bg-[#F4F5F8] p-3 rounded-2xl text-center">
                      <div className="text-[11px] text-gray-400">Ср. чек</div>
                      <div className="font-extrabold text-base mt-0.5">
                        {avgCheck > 0 ? `${avgCheck}₽` : '—'}
                      </div>
                    </div>
                    <div className="bg-[#F4F5F8] p-3 rounded-2xl text-center">
                      <div className="text-[11px] text-gray-400">Месяц</div>
                      <div className="font-extrabold text-base mt-0.5">
                        {Math.round(monthSum / 1000)}к
                      </div>
                    </div>
                  </div>
                </div>

                {/* Сегодняшние встречи */}
                <div className="bg-white md:rounded-3xl md:p-5 md:shadow-sm space-y-3">
                  <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                    📋 Сегодняшние встречи
                  </div>

                  {/* Переключатели Встречи / Итоги дня */}
                  <div className="flex gap-2">
                    <button
                      onClick={() => setReportSubTab('meetings')}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${
                        reportSubTab === 'meetings'
                          ? 'border-indigo-500 text-indigo-600 bg-indigo-50/50'
                          : 'border-gray-200 bg-white text-gray-600'
                      }`}
                    >
                      Встречи
                    </button>
                    <button
                      onClick={() => setReportSubTab('summary')}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${
                        reportSubTab === 'summary'
                          ? 'border-indigo-500 text-indigo-600 bg-indigo-50/50'
                          : 'border-gray-200 bg-white text-gray-600'
                      }`}
                    >
                      Итоги дня
                    </button>
                  </div>

                  {/* Фильтры периода (Сегодня / Вчера / Неделя / Месяц / Прошлый мес.) */}
                  <div className="flex gap-1.5 overflow-x-auto pb-1">
                    {[
                      { id: 'today', label: 'Сегодня' },
                      { id: 'yesterday', label: 'Вчера' },
                      { id: 'week', label: 'Неделя' },
                      { id: 'month', label: 'Месяц' },
                      { id: 'prev_month', label: 'Прошлый мес.' },
                    ].map((per) => (
                      <button
                        key={per.id}
                        onClick={() => setHistoryPeriod(per.id)}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
                          historyPeriod === per.id
                            ? 'border-indigo-500 text-indigo-600 bg-indigo-50/40'
                            : 'border-gray-200 bg-white text-gray-600'
                        }`}
                      >
                        {per.label}
                      </button>
                    ))}
                  </div>

                  {reportSubTab === 'summary' ? (
                    <div className="bg-[#F4F5F8] rounded-2xl p-4 space-y-1.5 text-xs">
                      <div className="font-bold text-sm text-gray-900">
                        Итоги за выбранный период
                      </div>
                      <div>Проведено встреч: {filteredHistoryMeetings.length}</div>
                      <div>
                        Заработок:{' '}
                        {filteredHistoryMeetings.reduce(
                          (a, m) => a + Number(m.total_amount || 0),
                          0
                        )}{' '}
                        ₽
                      </div>
                      <div>
                        Потенциал:{' '}
                        {filteredHistoryMeetings.reduce(
                          (a, m) => a + Number(m.potential_amount || 0),
                          0
                        )}{' '}
                        ₽
                      </div>
                    </div>
                  ) : filteredHistoryMeetings.length === 0 ? (
                    <div className="text-center text-gray-400 text-sm py-8">
                      Встреч пока нет
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredHistoryMeetings.map((m, idx) => {
                        const meetingNumber = filteredHistoryMeetings.length - idx;
                        const isExpanded = Boolean(expandedMeetings[m.id]);
                        const missedTotal = (m.missed_items || []).reduce(
                          (acc, x) => acc + Number(x.price || 0),
                          0
                        );
                        const hasVoc = (m.services || []).some((s) =>
                          s.name.includes('VOC')
                        );
                        const dopCount =
                          (m.cross_products?.length || 0) + (m.services?.length || 0);

                        return (
                          <div
                            key={m.id}
                            className="bg-white md:bg-[#F4F5F8]/70 border border-gray-100 rounded-3xl p-4 shadow-sm space-y-3"
                          >
                            {/* Заголовок карточки встречи #1 */}
                            <button
                              onClick={() =>
                                setExpandedMeetings((prev) => ({
                                  ...prev,
                                  [m.id]: !prev[m.id],
                                }))
                              }
                              className="w-full flex items-center justify-between text-left"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 font-bold text-xs flex items-center justify-center">
                                  #{meetingNumber}
                                </span>
                                <div>
                                  <div className="font-extrabold text-sm text-gray-900 flex items-center gap-1.5">
                                    <span>{m.main_product?.name}</span>
                                    <span className="text-[11px] font-semibold bg-gray-100 text-gray-600 px-2 py-0.5 rounded-md">
                                      {m.main_product?.variant}
                                    </span>
                                  </div>
                                  <div className="text-[11px] text-gray-400 mt-0.5">
                                    {m.meeting_time || m.meeting_date} ·{' '}
                                    {dopCount === 0
                                      ? 'без доп. продуктов'
                                      : `${dopCount} доп.`}
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="text-right">
                                  <div className="font-extrabold text-base text-emerald-700">
                                    {m.total_amount} ₽
                                  </div>
                                  {missedTotal > 0 && (
                                    <div className="text-[11px] text-amber-500 font-semibold">
                                      упущено +{missedTotal} ₽
                                    </div>
                                  )}
                                </div>
                                {isExpanded ? (
                                  <ChevronUp className="w-4 h-4 text-gray-400" />
                                ) : (
                                  <ChevronDown className="w-4 h-4 text-gray-400" />
                                )}
                              </div>
                            </button>

                            {/* Раскрывающаяся детальная часть (скриншоты 8–9) */}
                            {isExpanded && (
                              <div className="space-y-3 pt-2 border-t border-gray-100">
                                {/* ОФОРМЛЕНО */}
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                                    Оформлено
                                  </div>
                                  <div className="bg-gray-50 rounded-2xl p-3 space-y-2 text-xs">
                                    <div className="flex justify-between items-center">
                                      <span>
                                        <span className="text-emerald-600 font-bold mr-1">
                                          ✓
                                        </span>
                                        <strong>{m.main_product?.name}</strong>{' '}
                                        <span className="bg-gray-200 px-1.5 py-0.5 rounded text-[10px]">
                                          {m.main_product?.variant}
                                        </span>{' '}
                                        <span className="text-gray-400">Основной</span>
                                      </span>
                                      <span className="font-bold">
                                        {m.main_product?.price} ₽
                                      </span>
                                    </div>

                                    {(m.cross_products || []).map((c, cIdx) => (
                                      <div
                                        key={cIdx}
                                        className="flex justify-between items-center"
                                      >
                                        <span>
                                          <span className="text-emerald-600 font-bold mr-1">
                                            ✓
                                          </span>
                                          {c.name}
                                        </span>
                                        <span className="font-bold">{c.price} ₽</span>
                                      </div>
                                    ))}

                                    {(m.services || []).map((s, sIdx) => (
                                      <div
                                        key={sIdx}
                                        className="flex justify-between items-center"
                                      >
                                        <span>
                                          <span className="text-emerald-600 font-bold mr-1">
                                            ✓
                                          </span>
                                          {s.name}
                                        </span>
                                        <span className="font-bold">{s.price} ₽</span>
                                      </div>
                                    ))}

                                    <div className="flex justify-between items-center pt-2 border-t border-gray-200 font-bold">
                                      <span>Итого за встречу</span>
                                      <span className="text-emerald-700 text-sm">
                                        {m.total_amount} ₽
                                      </span>
                                    </div>
                                  </div>
                                </div>

                                {/* ОТМЕТКИ (4 плитки) */}
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                                    Отметки
                                  </div>
                                  <div className="grid grid-cols-2 gap-2 text-xs">
                                    <div
                                      className={`p-2.5 rounded-2xl ${
                                        hasVoc ? 'bg-emerald-50' : 'bg-gray-50'
                                      }`}
                                    >
                                      <div className="text-[10px] text-gray-400">VOC</div>
                                      <div className="font-bold">
                                        {hasVoc ? 'Проговорил' : 'Нет'}
                                      </div>
                                    </div>

                                    <div
                                      className={`p-2.5 rounded-2xl ${
                                        m.mp_installed ? 'bg-emerald-50' : 'bg-gray-50'
                                      }`}
                                    >
                                      <div className="text-[10px] text-gray-400">
                                        МП {m.mp_platform || 'Android'}
                                      </div>
                                      <div
                                        className={`font-bold ${
                                          m.mp_installed ? 'text-emerald-700' : ''
                                        }`}
                                      >
                                        {m.mp_installed ? 'Установил' : 'Не установил'}
                                      </div>
                                    </div>

                                    <div
                                      className={`p-2.5 rounded-2xl ${
                                        m.combo_approved ? 'bg-emerald-50' : 'bg-gray-50'
                                      }`}
                                    >
                                      <div className="text-[10px] text-gray-400">Комбо</div>
                                      <div
                                        className={`font-bold ${
                                          m.combo_approved ? 'text-emerald-700' : ''
                                        }`}
                                      >
                                        {m.combo_approved ? 'Одобрили' : 'Не одобрили'}
                                      </div>
                                    </div>

                                    <div
                                      className={`p-2.5 rounded-2xl ${
                                        m.is_pensioner ? 'bg-emerald-50' : 'bg-gray-50'
                                      }`}
                                    >
                                      <div className="text-[10px] text-gray-400">
                                        Пенсионер
                                      </div>
                                      <div className="font-bold">
                                        {m.is_pensioner ? 'Да' : 'Нет'}
                                      </div>
                                    </div>
                                  </div>
                                </div>

                                {/* МОЖНО БЫЛО ОФОРМИТЬ */}
                                {m.missed_items?.length > 0 && (
                                  <div className="space-y-1.5">
                                    <div className="flex justify-between text-[10px] font-bold text-amber-600 uppercase">
                                      <span>Можно было оформить</span>
                                      <span>+{missedTotal} ₽</span>
                                    </div>
                                    <div className="bg-amber-50/70 border border-dashed border-amber-300 rounded-2xl p-3 space-y-1.5 text-xs">
                                      {m.missed_items.map((miss, mIdx) => (
                                        <div
                                          key={mIdx}
                                          className="flex justify-between text-gray-700"
                                        >
                                          <span>
                                            <span className="text-amber-500 mr-1.5">✕</span>
                                            {miss.name}
                                          </span>
                                          {miss.price > 0 && (
                                            <span className="text-amber-600 font-bold">
                                              +{miss.price} ₽
                                            </span>
                                          )}
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* КОММЕНТАРИИ */}
                                <div className="space-y-1.5">
                                  <div className="text-[10px] font-bold text-gray-400 uppercase">
                                    Комментарии
                                  </div>
                                  {m.comments?.length > 0 && (
                                    <div className="space-y-1 bg-gray-50 rounded-xl p-2 text-xs">
                                      {m.comments.map((cm, cmIdx) => (
                                        <div key={cmIdx}>
                                          <strong>{cm.author}:</strong> {cm.text}
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                  <div className="flex gap-1.5">
                                    <input
                                      type="text"
                                      placeholder="Написать комментарий..."
                                      value={reportCommentDrafts[m.id] || ''}
                                      onChange={(e) =>
                                        setReportCommentDrafts((prev) => ({
                                          ...prev,
                                          [m.id]: e.target.value,
                                        }))
                                      }
                                      className="flex-1 bg-gray-100 rounded-full px-3.5 py-2 text-xs"
                                    />
                                    <button
                                      onClick={() =>
                                        handleAddComment(
                                          m,
                                          reportCommentDrafts,
                                          setReportCommentDrafts
                                        )
                                      }
                                      className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-indigo-600"
                                    >
                                      <Send className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </div>

                                {/* Кнопки: Редактировать / Копировать / Удалить */}
                                <div className="flex items-center gap-2 pt-1">
                                  <button
                                    onClick={() => handleEditMeeting(m)}
                                    className="flex-1 py-2.5 rounded-2xl border border-indigo-200 text-indigo-600 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-indigo-50"
                                  >
                                    <Pencil className="w-3.5 h-3.5" /> Редактировать
                                  </button>
                                  <button
                                    onClick={() => handleCopyMeeting(m)}
                                    className="flex-1 py-2.5 rounded-2xl bg-[#4F46E5] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-indigo-700"
                                  >
                                    <Copy className="w-3.5 h-3.5" /> Копировать
                                  </button>
                                  <button
                                    onClick={() => handleDeleteOwnMeeting(m.id)}
                                    className="w-10 h-10 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center hover:bg-red-100"
                                    title="Удалить встречу"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </main>
          )}

          {/* ==================== 2. ВКЛАДКА «ИНФО» ==================== */}
          {activeTab === 'info' && showTeamReport && (
            <main className="p-4 md:p-8">
              <TeamReportView profiles={profiles} meetings={meetings} catalog={catalog} onBack={() => setShowTeamReport(false)} />
            </main>
          )}
          {activeTab === 'info' && !showTeamReport && (
            <main className="p-4 md:p-8 space-y-5">
              <div className="flex items-center justify-between">
                <h1 className="text-xl font-bold md:hidden">Чаты</h1>
                {isAdminOrTL && (
                  <button
                    onClick={() => setShowAdmin(true)}
                    className="px-4 py-2 rounded-full bg-indigo-50 text-indigo-600 text-xs font-semibold hover:bg-indigo-100"
                  >
                    + Опубликовать пост
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-amber-100 text-amber-600 flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm">Канал команды</div>
                    <div className="text-xs text-gray-500">
                      Посты и итоги от руководителя
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-2xl p-4 shadow-sm flex items-center gap-3">
                  <div className="w-11 h-11 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-bold text-sm">
                      Команда {profile?.full_name || 'ЛЦ'}
                    </div>
                    <div className="text-xs text-gray-500">
                      Участников: {profiles.length}
                    </div>
                  </div>
                </div>
              </div>

              <div className="space-y-3 pt-2">
                <div className="text-xs font-bold text-gray-400 uppercase">
                  Последние публикации
                </div>
                {posts.length === 0 ? (
                  <div className="bg-white rounded-2xl p-8 text-center text-xs text-gray-400">
                    Сообщений пока нет
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {posts.map((p) => (
                      <div key={p.id} className="bg-white rounded-2xl p-5 shadow-sm space-y-1.5">
                        <div className="text-[11px] text-indigo-600 font-semibold">
                          {p.channel}
                        </div>
                        <div className="font-bold text-base text-gray-900">{p.title}</div>
                        <p className="text-xs text-gray-600 whitespace-pre-line leading-relaxed">
                          {p.body}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </main>
          )}

          {/* ==================== 3. ВКЛАДКА «ТОП» ==================== */}
          {activeTab === 'top' && (
            <main className="p-4 md:p-8 space-y-5">
              <div className="bg-white p-1.5 rounded-2xl grid grid-cols-2 max-w-md shadow-sm">
                <button
                  onClick={() => setTopSubTab('plans')}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    topSubTab === 'plans' ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500'
                  }`}
                >
                  Планы
                </button>
                <button
                  onClick={() => setTopSubTab('nominations')}
                  className={`py-2 rounded-xl text-xs font-bold ${
                    topSubTab === 'nominations'
                      ? 'bg-indigo-50 text-indigo-600'
                      : 'text-gray-500'
                  }`}
                >
                  Номинации
                </button>
              </div>

              {topSubTab === 'plans' ? (
                <div className="space-y-4">
                  <div>
                    <h2 className="text-lg font-bold">Рейтинг по планам</h2>
                    <p className="text-xs text-gray-500">
                      Максимум 27 · минимум -27 баллов
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {profiles.map((emp, idx) => {
                      const empMeetings = meetings.filter((m) => m.user_id === emp.id);
                      const empSum = empMeetings.reduce(
                        (a, m) => a + Number(m.total_amount || 0),
                        0
                      );
                      const empPoints = shifts
                        .filter((s) => s.user_id === emp.id)
                        .reduce((a, s) => a + Number(s.plan_points || 0), 0);
                      const canSeeSum =
                        !emp.hide_earnings || isAdminOrTL || emp.id === profile?.id;

                      return (
                        <div
                          key={emp.id}
                          className="bg-white rounded-2xl p-4 shadow-sm flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 font-bold text-xs flex items-center justify-center">
                              {idx + 1}
                            </div>
                            <div className="w-10 h-10 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                              {getInitials(emp.full_name)}
                            </div>
                            <div>
                              <div className="font-bold text-sm text-gray-900">
                                {emp.full_name}
                              </div>
                              <div className="text-xs text-gray-500 mt-0.5">
                                {empMeetings.length} встр. ·{' '}
                                {canSeeSum ? `${empSum.toLocaleString('ru-RU')} ₽` : 'скрыто'}
                              </div>
                            </div>
                          </div>
                          <div className="text-right">
                            <div
                              className={`font-extrabold text-lg ${
                                empPoints >= 0 ? 'text-emerald-600' : 'text-red-500'
                              }`}
                            >
                              {empPoints}
                            </div>
                            <div className="text-[10px] text-gray-400">из 27</div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex gap-2 overflow-x-auto pb-1">
                    {['Все ЛЦ', ...new Set(profiles.map((p) => p.lc_name).filter(Boolean))].map(
                      (lc) => (
                        <button
                          key={lc}
                          onClick={() => setSelectedLC(lc)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap ${
                            selectedLC === lc
                              ? 'bg-indigo-600 text-white'
                              : 'bg-white text-gray-600'
                          }`}
                        >
                          {lc}
                        </button>
                      )
                    )}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {[
                      {
                        title: 'Золотая смена',
                        desc: 'Максимальный заработок',
                        color: 'bg-amber-50/80',
                        badge: 'bg-amber-100 text-amber-800',
                        metric: (u) =>
                          meetings
                            .filter((m) => m.user_id === u.id)
                            .reduce((a, m) => a + Number(m.total_amount || 0), 0),
                        suffix: ' ₽',
                      },
                      {
                        title: 'Спидстер',
                        desc: 'Больше всего встреч',
                        color: 'bg-sky-50/80',
                        badge: 'bg-sky-100 text-sky-800',
                        metric: (u) => meetings.filter((m) => m.user_id === u.id).length,
                        suffix: ' встр.',
                      },
                      {
                        title: 'Лимит-мастер',
                        desc: 'Кредитные лимиты',
                        color: 'bg-purple-50/80',
                        badge: 'bg-purple-100 text-purple-800',
                        metric: (u) =>
                          meetings
                            .filter((m) => m.user_id === u.id)
                            .filter((m) =>
                              m.cross_products?.some((c) => c.name === 'Кредитный лимит')
                            ).length,
                        suffix: ' шт.',
                      },
                      {
                        title: 'Машина продаж',
                        desc: 'Лучшая одиночная встреча',
                        color: 'bg-rose-50/80',
                        badge: 'bg-rose-100 text-rose-800',
                        metric: (u) =>
                          Math.max(
                            0,
                            ...meetings
                              .filter((m) => m.user_id === u.id)
                              .map((m) => Number(m.total_amount || 0))
                          ),
                        suffix: ' ₽',
                      },
                    ].map((nom, idx) => {
                      const ranked = profiles
                        .filter((p) => selectedLC === 'Все ЛЦ' || p.lc_name === selectedLC)
                        .map((u) => ({ user: u, val: nom.metric(u) }))
                        .sort((a, b) => b.val - a.val);
                      const leader = ranked[0];

                      return (
                        <div
                          key={idx}
                          className={`${nom.color} rounded-2xl p-4 border border-white shadow-sm space-y-2`}
                        >
                          <div>
                            <div className="text-[11px] text-gray-500">{nom.title}</div>
                            <div className="font-bold text-base text-gray-900 truncate">
                              {leader?.user?.full_name || '—'}
                            </div>
                            <div className="text-[11px] text-gray-400">{nom.desc}</div>
                          </div>
                          <span
                            className={`inline-block px-2.5 py-1 rounded-lg text-xs font-extrabold ${nom.badge}`}
                          >
                            {(leader?.val || 0).toLocaleString('ru-RU')}
                            {nom.suffix}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </main>
          )}

          {/* ==================== 4. ВКЛАДКА «КРОСС» ==================== */}
          {activeTab === 'cross' && (
            <main className="p-4 md:p-8 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-gray-600 uppercase">
                  📋 Кросс-продажи
                </h2>
                <select
                  value={crossEmployeeFilter}
                  onChange={(e) => setCrossEmployeeFilter(e.target.value)}
                  className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold"
                >
                  <option value="ALL">Все сотрудники</option>
                  {profiles.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {meetings
                  .filter(
                    (m) =>
                      crossEmployeeFilter === 'ALL' || m.user_id === crossEmployeeFilter
                  )
                  .map((m) => {
                    const author = profiles.find((p) => p.id === m.user_id);
                    return (
                      <div
                        key={m.id}
                        className="bg-white rounded-3xl p-4 shadow-sm space-y-3 flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-emerald-600 text-white text-xs font-bold flex items-center justify-center">
                                {getInitials(author?.full_name)}
                              </div>
                              <div>
                                <div className="font-bold text-sm text-emerald-700">
                                  {author?.full_name || 'Сотрудник'}
                                </div>
                                <div className="text-[10px] text-gray-400">
                                  {m.meeting_date}
                                </div>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-md bg-gray-800 text-white text-[10px] font-bold">
                              BASE
                            </span>
                          </div>

                          <div className="space-y-1 text-sm">
                            <div className="font-bold text-gray-900">
                              {m.main_product?.name} {m.main_product?.variant}
                            </div>
                            {m.cross_products?.map((c, idx) => (
                              <div key={idx} className="text-xs text-gray-700">
                                <span className="text-gray-400 mr-1.5">0{idx + 1}</span>
                                {c.name}
                              </div>
                            ))}
                            {m.services?.map((s, idx) => (
                              <div key={idx} className="text-xs text-gray-700">
                                <span className="text-gray-400 mr-1.5">•</span>
                                {s.name}
                              </div>
                            ))}
                          </div>

                          {m.missed_items?.length > 0 && (
                            <div className="bg-amber-50/70 border border-dashed border-amber-300 rounded-2xl p-3 space-y-1">
                              <div className="text-[10px] font-bold text-amber-600 uppercase">
                                Упущено
                              </div>
                              {m.missed_items.map((miss, idx) => (
                                <div
                                  key={idx}
                                  className="flex justify-between text-xs text-gray-700"
                                >
                                  <span>{miss.name}</span>
                                  <span className="text-amber-600 font-bold">
                                    +{miss.price} ₽
                                  </span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="space-y-2.5 pt-2">
                          <div className="flex items-center justify-end gap-3 pt-1 border-t border-gray-50">
                            <span className="text-xs text-gray-400">
                              ПОТЕНЦИАЛ{' '}
                              <strong className="text-amber-500">
                                ~{m.potential_amount} ₽
                              </strong>
                            </span>
                            <span className="text-xl font-extrabold text-emerald-700">
                              {m.total_amount} ₽
                            </span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            {REACTION_EMOJIS.map((emoji) => (
                              <button
                                key={emoji}
                                onClick={() => handleAddReaction(m, emoji)}
                                className="px-2.5 py-1 rounded-full bg-gray-50 border border-gray-200 text-xs hover:bg-gray-100"
                              >
                                {emoji} {m.reactions?.[emoji] || ''}
                              </button>
                            ))}
                          </div>

                          {m.comments?.length > 0 && (
                            <div className="space-y-1 bg-gray-50 rounded-xl p-2.5">
                              {m.comments.map((cm, idx) => (
                                <div key={idx} className="text-xs">
                                  <strong className="text-gray-800">{cm.author}:</strong>{' '}
                                  <span className="text-gray-600">{cm.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <div className="flex gap-1.5">
                            <input
                              type="text"
                              placeholder="Сообщение..."
                              value={commentDrafts[m.id] || ''}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [m.id]: e.target.value,
                                }))
                              }
                              className="flex-1 bg-gray-100 rounded-full px-3.5 py-1.5 text-xs"
                            />
                            <button
                              onClick={() =>
                                handleAddComment(m, commentDrafts, setCommentDrafts)
                              }
                              className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-indigo-600 hover:bg-indigo-50"
                            >
                              <Send className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            </main>
          )}

          {/* ==================== 5. ВКЛАДКА «ПРОФИЛЬ» ==================== */}
          {activeTab === 'profile' && (
            <main className="p-4 md:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5 space-y-4">
                <div className="bg-white rounded-3xl p-6 shadow-sm space-y-3">
                  <div className="w-16 h-16 rounded-full bg-indigo-600 text-white font-bold text-xl flex items-center justify-center">
                    {getInitials(profile?.full_name)}
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-gray-900">{profile?.full_name}</h2>
                    <p className="text-xs text-gray-500">
                      {profile?.position_title} · {profile?.lc_name}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-gray-100 text-center">
                    <div>
                      <div className="text-xs text-gray-400">Заработок</div>
                      <div className="font-extrabold text-lg text-gray-900">
                        {monthSum.toLocaleString('ru-RU')} ₽
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-gray-400">Встречи</div>
                      <div className="font-extrabold text-lg text-gray-900">
                        {myMeetings.length}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="font-bold text-sm">⚙️ Настройки профиля</div>

                  <div className="flex items-center justify-between py-1">
                    <div className="flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-gray-400" />
                      <div>
                        <div className="text-xs font-bold">Ближайшее метро</div>
                        <div className="text-[11px] text-gray-400">
                          {profile?.metro || 'Не указано'}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={async () => {
                        const m = prompt('Укажите станцию метро:', profile?.metro || '');
                        if (m !== null) {
                          await supabase
                            .from('profiles')
                            .update({ metro: m })
                            .eq('id', session.user.id);
                          await loadAllData(session.user.id);
                        }
                      }}
                      className="text-xs text-indigo-600 font-semibold"
                    >
                      Изменить
                    </button>
                  </div>

                  <div className="flex items-center justify-between py-1 border-t border-gray-100">
                    <div className="flex items-center gap-2.5">
                      <EyeOff className="w-4 h-4 text-gray-400" />
                      <div>
                        <div className="text-xs font-bold">Скрыть заработок</div>
                        <div className="text-[10px] text-gray-400">
                          Руководители и админы видят всегда
                        </div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(profile?.hide_earnings)}
                      onChange={async (e) => {
                        await supabase
                          .from('profiles')
                          .update({ hide_earnings: e.target.checked })
                          .eq('id', session.user.id);
                        await loadAllData(session.user.id);
                      }}
                      className="w-4 h-4 accent-indigo-600"
                    />
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="bg-white rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-sm flex items-center gap-1.5">
                      <Calendar className="w-4 h-4 text-indigo-600" /> Моя неделя
                    </div>
                    <span className="text-[11px] text-amber-600 font-semibold">
                      нажмите на день
                    </span>
                  </div>

                  <div className="grid grid-cols-7 gap-2">
                    {weekDays.map((d) => {
                      const sh = shifts.find(
                        (s) => s.user_id === session.user.id && s.shift_date === d.dateStr
                      );
                      const st = sh?.status || 'empty';
                      return (
                        <button
                          key={d.dateStr}
                          onClick={() => handleToggleShift(d.dateStr)}
                          className={`py-2.5 rounded-xl border flex flex-col items-center ${
                            st === 'worked'
                              ? 'border-emerald-500 bg-emerald-50'
                              : st === 'scheduled'
                              ? 'border-indigo-500 bg-indigo-50'
                              : 'border-dashed border-amber-300 bg-amber-50/40'
                          }`}
                        >
                          <span className="text-[10px] text-gray-400">{d.dayName}</span>
                          <span className="text-xs font-bold">{d.dayNum}</span>
                          <span
                            className={`w-1.5 h-1.5 rounded-full mt-1 ${
                              st === 'worked'
                                ? 'bg-emerald-500'
                                : st === 'scheduled'
                                ? 'bg-indigo-500'
                                : 'bg-amber-400'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex justify-center gap-4 text-[11px] text-gray-500">
                    <span>🟢 отработано</span>
                    <span>🟣 смена</span>
                    <span>🟠 не заполнено</span>
                  </div>
                </div>

                <div className="bg-white rounded-3xl p-5 shadow-sm space-y-3">
                  <div className="font-bold text-sm flex items-center gap-1.5">
                    <Award className="w-4 h-4 text-indigo-600" /> Достижения
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      {
                        name: 'Брокер',
                        desc: 'Брокерские счета',
                        cur: myMeetings.filter((m) =>
                          m.services?.some((s) => s.name.includes('БС'))
                        ).length,
                        goal: 10,
                      },
                      {
                        name: 'Лимит',
                        desc: 'Кредитные лимиты',
                        cur: myMeetings.filter((m) =>
                          m.cross_products?.some((c) => c.name === 'Кредитный лимит')
                        ).length,
                        goal: 10,
                      },
                      {
                        name: 'Розыскник',
                        desc: 'Розыск авто',
                        cur: myMeetings.filter((m) => m.main_product?.name === 'Розыск Авто')
                          .length,
                        goal: 1,
                      },
                      {
                        name: 'Нянька',
                        desc: 'Кросс детских',
                        cur: myMeetings.filter((m) =>
                          m.cross_products?.some((c) => c.name.includes('детская'))
                        ).length,
                        goal: 5,
                      },
                    ].map((ach, idx) => (
                      <div key={idx} className="bg-[#F4F5F8] rounded-2xl p-3.5 space-y-1.5">
                        <div className="text-[11px] text-gray-400">{ach.desc}</div>
                        <div className="font-bold text-sm">{ach.name}</div>
                        <div className="text-xs text-gray-600">
                          <strong>{ach.cur}</strong> из {ach.goal} до бронзы
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </main>
          )}
        </div>

        {/* Мобильная нижняя навигация */}
        <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-30">
          <div className="max-w-md mx-auto grid grid-cols-5 py-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center gap-0.5 ${
                    active ? 'text-[#4F46E5]' : 'text-gray-400'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-semibold">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {/* Модальное окно Администратора */}
        {showAdmin && (
          <AdminModal
            onClose={() => setShowAdmin(false)}
            catalog={catalog}
            profiles={profiles}
            meetings={meetings}
            onRefreshAll={() => loadAllData(session.user.id)}
          />
        )}
      </div>
    </div>
  );
}



