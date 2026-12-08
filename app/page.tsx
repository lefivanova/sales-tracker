'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  FileText, BarChart2, Trophy, Users, User, Bell, MoreVertical, Check, Plus,
  Shield, LogOut, Smartphone, Camera, Lock, Target, X, Trash2, Activity
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  isItemAllowedForMain, isItemFocusForMain, calculateMissedAndPotential,
  getInitials, REACTION_EMOJIS, DEFAULT_GLOBAL_PLANS, normalizeRole, formatMeetingReportText,
  isComboTriggerCrossProduct
} from '@/lib/trackerConfig';
import AdminModal from '@/components/AdminModal';
import TeamReportView from '@/components/TeamReportView';
import { EmployeeScheduleTab } from '@/components/EmployeeScheduleTab';
import { TopSectionTab } from '@/components/TopSectionTab';
import { ProfileAndEarningsTab } from '@/components/ProfileAndEarningsTab';
import { ManagementAdminPanel } from '@/components/ManagementAdminPanel';

export default function SalesTrackerApp() {
  const [darkTheme, setDarkTheme] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const stored =
          localStorage.getItem('tracker_theme') ||
          localStorage.getItem('st_theme') ||
          document.documentElement.dataset.theme;
        return stored === 'dark' || document.documentElement.classList.contains('dark');
      } catch {
        return false;
      }
    }
    return false;
  });

  const applyThemeToDom = (isDark: boolean) => {
    try {
      const mode = isDark ? 'dark' : 'light';
      document.documentElement.dataset.theme = mode;
      document.documentElement.classList.toggle('dark', isDark);
      document.documentElement.style.colorScheme = mode;
      localStorage.setItem('tracker_theme', mode);
      localStorage.setItem('st_theme', mode);
    } catch {}
  };

  const toggleTheme = () => {
    setDarkTheme((prev) => {
      const next = !prev;
      applyThemeToDom(next);
      return next;
    });
  };

  useEffect(() => {
    const syncFromStorage = () => {
      try {
        const stored =
          localStorage.getItem('tracker_theme') ||
          localStorage.getItem('st_theme') ||
          document.documentElement.dataset.theme;
        const isDark = stored === 'dark' || document.documentElement.classList.contains('dark');
        applyThemeToDom(isDark);
        setDarkTheme(isDark);
      } catch {}
    };
    const timer = window.setTimeout(syncFromStorage, 0);
    window.addEventListener('storage', syncFromStorage);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('storage', syncFromStorage);
    };
  }, []);

  const [session, setSession] = useState<any>(null);
  const [authMode, setAuthMode] = useState('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullNameInput, setFullNameInput] = useState('');
  const [pdConsentAccepted, setPdConsentAccepted] = useState(false);
  const [showPdConsentModal, setShowPdConsentModal] = useState(false);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('report');
  const [showTeamReport, setShowTeamReport] = useState(false);
  const [profile, setProfile] = useState<any>(null);
  const [profiles, setProfiles] = useState<any[]>([]);
  const [catalog, setCatalog] = useState<any[]>([]);
  const [meetings, setMeetings] = useState<any[]>([]);
  const [shifts, setShifts] = useState<any[]>([]);
  const [posts, setPosts] = useState<any[]>([]);
  const [photoReports, setPhotoReports] = useState<any[]>([]);
  const [schedules, setSchedules] = useState<any[]>([]);
  const [globalPlans, setGlobalPlans] = useState<any[]>([]);

  const [showAdmin, setShowAdmin] = useState(false);
  const [showManagementPanel, setShowManagementPanel] = useState(false);
  const [showHeaderMenu, setShowHeaderMenu] = useState(false);
  const [showDailyPlanModal, setShowDailyPlanModal] = useState(false);
  const [selectedDayOffset, setSelectedDayOffset] = useState(0);
  const [baseTimestamp, setBaseTimestamp] = useState(0);

  const [editingMeetingId, setEditingMeetingId] = useState<any>(null);
  const [selectedMain, setSelectedMain] = useState<any>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [showCrossPicker, setShowCrossPicker] = useState(false);
  const [selectedCross, setSelectedCross] = useState<any[]>([]);
  const [selectedServices, setSelectedServices] = useState<any[]>([]);
  const [mpPlatform, setMpPlatform] = useState('Android');
  const [mpInstalled, setMpInstalled] = useState<any>(null);
  const [comboApproved, setComboApproved] = useState<any>(null);
  const [isPensioner, setIsPensioner] = useState<any>(null);

  const [reportSubTab, setReportSubTab] = useState('meetings');
  const [historyPeriod, setHistoryPeriod] = useState('today');
  const [expandedMeetings, setExpandedMeetings] = useState<Record<string, boolean>>({});
  const [crossEmployeeFilter, setCrossEmployeeFilter] = useState('ALL');
  const [copyToastMessage, setCopyToastMessage] = useState('');
  const [deleteConfirmMeetingId, setDeleteConfirmMeetingId] = useState<any>(null);

  const loadAllData = async (uid: string, silent = false) => {
    if (!silent) setLoading(true);
    const [pRes, allPRes, catRes, mRes, sRes, postRes, photoRes, schedRes, plansRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).single(),
      supabase.from('profiles').select('*').order('full_name'),
      supabase.from('catalog_items').select('*').order('sort_order'),
      supabase.from('meetings').select('*').order('created_at', { ascending: false }),
      supabase.from('shifts').select('*'),
      supabase.from('posts').select('*').order('created_at', { ascending: false }),
      supabase.from('photo_reports').select('*'),
      supabase.from('schedules').select('*').eq('user_id', uid),
      supabase.from('global_plans').select('*'),
    ]);
    let overrides: Record<string, any> = {};
    try {
      const raw = localStorage.getItem('st_profile_overrides');
      if (raw) overrides = JSON.parse(raw);
    } catch {}
    const applyOverride = (p: any) => {
      if (!p) return p;
      const ov = overrides[p.id];
      const merged = ov ? { ...p, ...ov } : { ...p };
      if (typeof merged.is_verified !== 'boolean') {
        merged.is_verified = merged.disabled === true ? false : true;
      }
      return merged;
    };
    if (pRes.data) setProfile(applyOverride(pRes.data));
    if (allPRes.data) setProfiles(allPRes.data.map(applyOverride));
    if (catRes.data) setCatalog(catRes.data);
    if (mRes.data) setMeetings(mRes.data);
    if (sRes.data) setShifts(sRes.data);
    if (postRes.data) setPosts(postRes.data);
    if (photoRes.data) setPhotoReports(photoRes.data || []);
    if (schedRes.data) setSchedules(schedRes.data || []);
    if (plansRes.data && plansRes.data.length > 0) {
      setGlobalPlans(plansRes.data);
    } else {
      try {
        const cached = localStorage.getItem('st_custom_global_plans');
        if (cached) setGlobalPlans(JSON.parse(cached));
      } catch {}
    }
    if (!silent) setLoading(false);
  };

  const handleSaveGlobalPlans = async (nextPlans: any[]) => {
    setGlobalPlans(nextPlans);
    try {
      localStorage.setItem('st_custom_global_plans', JSON.stringify(nextPlans));
    } catch {}
    try {
      await supabase.from('global_plans').upsert(
        nextPlans.map((p) => ({
          id: p.id,
          title: p.title || p.target_product,
          target_product: p.target_product,
          target_variant: p.target_variant || '',
          type: p.type || 'percent',
          target_value: Number(p.target_value || 0),
          weight: Number(p.weight || 1),
          base_products: Array.isArray(p.base_products) ? p.base_products : [],
        }))
      );
    } catch {}
  };

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session: s } }) => {
      setBaseTimestamp(Date.now());
      setSession(s);
      if (s) loadAllData(s.user.id);
      else setLoading(false);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (s) loadAllData(s.user.id);
      else setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const handleAuth = async (e) => {
    e.preventDefault();
    if (!pdConsentAccepted) {
      alert('Для входа или регистрации необходимо подтвердить согласие на обработку персональных данных.');
      return;
    }
    if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) alert(error.message);
    } else {
      const { error } = await supabase.auth.signUp({
        email, password,
        options: { data: { full_name: fullNameInput || email.split('@')[0], pd_consent_at: new Date().toISOString() } },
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

  const hasPhotoReportToday = useMemo(() => {
    if (!session || !targetDateStr) return false;
    return photoReports.some((pr) => pr.user_id === session.user.id && pr.report_date === targetDateStr);
  }, [photoReports, session, targetDateStr]);

  const handleConfirmPhotoReport = async () => {
    if (!session || !targetDateStr) return;
    setPhotoReports((prev) => [
      ...prev,
      { id: Date.now(), user_id: session.user.id, report_date: targetDateStr, status: 'approved' }
    ]);
    await supabase.from('photo_reports').upsert(
      { user_id: session.user.id, report_date: targetDateStr, status: 'approved' },
      { onConflict: 'user_id,report_date' }
    );
  };

  const activeMainObject = useMemo(() => {
    if (!selectedMain) return null;
    const variant = selectedMain.variants?.[selectedVariantIdx] || { label: 'Стандарт', price: 0 };
    return {
      id: selectedMain.id, external_id: selectedMain.external_id, name: selectedMain.name,
      variant: variant.label, price: Number(variant.price || 0),
      show_cross: selectedMain.show_cross, show_services: selectedMain.show_services,
      show_mp: selectedMain.show_mp, allowed_ids: selectedMain.allowed_ids,
      potential_ids: selectedMain.potential_ids, is_combo: selectedMain.is_combo,
      is_pension: selectedMain.is_pension,
    };
  }, [selectedMain, selectedVariantIdx]);

  const calcResult = useMemo(() => {
    return calculateMissedAndPotential({
      mainProduct: activeMainObject, selectedCross, selectedServices, catalog, comboApproved, isPensioner
    });
  }, [activeMainObject, selectedCross, selectedServices, catalog, comboApproved, isPensioner]);

  const resetConstructor = () => {
    setEditingMeetingId(null); setSelectedMain(null); setSelectedVariantIdx(0);
    setSelectedCross([]); setSelectedServices([]); setShowCrossPicker(false);
    setMpInstalled(null); setComboApproved(null); setIsPensioner(null);
  };

  const handleSelectMain = (item) => {
    if (!hasPhotoReportToday) return;
    setSelectedMain(item); setSelectedVariantIdx(0); setSelectedCross([]);
    setSelectedServices([]); setShowCrossPicker(false); setMpInstalled(null);
    setComboApproved(null); setIsPensioner(null);
  };

  const toggleCrossProduct = (item) => {
    const exists = selectedCross.find((c) => c.id === item.id);
    if (exists) {
      setSelectedCross((prev) => prev.filter((c) => c.id !== item.id));
    } else {
      const v = item.variants?.[0] || { label: 'Стандарт', price: 0 };
      setSelectedCross((prev) => [...prev, { id: item.id, external_id: item.external_id, name: item.name, variant: v.label, price: Number(v.price || 0) }]);
      if (isComboTriggerCrossProduct(item)) {
        setComboApproved(true);
      }
    }
    setShowCrossPicker(false);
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
        { id: item.id, external_id: item.external_id, name: item.name, variant: v.label, price: Number(v.price || 0) }
      ]);
    }
  };

  const hasComboOptionForMain = useMemo(() => {
    if (!selectedMain || !selectedMain.show_cross) return false;
    return catalog.some(
      (c) =>
        c.is_active &&
        c.category === 'cross' &&
        isItemAllowedForMain(c, selectedMain) &&
        isComboTriggerCrossProduct(c)
    );
  }, [selectedMain, catalog]);

  const handleSaveMeeting = async () => {
    if (!activeMainObject || !session) return;
    if (activeMainObject.show_mp && mpInstalled === null) return;
    if (hasComboOptionForMain && comboApproved === null) return;
    if (isPensioner === null) return;
    const tags: string[] = [];
    if (mpInstalled) tags.push('МП');
    if (activeMainObject.name.includes('Х5')) tags.push('Х5');
    if (hasComboOptionForMain && comboApproved) tags.push('Комбо');
    const nowTime = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    const payload = {
      user_id: session.user.id, meeting_date: targetDateStr, meeting_time: nowTime,
      main_product: activeMainObject, cross_products: selectedCross, services: selectedServices,
      missed_items: calcResult.missed, mp_platform: activeMainObject.show_mp ? mpPlatform : null,
      mp_installed: activeMainObject.show_mp ? mpInstalled : null,
      combo_approved: hasComboOptionForMain ? comboApproved : null,
      is_pensioner: isPensioner, total_amount: calcResult.total, potential_amount: calcResult.potential, tags
    };
    const { error } = editingMeetingId
      ? await supabase.from('meetings').update(payload).eq('id', editingMeetingId)
      : await supabase.from('meetings').insert(payload);
    if (error) { alert('Ошибка сохранения: ' + error.message); return; }
    resetConstructor();
    await loadAllData(session.user.id);
  };

  const handleEditMeeting = (m) => {
    const catalogMain = catalog.find((c) => c.name === m.main_product?.name);
    if (!catalogMain) return;
    const vIdx = Math.max(0, (catalogMain.variants || []).findIndex((v) => v.label === m.main_product?.variant));
    setEditingMeetingId(m.id); setSelectedMain(catalogMain); setSelectedVariantIdx(vIdx);
    setSelectedCross(m.cross_products || []); setSelectedServices(m.services || []);
    setMpPlatform(m.mp_platform || 'Android'); setMpInstalled(m.mp_installed ?? null);
    setComboApproved(m.combo_approved ?? null); setIsPensioner(m.is_pensioner ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCopyMeeting = (m) => {
    const isOutsourceUser = normalizeRole(profile?.role) === 'outsource';
    const text = formatMeetingReportText(m, isOutsourceUser);
    navigator.clipboard?.writeText(text);
    setCopyToastMessage('Отчет по встрече скопирован!');
    window.setTimeout(() => {
      setCopyToastMessage((prev) => (prev === 'Отчет по встрече скопирован!' ? '' : prev));
    }, 2400);
  };

  const handleDeleteOwnMeeting = (meetingId) => {
    setDeleteConfirmMeetingId(meetingId);
  };

  const confirmDeleteOwnMeeting = async () => {
    if (!deleteConfirmMeetingId) return;
    const idToDelete = deleteConfirmMeetingId;
    setDeleteConfirmMeetingId(null);
    await supabase.from('meetings').delete().eq('id', idToDelete);
    await loadAllData(session.user.id);
  };

  const handleAddReaction = async (meeting, emoji) => {
    const current = meeting.reactions || {};
    const updated = { ...current, [emoji]: (current[emoji] || 0) + 1 };
    await supabase.from('meetings').update({ reactions: updated }).eq('id', meeting.id);
    await loadAllData(session.user.id);
  };

  const myMeetings = useMemo(() => meetings.filter((m) => m.user_id === session?.user?.id), [meetings, session]);

  const filteredHistoryMeetings = useMemo(() => {
    if (!baseTimestamp) return [];
    const base = new Date(baseTimestamp);
    const todayIso = base.toISOString().split('T')[0];
    const yest = new Date(base); yest.setDate(yest.getDate() - 1);
    const yestIso = yest.toISOString().split('T')[0];
    const weekAgo = new Date(base); weekAgo.setDate(weekAgo.getDate() - 7);
    const weekIso = weekAgo.toISOString().split('T')[0];
    const curMonthPrefix = todayIso.slice(0, 7);
    const prevM = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    const prevMonthPrefix = `${prevM.getFullYear()}-${String(prevM.getMonth() + 1).padStart(2, '0')}`;
    return myMeetings.filter((m) => {
      if (historyPeriod === 'today') return m.meeting_date === (targetDateStr || todayIso);
      if (historyPeriod === 'yesterday') return m.meeting_date === yestIso;
      if (historyPeriod === 'week') return m.meeting_date >= weekIso;
      if (historyPeriod === 'month') return m.meeting_date?.startsWith(curMonthPrefix);
      if (historyPeriod === 'prev_month') return m.meeting_date?.startsWith(prevMonthPrefix);
      return true;
    });
  }, [myMeetings, historyPeriod, baseTimestamp, targetDateStr]);

  const myTodayMeetings = useMemo(() => myMeetings.filter((m) => m.meeting_date === targetDateStr), [myMeetings, targetDateStr]);
  const todaySum = myTodayMeetings.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
  const monthSum = myMeetings.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
  const avgCheck = myTodayMeetings.length > 0 ? Math.round(todaySum / myTodayMeetings.length) : 0;

  const weekDays = useMemo(() => {
    if (!baseTimestamp) return [];
    const names = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(baseTimestamp);
      d.setDate(d.getDate() + i);
      return { offset: i, dayNum: d.getDate(), dayName: names[d.getDay()], dateStr: d.toISOString().split('T')[0] };
    });
  }, [baseTimestamp]);
  if (loading) return <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center text-gray-500 text-sm" style={{ backgroundColor: darkTheme ? '#0B0F17' : undefined, color: darkTheme ? '#F1F5F9' : undefined }}>Загрузка трекера...</div>;

  if (!session) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center p-4" style={{ backgroundColor: darkTheme ? '#0B0F17' : undefined, color: darkTheme ? '#F1F5F9' : undefined }}>
        <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-sm space-y-5">
          <div className="text-center space-y-1">
            <div className="w-14 h-14 rounded-2xl bg-[#4F46E5] text-white font-bold text-xl flex items-center justify-center mx-auto">
              <Activity className="w-7 h-7 stroke-[2.4]" />
            </div>
            <h1 className="text-2xl font-bold text-gray-900 pt-2">PulseSale</h1>
            <p className="text-xs text-gray-500">Вход в рабочее пространство команды</p>
          </div>
          <form onSubmit={handleAuth} className="space-y-3">
            {authMode === 'register' && (
              <input type="text" required placeholder="Фамилия И." value={fullNameInput} onChange={(e) => setFullNameInput(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm" />
            )}
            <input type="email" required placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm" />
            <input type="password" required placeholder="Пароль" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 text-sm" />
            <div className="flex items-start gap-2.5 px-1 pt-0.5 text-left">
              <input
                id="pd-consent-checkbox"
                type="checkbox"
                checked={pdConsentAccepted}
                onChange={(e) => setPdConsentAccepted(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-gray-300 text-[#4F46E5] focus:ring-indigo-500 cursor-pointer shrink-0 accent-[#4F46E5]"
              />
              <label htmlFor="pd-consent-checkbox" className="text-xs text-gray-600 leading-snug select-none cursor-pointer">
                Даю{' '}
                <button
                  type="button"
                  data-brand-logo="true"
                  onClick={(e) => {
                    e.preventDefault();
                    setShowPdConsentModal(true);
                  }}
                  className="text-indigo-600 font-semibold underline hover:text-indigo-700 bg-transparent border-0 p-0 inline"
                >
                  согласие на обработку персональных данных
                </button>{' '}
                (152-ФЗ)
              </label>
            </div>
            <button
              type="submit"
              disabled={!pdConsentAccepted}
              className={`w-full font-semibold py-3.5 rounded-2xl text-sm shadow-sm transition ${
                pdConsentAccepted
                  ? 'bg-[#4F46E5] text-white hover:bg-indigo-700'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
              }`}
            >
              {authMode === 'login' ? 'Войти' : 'Зарегистрироваться'}
            </button>
          </form>
          <button onClick={() => setAuthMode(authMode === 'login' ? 'register' : 'login')} className="w-full text-center text-xs text-indigo-600 font-medium">
            {authMode === 'login' ? 'Нет аккаунта? Регистрация' : 'Уже есть аккаунт? Войти'}
          </button>
        </div>

        {showPdConsentModal && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-4"
            onClick={() => setShowPdConsentModal(false)}
          >
            <div
              className="bg-white w-full max-w-2xl max-h-[85vh] rounded-3xl shadow-2xl border border-gray-100 flex flex-col overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#4F46E5] text-white flex items-center justify-center shrink-0">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-extrabold text-sm text-gray-900">
                      Согласие на обработку персональных данных
                    </div>
                    <div className="text-[11px] text-gray-500">
                      Федеральный закон от 27.07.2006 № 152-ФЗ «О персональных данных»
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPdConsentModal(false)}
                  className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-600 flex items-center justify-center transition shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-5 overflow-y-auto text-xs text-gray-700 leading-relaxed space-y-3 text-left">
                <p>
                  Отмечая поле «Даю согласие на обработку персональных данных» при регистрации в Сервисе или при входе в него, я свободно, своей волей и в своём интересе даю конкретное, предметное, информированное, сознательное и однозначное согласие Оператору на обработку моих персональных данных на следующих условиях (ст. 9 Федерального закона от 27.07.2006 № 152-ФЗ «О персональных данных»).
                </p>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">1. Оператор</div>
                  <p>
                    Федоркова Олеся Ивановна (далее — «Оператор»). Адрес электронной почты для обращений:{' '}
                    <a href="mailto:lefivanova@gmail.com" className="text-indigo-600 font-semibold underline">
                      lefivanova@gmail.com
                    </a>.
                  </p>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">2. Добровольность</div>
                  <p>
                    Регистрация и использование Сервиса добровольны. Я могу не регистрироваться в Сервисе или в любой момент отказаться от его использования и отозвать согласие; это не влечёт для меня неблагоприятных последствий, в том числе по месту работы или в отношениях с заказчиком.
                  </p>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">3. Цели обработки</div>
                  <p>
                    Регистрация и идентификация в сервисе PulseSale (https://pulsesale.netlify.app, далее — «Сервис»); ведение личного кабинета; учёт результатов работы (встреч и продаж), планов и графика работы; расчёт показателей эффективности и вознаграждения; формирование рейтингов и отчётности для руководителей; обмен сообщениями между пользователями Сервиса; направление уведомлений о работе Сервиса; обеспечение безопасности Сервиса.
                  </p>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">4. Перечень персональных данных</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>фамилия и имя (или инициалы); адрес электронной почты; пароль (хранится исключительно в виде криптографического хеша);</li>
                    <li>роль в Сервисе (Админ, Руководитель направления — РН, Надомник, Аутсорс), должность, принадлежность к компании-партнёру, закреплённый руководитель направления (РН);</li>
                    <li>населенный пункт (необязательное поле в профиле: можно не заполнять, на доступ к Сервису это не влияет);</li>
                    <li>сведения о результатах работы: проведённые встречи, оформленные основные продукты, кросс-продукты и услуги, отметки о наличии фотоотчёта (без загрузки самих фотографий клиентов), выполнение планов KPI, баллы, рейтинги, достижения (бейджи), расчётное вознаграждение;</li>
                    <li>график работы: рабочие смены, выходные, больничные, отпуска, примечания к ним, статус согласования заявок и история их изменений;</li>
                    <li>реакции (эмодзи) к карточкам встреч в командной ленте и публикации руководителей в информационной ленте;</li>
                    <li>сведения о статусе верификации (допуска к Сервису) и отключении учётной записи администратором или руководителем направления;</li>
                    <li>технические данные: идентификаторы сессии и токены авторизации, технические журналы запросов (IP-адрес, сведения о браузере и времени обращения), локальные настройки интерфейса (включая выбранную тему оформления).</li>
                  </ul>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">5. Действия с данными и способы обработки</div>
                  <p>
                    Сбор, запись, систематизация, накопление, хранение, уточнение (обновление, изменение), извлечение, использование, предоставление (доступ внутри Сервиса), обезличивание, блокирование, удаление, уничтожение. Обработка смешанная, с использованием средств автоматизации.
                  </p>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">6. Кому доступны данные внутри Сервиса</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Имя, компания, руководитель направления, количество встреч, оформленные продукты, рейтинги, достижения и реакции доступны авторизованным и верифицированным пользователям Сервиса (в разделах «Топ», «Кросс» и командной статистике).</li>
                    <li>Расчётное вознаграждение видят только сам пользователь (при этом пользователь может скрыть свой доход в общем рейтинге), его руководитель направления (РН) и администраторы Сервиса.</li>
                    <li>График работы и заявки на смены доступны самому пользователю, руководителям направлений (РН) и администраторам.</li>
                    <li>Неограниченному кругу лиц (вне Сервиса) персональные данные не раскрываются и не публикуются.</li>
                  </ul>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">7. Автоматизированная обработка и верификация доступа</div>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Показатели эффективности (KPI), рейтинги, достижения и расчётное вознаграждение вычисляются автоматически и носят исключительно справочный (информационный) характер: решения, порождающие юридические последствия (в том числе о фактических выплатах), на их основании исключительно автоматически не принимаются.</li>
                    <li>Доступ нового пользователя к функционалу Сервиса открывается после подтверждения (верификации) учётной записи администратором или руководителем направления (РН), а также может быть ограничен ими при прекращении сотрудничества. Пользователь вправе обратиться к Оператору по вопросам статуса своей учётной записи.</li>
                  </ul>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">8. Хранение данных и привлекаемые сервисы</div>
                  <p>
                    Для обеспечения функционирования Сервиса, аутентификации и хранения базы данных используются облачная инфраструктура базы данных (Supabase) и хостинг веб-приложения. Передача данных между браузером пользователя и сервером осуществляется по защищённому протоколу HTTPS.
                  </p>
                </div>

                <div>
                  <div className="font-extrabold text-gray-900 mb-0.5">9. Срок действия и отзыв согласия</div>
                  <p>
                    Согласие действует с момента его предоставления при регистрации (или входе) до удаления учётной записи либо до момента отзыва согласия.
                  </p>
                  <p className="mt-1">
                    Согласие можно отозвать в любой момент, направив обращение на адрес электронной почты{' '}
                    <a href="mailto:lefivanova@gmail.com" className="text-indigo-600 font-semibold underline">
                      lefivanova@gmail.com
                    </a>{' '}
                    — желательно с адреса электронной почты, указанного при регистрации; при обращении с другого адреса Оператор вправе запросить дополнительные сведения для подтверждения личности. Оператор прекращает обработку и удаляет персональные данные (либо обезличивает сведения о продажах для сохранения целостности командной статистики) в срок не более 30 дней с даты получения отзыва (ч. 5 ст. 21 152-ФЗ). Без действующего согласия использование Сервиса невозможно, поэтому учётная запись после отзыва согласия удаляется.
                  </p>
                  <p className="mt-1">
                    Отзыв согласия не влияет на законность обработки, осуществлявшейся до его получения. Обезличенные сведения о продажах (без имени и иных идентификаторов) могут сохраняться в сводной отчётности команды.
                  </p>
                </div>
              </div>

              <div className="px-5 py-3.5 border-t border-gray-100 flex items-center justify-end gap-2 bg-gray-50/70">
                <button
                  type="button"
                  onClick={() => setShowPdConsentModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-200 hover:bg-gray-300 text-gray-700 text-xs font-bold transition"
                >
                  Закрыть
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPdConsentAccepted(true);
                    setShowPdConsentModal(false);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition"
                >
                  Принять согласие
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const roleNorm = normalizeRole(profile?.role);
  const isAdminOrTL = roleNorm === 'admin' || roleNorm === 'rn';
  const isUnverified =
    !isAdminOrTL && (profile?.is_verified === false || profile?.disabled === true);

  if (isUnverified) {
    return (
      <div className="min-h-screen bg-[#F4F5F8] flex items-center justify-center p-4" style={{ backgroundColor: darkTheme ? '#0B0F17' : undefined, color: darkTheme ? '#F1F5F9' : undefined }}>
        <div className="bg-white w-full max-w-md rounded-3xl p-8 shadow-sm space-y-5 text-center border border-red-100">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 font-bold text-xl flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-xl font-extrabold text-gray-900">Доступ к сайту ограничен</h1>
            <p className="text-xs text-gray-500">
              Ваш аккаунт ожидает подтверждения (верификации) руководителем или администратором.
            </p>
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button
              type="button"
              onClick={() => loadAllData(session.user.id)}
              className="w-full bg-[#4F46E5] text-white font-semibold py-3 rounded-2xl text-xs shadow-sm hover:bg-indigo-700 transition"
            >
              Проверить статус доступа
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="w-full bg-gray-100 text-gray-600 font-semibold py-3 rounded-2xl text-xs hover:bg-gray-200 transition"
            >
              Выйти из аккаунта
            </button>
          </div>
        </div>
      </div>
    );
  }

  const mainProducts = catalog.filter((c) => c.is_active && c.category === 'main');
  const availableCross = selectedMain ? catalog.filter((c) => c.is_active && c.category === 'cross' && isItemAllowedForMain(c, selectedMain)) : [];
  const availableServices = selectedMain ? catalog.filter((c) => c.is_active && c.category === 'service' && isItemAllowedForMain(c, selectedMain)) : [];

  const navItems = [
    { id: 'report', label: 'Отчёт', icon: FileText },
    { id: 'info', label: 'Инфо', icon: BarChart2 },
    { id: 'top', label: 'Топ', icon: Trophy },
    { id: 'cross', label: 'Кросс', icon: Users },
    { id: 'profile', label: 'Профиль', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F4F5F8] text-gray-900 pb-24 md:pb-10" style={{ backgroundColor: darkTheme ? '#0B0F17' : undefined, color: darkTheme ? '#F1F5F9' : undefined }}>
      <header className="hidden md:block sticky top-0 z-30 bg-white border-b border-gray-200/80">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <button
            type="button"
            data-brand-logo="true"
            onClick={() => { setActiveTab('report'); setShowTeamReport(false); }}
            className="flex items-center gap-2.5 shrink-0 bg-transparent border-0 p-0 shadow-none"
          >
            <div className="w-9 h-9 rounded-xl bg-[#4F46E5] text-white font-extrabold text-base flex items-center justify-center">
              <Activity className="w-5 h-5 stroke-[2.4]" />
            </div>
            <span className="font-extrabold text-lg text-gray-900 tracking-tight">PulseSale</span>
          </button>

          <nav className="flex items-center gap-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id && !showTeamReport;
              return (
                <button key={item.id} onClick={() => { setActiveTab(item.id); setShowTeamReport(false); }}
                  className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition ${active ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800'}`}>
                  <Icon className="w-4 h-4" /><span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="text-right">
              <div className="font-bold text-xs text-gray-900 leading-tight">{profile?.full_name || 'Сотрудник'}</div>
              <div className="text-[11px] text-gray-400">{profile?.position_title || 'Специалист'}</div>
            </div>
            <div className="w-9 h-9 rounded-full bg-[#4F46E5] text-white font-bold text-xs flex items-center justify-center">{getInitials(profile?.full_name)}</div>
            <button onClick={() => { setActiveTab('info'); setShowTeamReport(true); }} className="px-3.5 py-1.5 rounded-full border border-indigo-200 text-[#4F46E5] hover:bg-indigo-50 text-xs font-bold transition">
              Команда
            </button>
            {isAdminOrTL && (
              <button onClick={() => setShowAdmin(true)} className="px-3 py-1.5 rounded-full bg-indigo-50 text-[#4F46E5] hover:bg-indigo-100 text-xs font-bold flex items-center gap-1 transition">
                <Shield className="w-3.5 h-3.5" /> Админ
              </button>
            )}
            <button onClick={() => { setActiveTab('info'); setShowTeamReport(false); }} className="w-9 h-9 rounded-full bg-gray-50 hover:bg-gray-100 flex items-center justify-center relative text-gray-600">
              <Bell className="w-4 h-4" />
              {posts.length > 0 && <span className="absolute -top-1 -right-1 bg-red-500 text-white text-[10px] font-bold px-1.5 rounded-full">{posts.length}</span>}
            </button>
          <button type='button' onClick={toggleTheme} title='Переключить тему' className='w-9 h-9 rounded-full bg-gray-50 hover:bg-gray-100 text-gray-700 flex items-center justify-center transition text-xs font-bold'>{darkTheme ? '☀' : '🌙'}</button>
            <button onClick={handleLogout} className="w-9 h-9 rounded-full bg-gray-50 hover:bg-red-50 text-gray-500 hover:text-red-600 flex items-center justify-center transition" title="Выйти">
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <header className="md:hidden sticky top-0 z-30 bg-white/95 backdrop-blur px-4 py-3 border-b border-gray-100 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#4F46E5] text-white font-bold text-sm flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5 stroke-[2.4]" />
          </div>
          <div>
            <div className="font-extrabold text-sm text-gray-900 leading-tight">{profile?.full_name || 'PulseSale'}</div>
            <div className="text-xs text-gray-500">{profile?.position_title || 'Специалист'}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 relative">
          {isAdminOrTL && (
            <button onClick={() => setShowAdmin(true)} className="px-3 py-1.5 rounded-full bg-indigo-50 text-[#4F46E5] text-xs font-semibold flex items-center gap-1">
              <Shield className="w-3.5 h-3.5" /> Админ
            </button>
          )}
          <button onClick={() => { setActiveTab('info'); setShowTeamReport(true); }} className="px-3 py-1.5 rounded-full border border-indigo-200 text-[#4F46E5] text-xs font-semibold">
            Команда
          </button>
          <button onClick={() => setShowHeaderMenu(!showHeaderMenu)} className="w-8 h-8 rounded-full bg-gray-50 flex items-center justify-center text-gray-600">
            <MoreVertical className="w-4 h-4" />
          </button>
          {showHeaderMenu && (
            <div className="absolute right-0 top-10 w-48 bg-white rounded-2xl shadow-xl border border-gray-100 py-1.5 z-40">
          <button type='button' onClick={toggleTheme} title='Переключить тему' className='w-9 h-9 rounded-full bg-gray-50 hover:bg-gray-100 text-gray-700 flex items-center justify-center transition text-xs font-bold'>{darkTheme ? '☀' : '🌙'}</button>
              <button onClick={handleLogout} className="w-full px-4 py-2 text-left text-xs font-semibold text-red-600 flex items-center gap-2 hover:bg-gray-50">
                <LogOut className="w-3.5 h-3.5" /> Выйти из аккаунта
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="max-w-md md:max-w-5xl mx-auto">
        {activeTab === 'report' && (
          <main className="p-4 md:py-6 space-y-4">
            <div className="flex items-end justify-between">
              <div>
                <div className="text-xs text-gray-500">Примерный заработок сегодня</div>
                <div className="text-3xl font-extrabold text-[#15803D] tracking-tight">{todaySum.toLocaleString('ru-RU')} ₽</div>
              </div>
              <div className="flex gap-1.5">
                <div className="bg-white px-3 py-1.5 rounded-2xl text-center shadow-sm min-w-[58px]">
                  <div className="text-[10px] text-gray-400">Встречи</div>
                  <div className="font-bold text-sm">{myTodayMeetings.length}</div>
                </div>
                <div className="bg-white px-3 py-1.5 rounded-2xl text-center shadow-sm min-w-[58px]">
                  <div className="text-[10px] text-gray-400">Ср. чек</div>
                  <div className="font-bold text-sm">{avgCheck > 0 ? `${avgCheck}₽` : '—'}</div>
                </div>
                <div className="bg-white px-3 py-1.5 rounded-2xl text-center shadow-sm min-w-[58px]">
                  <div className="text-[10px] text-gray-400">Месяц</div>
                  <div className="font-bold text-sm">{Math.round(monthSum / 1000)}к</div>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-3.5 shadow-sm space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-700">График на 7 дней</span>
                <button onClick={() => setActiveTab('schedule')} className="text-indigo-600 font-semibold hover:underline">подробнее →</button>
              </div>
              <div className="grid grid-cols-7 gap-2">
                {weekDays.map((d) => {
                  const active = d.offset === selectedDayOffset;
                  const sched = schedules.find((s) => s.date === d.dateStr && s.status !== 'rejected');
                  const shift = shifts.find((s) => s.user_id === session.user.id && (s.shift_date === d.dateStr || s.date === d.dateStr));
                  let badgeText = '+';
                  let badgeColor = 'text-gray-400';
                  if (sched) {
                    if (sched.type === 'absent') { badgeText = 'В'; badgeColor = 'text-red-500 font-bold'; }
                    else if (sched.type === 'sick') { badgeText = 'Б'; badgeColor = 'text-amber-500 font-bold'; }
                    else if (sched.type === 'vacation') { badgeText = 'О'; badgeColor = 'text-sky-500 font-bold'; }
                    else if (sched.start_time && sched.end_time) {
                      const [sh, sm] = String(sched.start_time).slice(0, 5).split(':').map(Number);
                      const [eh, em] = String(sched.end_time).slice(0, 5).split(':').map(Number);
                      const hrs = Math.max(0, Math.round((eh + em / 60) - (sh + sm / 60)));
                      badgeText = hrs > 0 ? `${hrs}ч` : 'Раб';
                      badgeColor = 'text-emerald-600 font-bold';
                    } else {
                      badgeText = 'Раб';
                      badgeColor = 'text-emerald-600 font-bold';
                    }
                  } else if (shift) {
                    badgeText = shift.status === 'off' ? 'В' : 'Раб';
                    badgeColor = shift.status === 'off' ? 'text-red-500 font-bold' : 'text-emerald-600 font-bold';
                  }
                  return (
                    <button key={d.dateStr} onClick={() => setSelectedDayOffset(d.offset)}
                      className={`py-2 rounded-xl flex flex-col items-center border transition ${active ? 'border-indigo-500 bg-indigo-50/70' : 'border-gray-100 bg-gray-50 hover:bg-gray-100'}`}>
                      <span className="text-xs font-bold text-gray-800">{d.dayNum}</span>
                      <span className="text-[10px] text-gray-400">{d.dayName}</span>
                      <span className={`text-xs mt-0.5 ${badgeColor}`}>{badgeText}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button onClick={() => setShowDailyPlanModal(true)} className="px-4 py-1.5 rounded-full bg-white border border-indigo-200 text-[#4F46E5] text-xs font-bold flex items-center gap-1.5 shadow-sm hover:bg-indigo-50 transition">
                <Target className="w-3.5 h-3.5" /> План на сегодня
              </button>
            </div>

            {!hasPhotoReportToday && (
              <div className="bg-white border border-indigo-100 rounded-2xl p-3.5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="flex items-center gap-2.5 text-xs font-bold text-indigo-700">
                  <Camera className="w-4 h-4 shrink-0" />
                  <span>Вы не прошли проверку внешнего вида в SFA Go</span>
                </div>
                <button onClick={handleConfirmPhotoReport} className="px-4 py-2 rounded-xl bg-[#4F46E5] hover:bg-indigo-700 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-sm transition shrink-0">
                  <Check className="w-3.5 h-3.5" /> Сейчас сделаю
                </button>
              </div>
            )}

            <div className="relative bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3 overflow-hidden">
              {!hasPhotoReportToday && (
                <div
                  data-photo-lock-overlay="true"
                  className="absolute inset-0 z-20 bg-white/55 backdrop-blur-[1.5px] flex flex-col items-center justify-center p-4 text-center"
                >
                  <div className="w-10 h-10 rounded-2xl bg-gray-100 text-gray-500 flex items-center justify-center mb-2"><Lock className="w-5 h-5" /></div>
                  <div className="font-extrabold text-sm text-gray-900">Сделайте фотоотчет</div>
                  <div className="text-xs text-gray-500 mt-0.5">Трекер откроется после подтверждения фотоотчёта — нажмите «Сейчас сделаю»</div>
                </div>
              )}

              <div className="flex items-center justify-between">
                <div className="font-bold text-sm text-gray-900">💳 Основной продукт</div>
                {selectedMain && (
                  <button onClick={resetConstructor} className="flex items-center gap-1.5 bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-xs font-semibold hover:bg-emerald-100">
                    <span>{selectedMain.name} · {activeMainObject?.variant}</span>
                    <span className="w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center"><Check className="w-3 h-3" /></span>
                  </button>
                )}
              </div>

              {!selectedMain ? (
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {mainProducts.map((item) => {
                    const basePrice = item.variants?.[0]?.price ?? 0;
                    const hasMore = (item.variants?.length || 0) > 1;
                    return (
                      <button key={item.id} onClick={() => handleSelectMain(item)}
                        className="p-2.5 rounded-2xl border border-gray-200 hover:border-indigo-500 hover:bg-indigo-50/30 bg-white flex flex-col items-center justify-center text-center min-h-[66px] transition">
                        <span className="text-[11px] font-bold text-gray-900 leading-tight">{item.name}</span>
                        <span className="text-[10px] text-gray-500 mt-1">{basePrice}₽{hasMore ? '+' : ''}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="inline-block bg-emerald-50 text-emerald-700 text-xs font-bold px-3 py-1 rounded-lg">
                    {selectedMain.name} · {activeMainObject?.variant} — {activeMainObject?.price}₽
                  </div>
                  {selectedMain.variants?.length > 1 && (
                    <div className="flex flex-wrap gap-2">
                      {selectedMain.variants.map((v, idx) => (
                        <button key={idx} data-picked={selectedVariantIdx === idx ? 'true' : undefined} onClick={() => setSelectedVariantIdx(idx)}
                          className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${selectedVariantIdx === idx ? 'border-emerald-600 bg-emerald-50 text-emerald-700' : 'border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
                          {selectedVariantIdx === idx ? '✓ ' : ''}{v.label} {v.price}₽
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {selectedMain?.show_cross && (
              <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-gray-900">💎 Кросс-карты</span>
                  <span className="text-[11px] text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full font-medium">необязательно</span>
                </div>
                {selectedCross.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedCross.map((c) => (
                      <button key={c.id} data-picked="true" onClick={() => toggleCrossProduct(c)} className="px-3 py-1.5 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-800 text-xs font-semibold flex items-center gap-1.5">
                        <span>✓ {c.name} · {c.price}₽</span>
                        <span className="opacity-70">✕</span>
                      </button>
                    ))}
                  </div>
                )}
                {!showCrossPicker ? (
                  <button onClick={() => setShowCrossPicker(true)} className="w-full py-2.5 rounded-2xl border border-dashed border-indigo-300 text-indigo-600 text-xs font-bold flex items-center justify-center gap-1 hover:bg-indigo-50/40 transition">
                    <Plus className="w-4 h-4" /> Добавить продукт
                  </button>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between text-[11px] text-gray-400">
                      <span>ВЫБЕРИТЕ ПРОДУКТ:</span>
                      <button onClick={() => setShowCrossPicker(false)} className="text-gray-600 font-semibold">Отмена</button>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {availableCross.map((item) => {
                        const isFocus = isItemFocusForMain(item, selectedMain);
                        const isPicked = selectedCross.some((c) => c.id === item.id);
                        return (
                          <button key={item.id} data-picked={isPicked ? 'true' : undefined} onClick={() => toggleCrossProduct(item)}
                            className={`p-2 rounded-2xl border text-center min-h-[56px] flex flex-col items-center justify-center ${isPicked ? 'border-emerald-500 bg-emerald-50' : isFocus ? 'border-amber-400 bg-amber-50/30' : 'border-gray-200 hover:bg-gray-50'}`}>
                            <span className="text-[11px] font-bold text-gray-900 leading-tight">{isPicked ? '✓ ' : ''}{item.name}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {selectedMain?.show_services && (
              <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-gray-900">⚙️ Услуги</span>
                  <span className="text-[11px] text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full font-medium">необязательно</span>
                </div>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {availableServices.map((srv) => {
                    const isFocus = isItemFocusForMain(srv, selectedMain);
                    const isPicked = selectedServices.some((s) => s.id === srv.id);
                    const price = srv.variants?.[0]?.price ?? 0;
                    return (
                      <button key={srv.id} data-picked={isPicked ? 'true' : undefined} onClick={() => toggleService(srv)}
                        className={`p-2.5 rounded-2xl border text-left flex flex-col justify-between min-h-[64px] transition ${isPicked ? 'border-emerald-500 bg-emerald-50 ring-1 ring-emerald-500/40' : isFocus ? 'border-amber-400 bg-white hover:bg-amber-50/20' : 'border-gray-200 bg-white hover:bg-gray-50'}`}>
                        <div className="flex items-start justify-between gap-1 w-full">
                          <span className="text-[11px] font-bold text-gray-900 leading-tight">{srv.name}</span>
                          {isPicked && <span className="text-emerald-500 text-xs font-extrabold shrink-0">✓</span>}
                        </div>
                        <span className="text-[10px] text-gray-500 mt-1">{price === 0 ? 'бесплатно' : `${price}₽`}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {selectedMain && (
              <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm divide-y divide-gray-100">
                {selectedMain.show_mp && (
                  <div className="pb-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-gray-900 flex items-center gap-2"><Smartphone className="w-4 h-4 text-gray-500" /> МП</span>
                      <div className="flex bg-gray-100 rounded-xl p-0.5 text-xs font-semibold w-52 gap-1">
                        {['Android', 'iOS'].map((os) => (
                          <button
                            key={os}
                            type="button"
                            data-picked={mpPlatform === os ? 'segment' : undefined}
                            onClick={() => setMpPlatform(os)}
                            className={`flex-1 py-1 rounded-lg border transition ${mpPlatform === os ? 'bg-indigo-50 border-indigo-500 text-indigo-700 shadow-xs' : 'border-transparent text-gray-500'}`}
                          >
                            {mpPlatform === os ? `✓ ${os}` : os}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <div className="grid grid-cols-2 gap-1.5 w-full sm:w-64">
                        <button
                          type="button"
                          data-picked={mpInstalled === true ? 'positive' : undefined}
                          onClick={() => setMpInstalled(true)}
                          style={
                            mpInstalled === true
                              ? {
                                  backgroundColor: darkTheme ? 'rgba(16, 185, 129, 0.28)' : '#ecfdf5',
                                  borderColor: '#10b981',
                                  color: darkTheme ? '#6ee7b7' : '#047857',
                                }
                              : undefined
                          }
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${mpInstalled === true ? 'bg-emerald-50 border-emerald-600 text-emerald-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                        >
                          {mpInstalled === true ? '✓ Установил' : 'Установил'}
                        </button>
                        <button
                          type="button"
                          data-picked={mpInstalled === false ? 'negative' : undefined}
                          onClick={() => setMpInstalled(false)}
                          style={
                            mpInstalled === false
                              ? {
                                  backgroundColor: darkTheme ? 'rgba(239, 68, 68, 0.28)' : '#fef2f2',
                                  borderColor: '#ef4444',
                                  color: darkTheme ? '#fca5a5' : '#b91c1c',
                                }
                              : undefined
                          }
                          className={`py-2 rounded-xl text-xs font-semibold border transition ${mpInstalled === false ? 'bg-red-50 border-red-500 text-red-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                        >
                          {mpInstalled === false ? '✕ Не установил' : 'Не установил'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {hasComboOptionForMain && (
                  <div className="py-3.5 flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-gray-900 flex items-center gap-1.5"><span className="text-gray-400">+</span> Комбо</span>
                    <div className="grid grid-cols-2 gap-1.5 w-52 sm:w-64">
                      <button
                        type="button"
                        data-picked={comboApproved === true ? 'positive' : undefined}
                        onClick={() => setComboApproved(true)}
                        style={
                          comboApproved === true
                            ? {
                                backgroundColor: darkTheme ? 'rgba(16, 185, 129, 0.28)' : '#ecfdf5',
                                borderColor: '#10b981',
                                color: darkTheme ? '#6ee7b7' : '#047857',
                              }
                            : undefined
                        }
                        className={`py-2 rounded-xl text-xs font-semibold border transition ${comboApproved === true ? 'bg-emerald-50 border-emerald-600 text-emerald-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                      >
                        {comboApproved === true ? '✓ Одобрили' : 'Одобрили'}
                      </button>
                      <button
                        type="button"
                        data-picked={comboApproved === false ? 'negative' : undefined}
                        onClick={() => setComboApproved(false)}
                        style={
                          comboApproved === false
                            ? {
                                backgroundColor: darkTheme ? 'rgba(239, 68, 68, 0.28)' : '#fef2f2',
                                borderColor: '#ef4444',
                                color: darkTheme ? '#fca5a5' : '#b91c1c',
                              }
                            : undefined
                        }
                        className={`py-2 rounded-xl text-xs font-semibold border transition ${comboApproved === false ? 'bg-red-50 border-red-500 text-red-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                      >
                        {comboApproved === false ? '✕ Не одобрили' : 'Не одобрили'}
                      </button>
                    </div>
                  </div>
                )}

                <div className={`${selectedMain.show_mp || hasComboOptionForMain ? 'pt-3.5' : ''} flex items-center justify-between gap-2`}>
                  <span className="font-bold text-sm text-gray-900 flex items-center gap-1.5"><User className="w-4 h-4 text-gray-400" /> Пенсионер</span>
                  <div className="grid grid-cols-2 gap-1.5 w-52 sm:w-64">
                    <button
                      type="button"
                      data-picked={isPensioner === true ? 'positive' : undefined}
                      onClick={() => setIsPensioner(true)}
                      style={
                        isPensioner === true
                          ? {
                              backgroundColor: darkTheme ? 'rgba(16, 185, 129, 0.28)' : '#ecfdf5',
                              borderColor: '#10b981',
                              color: darkTheme ? '#6ee7b7' : '#047857',
                            }
                          : undefined
                      }
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${isPensioner === true ? 'bg-emerald-50 border-emerald-600 text-emerald-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                    >
                      {isPensioner === true ? '✓ Да' : 'Да'}
                    </button>
                    <button
                      type="button"
                      data-picked={isPensioner === false ? 'negative' : undefined}
                      onClick={() => setIsPensioner(false)}
                      style={
                        isPensioner === false
                          ? {
                              backgroundColor: darkTheme ? 'rgba(239, 68, 68, 0.28)' : '#fef2f2',
                              borderColor: '#ef4444',
                              color: darkTheme ? '#fca5a5' : '#b91c1c',
                            }
                          : undefined
                      }
                      className={`py-2 rounded-xl text-xs font-semibold border transition ${isPensioner === false ? 'bg-red-50 border-red-500 text-red-700' : 'bg-gray-100 border-transparent text-gray-700'}`}
                    >
                      {isPensioner === false ? '✕ Нет' : 'Нет'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {selectedMain && calcResult.missed.length > 0 && (
              <div className="bg-amber-50/70 border border-dashed border-amber-300 rounded-2xl p-3.5 space-y-1.5">
                <div className="text-[11px] font-bold text-amber-700 uppercase">Упущено</div>
                {calcResult.missed.map((m, idx) => (
                  <div key={idx} className="flex justify-between text-xs text-gray-700">
                    <span><strong>{m.name}</strong> · не оформили</span>
                    <span className="text-amber-600 font-semibold">+{m.price} ₽</span>
                  </div>
                ))}
              </div>
            )}

            {selectedMain && activeMainObject && (
              <div className="bg-white rounded-3xl p-4 md:p-5 shadow-sm space-y-2.5 border border-indigo-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">✅ Выбрано по встрече</span>
                  {normalizeRole(profile?.role) !== 'outsource' && (
                    <span className="text-xs font-extrabold text-emerald-600">{calcResult.total.toLocaleString('ru-RU')} ₽</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <span data-picked="true" className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-800 text-xs font-bold">
                    ✓ {activeMainObject.name}{activeMainObject.variant && activeMainObject.variant !== 'Стандарт' ? ` (${activeMainObject.variant})` : ''}
                    {normalizeRole(profile?.role) !== 'outsource' ? ` · ${activeMainObject.price}₽` : ''}
                  </span>
                  {selectedCross.map((c) => (
                    <span key={`sum-cross-${c.id}`} data-picked="true" className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-800 text-xs font-semibold">
                      ✓ {c.name}{normalizeRole(profile?.role) !== 'outsource' ? ` · ${c.price}₽` : ''}
                    </span>
                  ))}
                  {selectedServices.map((s) => (
                    <span key={`sum-srv-${s.id}`} data-picked="true" className="px-2.5 py-1 rounded-xl bg-emerald-50 border border-emerald-400 text-emerald-800 text-xs font-semibold">
                      ✓ {s.name}{normalizeRole(profile?.role) !== 'outsource' && Number(s.price) > 0 ? ` · ${s.price}₽` : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              {normalizeRole(profile?.role) !== 'outsource' && (
                <div className="flex items-center justify-between px-1">
                  <span className="text-sm text-gray-500">Сумма:</span>
                  <span className="text-2xl font-extrabold text-[#15803D]">{calcResult.total.toLocaleString('ru-RU')} ₽</span>
                </div>
              )}
              <button
                onClick={handleSaveMeeting}
                disabled={
                  !selectedMain ||
                  (selectedMain.show_mp && mpInstalled === null) ||
                  (hasComboOptionForMain && comboApproved === null) ||
                  isPensioner === null
                }
                className={`w-full py-3.5 rounded-2xl font-bold text-sm transition ${
                  !selectedMain ||
                  (selectedMain.show_mp && mpInstalled === null) ||
                  (hasComboOptionForMain && comboApproved === null) ||
                  isPensioner === null
                    ? 'bg-gray-200 text-gray-500'
                    : 'bg-[#4F46E5] text-white shadow-md hover:bg-indigo-700'
                }`}
              >
                {!selectedMain
                  ? 'Выберите продукт'
                  : selectedMain.show_mp && mpInstalled === null
                  ? 'Отметьте установку МП'
                  : hasComboOptionForMain && comboApproved === null
                  ? 'Отметьте решение по Комбо'
                  : isPensioner === null
                  ? 'Отметьте статус пенсионера'
                  : 'Сохранить встречу'}
              </button>
            </div>

            <div className="pt-2 space-y-3">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-wider">📋 Сегодняшние встречи</div>
              <div className="flex gap-2">
                <button onClick={() => setReportSubTab('meetings')} className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${reportSubTab === 'meetings' ? 'border-indigo-500 text-indigo-600 bg-indigo-50/50' : 'border-gray-200 bg-white text-gray-600'}`}>Встречи</button>
                <button onClick={() => setReportSubTab('summary')} className={`px-4 py-1.5 rounded-full text-xs font-semibold border ${reportSubTab === 'summary' ? 'border-indigo-500 text-indigo-600 bg-indigo-50/50' : 'border-gray-200 bg-white text-gray-600'}`}>Итоги дня</button>
              </div>
              <div className="flex gap-1.5 overflow-x-auto pb-1">
                {[{ id: 'today', label: 'Сегодня' }, { id: 'yesterday', label: 'Вчера' }, { id: 'week', label: 'Неделя' }, { id: 'month', label: 'Месяц' }, { id: 'prev_month', label: 'Прошлый мес.' }].map((per) => (
                  <button key={per.id} onClick={() => setHistoryPeriod(per.id)} className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${historyPeriod === per.id ? 'border-indigo-500 text-indigo-600 bg-indigo-50/40' : 'border-gray-200 bg-white text-gray-600'}`}>{per.label}</button>
                ))}
              </div>

              {filteredHistoryMeetings.length === 0 ? (
                <div className="text-center text-gray-400 text-sm py-8">Встреч пока нет</div>
              ) : (
                <div className="space-y-3">
                  {filteredHistoryMeetings.map((m, idx) => {
                    const meetingNumber = filteredHistoryMeetings.length - idx;
                    const isExpanded = Boolean(expandedMeetings[m.id]);
                    const missedTotal = (m.missed_items || []).reduce((acc, x) => acc + Number(x.price || 0), 0);
                    const isOutsourceUser = normalizeRole(profile?.role) === 'outsource';
                    const formattedReport = formatMeetingReportText(m, isOutsourceUser);
                    const crossList = Array.isArray(m.cross_products) ? m.cross_products : [];
                    const srvList = Array.isArray(m.services) ? m.services : [];
                    return (
                      <div key={m.id} className="bg-white border border-gray-100 rounded-3xl p-4 shadow-sm space-y-3">
                        <button onClick={() => setExpandedMeetings((prev) => ({ ...prev, [m.id]: !prev[m.id] }))} className="w-full flex items-center justify-between text-left">
                          <div className="flex items-center gap-2.5">
                            <span className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 font-bold text-xs flex items-center justify-center">#{meetingNumber}</span>
                            <div>
                              <div className="font-extrabold text-sm text-gray-900">
                                {m.main_product?.name}{m.main_product?.variant && m.main_product?.variant !== 'Стандарт' ? ` ${m.main_product.variant}` : ''}
                              </div>
                              <div className="text-[11px] text-gray-400">{m.meeting_time || m.meeting_date}</div>
                            </div>
                          </div>
                          {!isOutsourceUser && (
                            <div className="text-right">
                              <div className="font-extrabold text-base text-emerald-700">{m.total_amount} ₽</div>
                              {missedTotal > 0 && <div className="text-[11px] text-amber-500 font-semibold">упущено +{missedTotal} ₽</div>}
                            </div>
                          )}
                        </button>

                        {(crossList.length > 0 || srvList.length > 0) && !isExpanded && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {crossList.map((c, cIdx) => (
                              <span key={`m-c-${cIdx}`} data-picked="true" className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 text-[11px] font-semibold">
                                {c.name} ✅
                              </span>
                            ))}
                            {srvList.map((s, sIdx) => (
                              <span key={`m-s-${sIdx}`} data-picked="true" className="px-2 py-0.5 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 text-[11px] font-semibold">
                                {s.name} ✅
                              </span>
                            ))}
                          </div>
                        )}

                        {isExpanded && (
                          <div className="space-y-2.5 pt-2 border-t border-gray-100">
                            <div className="bg-gray-50 rounded-2xl p-3 text-xs font-medium text-gray-800 whitespace-pre-line leading-relaxed border border-gray-100">
                              {formattedReport}
                            </div>
                            <div className="flex items-center gap-2">
                              <button onClick={() => handleEditMeeting(m)} className="flex-1 py-2 rounded-xl border border-indigo-200 text-indigo-600 text-xs font-bold">Редактировать</button>
                              <button onClick={() => handleCopyMeeting(m)} className="flex-1 py-2 rounded-xl bg-[#4F46E5] text-white text-xs font-bold">Копировать</button>
                              <button onClick={() => handleDeleteOwnMeeting(m.id)} title="Удалить встречу" aria-label="Удалить встречу" className="px-3 py-2 rounded-xl bg-red-50 text-red-500 hover:bg-red-100 text-xs font-bold flex items-center justify-center transition">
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
          </main>
        )}

        {activeTab === 'info' && showTeamReport && (
          <main className="p-4 md:py-6">
            <TeamReportView
              profiles={profiles}
              meetings={meetings}
              catalog={catalog}
              globalPlans={globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS}
              onBack={() => setShowTeamReport(false)}
            />
          </main>
        )}

        {activeTab === 'info' && !showTeamReport && (
          <main className="p-4 md:py-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1 className="text-xl font-bold">Чаты и лента</h1>
              <div className="flex items-center gap-2">
                {isAdminOrTL && (
                  <button
                    onClick={() => setShowManagementPanel((prev) => !prev)}
                    className={`px-4 py-2 rounded-full text-xs font-bold shadow-sm transition ${
                      showManagementPanel
                        ? 'bg-indigo-100 text-[#4F46E5]'
                        : 'bg-white border border-indigo-200 text-[#4F46E5]'
                    }`}
                  >
                    ⚙️ Управление
                  </button>
                )}
                <button onClick={() => setShowTeamReport(true)} className="px-4 py-2 rounded-full bg-[#4F46E5] text-white text-xs font-bold shadow-sm">📊 Дашборд команды</button>
              </div>
            </div>
            {isAdminOrTL && showManagementPanel && (
              <ManagementAdminPanel
                profile={profile}
                profiles={profiles}
                meetings={meetings}
                catalog={catalog}
                photoReports={photoReports}
                globalPlans={globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS}
                onSaveGlobalPlans={handleSaveGlobalPlans}
                targetDateStr={targetDateStr}
                onRefreshData={() => loadAllData(session.user.id, true)}
              />
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {posts.map((p) => (
                <div key={p.id} className="bg-white rounded-2xl p-5 shadow-sm space-y-1.5">
                  <div className="text-[11px] text-indigo-600 font-semibold">{p.channel}</div>
                  <div className="font-bold text-base text-gray-900">{p.title}</div>
                  <p className="text-xs text-gray-600 whitespace-pre-line">{p.body}</p>
                </div>
              ))}
            </div>
          </main>
        )}

        {activeTab === 'top' && (
          <main className="p-4 md:py-6">
            <TopSectionTab
              currentUserId={session?.user?.id}
              profiles={profiles}
              meetings={meetings}
              plans={globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS}
              targetDateStr={targetDateStr}
            />
          </main>
        )}

        {activeTab === 'cross' && (
          <main className="p-4 md:py-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="bg-white p-1 rounded-2xl inline-flex gap-1 shadow-sm">
                <button
                  type="button"
                  onClick={() => setReportSubTab('meetings')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    reportSubTab === 'meetings' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Лента встреч
                </button>
                <button
                  type="button"
                  onClick={() => setReportSubTab('summary')}
                  className={`px-4 py-2 rounded-xl text-xs font-extrabold transition ${
                    reportSubTab === 'summary' ? 'bg-indigo-50 text-[#4F46E5]' : 'text-gray-500 hover:text-gray-800'
                  }`}
                >
                  Итог дня
                </button>
              </div>

              <select
                value={crossEmployeeFilter}
                onChange={(e) => setCrossEmployeeFilter(e.target.value)}
                className="bg-white border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-700"
              >
                <option value="ALL">Все сотрудники</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>{p.full_name}</option>
                ))}
              </select>
            </div>

            {reportSubTab === 'meetings' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {meetings
                  .filter((m) => crossEmployeeFilter === 'ALL' || m.user_id === crossEmployeeFilter)
                  .map((m) => {
                    const author = profiles.find((p) => p.id === m.user_id);
                    const missedSum = (m.missed_items || []).reduce((acc, x) => acc + Number(x.price || 0), 0);
                    return (
                      <div key={m.id} className="bg-white rounded-3xl p-4 shadow-sm space-y-3 border border-gray-100">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-extrabold text-sm text-gray-900">{author?.full_name || 'Сотрудник'}</div>
                            <div className="text-[11px] text-gray-400">{m.meeting_date} · {m.meeting_time || ''}</div>
                          </div>
                          <span className="text-lg font-extrabold text-emerald-700">{Number(m.total_amount || 0).toLocaleString('ru-RU')} ₽</span>
                        </div>
                        <div className="font-bold text-xs text-gray-900">
                          {m.main_product?.name} {m.main_product?.variant ? `· ${m.main_product.variant}` : ''}
                        </div>
                        {(m.cross_products || []).length > 0 && (
                          <div className="text-xs text-gray-600">
                            Кросс: {(m.cross_products || []).map((c) => c.name).join(', ')}
                          </div>
                        )}
                        {(m.services || []).length > 0 && (
                          <div className="text-xs text-gray-600">
                            Услуги: {(m.services || []).map((s) => s.name).join(', ')}
                          </div>
                        )}
                        {missedSum > 0 && (
                          <div className="text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-1.5 rounded-xl">
                            Упущено: +{missedSum.toLocaleString('ru-RU')} ₽
                          </div>
                        )}
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {REACTION_EMOJIS.map((emoji) => (
                            <button
                              key={emoji}
                              type="button"
                              onClick={() => handleAddReaction(m, emoji)}
                              className="px-2.5 py-1 rounded-full bg-gray-50 hover:bg-indigo-50 border border-gray-200 text-xs font-bold transition"
                            >
                              {emoji} {m.reactions?.[emoji] || ''}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {profiles
                  .filter((p) => crossEmployeeFilter === 'ALL' || p.id === crossEmployeeFilter)
                  .map((emp) => {
                    const dayMeets = meetings.filter(
                      (m) => m.user_id === emp.id && m.meeting_date === targetDateStr
                    );
                    if (!dayMeets.length) return null;
                    const sum = dayMeets.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
                    const netSum = Math.round(sum * 0.87);
                    const missedTotal = dayMeets.reduce(
                      (acc, m) =>
                        acc + (m.missed_items || []).reduce((a, x) => a + Number(x.price || 0), 0),
                      0
                    );
                    return (
                      <div key={emp.id} className="bg-white rounded-3xl p-4 shadow-sm space-y-2.5 border border-gray-100">
                        <div className="flex items-center justify-between">
                          <div className="font-extrabold text-sm text-gray-900">{emp.full_name}</div>
                          <span className="text-[11px] font-bold bg-sky-50 text-sky-700 px-2.5 py-0.5 rounded-full">
                            Итог дня
                          </span>
                        </div>
                        <div className="text-xs text-gray-600">
                          Всего встреч: <b>{dayMeets.length}</b>
                        </div>
                        {missedTotal > 0 && (
                          <div className="text-xs text-amber-600 font-bold">
                            Упущено: +{missedTotal.toLocaleString('ru-RU')} ₽
                          </div>
                        )}
                        <div className="pt-2 border-t border-gray-100 flex items-baseline justify-between">
                          <span className="text-[11px] text-gray-400">На руки (−13%):</span>
                          <span className="text-lg font-extrabold text-emerald-700">
                            {netSum.toLocaleString('ru-RU')} ₽
                          </span>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </main>
        )}

        {activeTab === 'schedule' && (
          <main className="p-4 md:py-6">
            <EmployeeScheduleTab profile={profile} currentDateStr={targetDateStr} />
          </main>
        )}

        {activeTab === 'profile' && (
          <main className="p-4 md:py-6">
            <ProfileAndEarningsTab
              profile={profile}
              meetings={meetings}
              targetDateStr={targetDateStr}
              onOpenSchedule={() => setActiveTab('schedule')}
              onProfileUpdated={(patch) => setProfile((prev) => (prev ? { ...prev, ...patch } : prev))}
            />
          </main>
        )}
      </div>

      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-gray-100 z-30">
        <div className="max-w-md mx-auto grid grid-cols-5 py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id && !showTeamReport;
            return (
              <button key={item.id} onClick={() => { setActiveTab(item.id); setShowTeamReport(false); }} className={`flex flex-col items-center gap-0.5 ${active ? 'text-[#4F46E5]' : 'text-gray-400'}`}>
                <Icon className="w-5 h-5" /><span className="text-[10px] font-semibold">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {showDailyPlanModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="font-extrabold text-base text-gray-900 flex items-center gap-2"><Target className="w-5 h-5 text-indigo-600" /> План на сегодня</div>
              <button onClick={() => setShowDailyPlanModal(false)} className="w-8 h-8 rounded-full bg-gray-100 flex items-center justify-center text-gray-500"><X className="w-4 h-4" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs">
              {(globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS).map((item, i) => (
                <div key={item.id || i} className="bg-gray-50 rounded-2xl p-3 flex items-center justify-between gap-2">
                  <span className="font-semibold text-gray-700 truncate">{item.title || item.target_product}</span>
                  <span className="font-extrabold text-indigo-600 shrink-0">
                    {item.target_value}{item.type === 'count' ? ' шт' : '%'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {deleteConfirmMeetingId && (
        <div
          className="fixed inset-0 z-50 bg-black/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDeleteConfirmMeetingId(null)}
        >
          <div
            className="bg-white w-full max-w-xs rounded-3xl p-5 shadow-2xl border border-gray-100 space-y-4 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-11 h-11 rounded-2xl bg-red-50 text-red-500 flex items-center justify-center mx-auto">
              <Trash2 className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <div className="font-extrabold text-sm text-gray-900">Удалить эту встречу?</div>
              <div className="text-xs text-gray-500">Это действие нельзя будет отменить</div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setDeleteConfirmMeetingId(null)}
                className="py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold transition"
              >
                Отмена
              </button>
              <button
                type="button"
                data-picked="negative"
                onClick={confirmDeleteOwnMeeting}
                className="py-2.5 rounded-xl bg-red-50 border border-red-500 text-red-600 hover:bg-red-100 text-xs font-bold transition"
              >
                Удалить
              </button>
            </div>
          </div>
        </div>
      )}

      {copyToastMessage && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-2xl bg-gray-900 text-white text-xs font-bold shadow-2xl border border-white/10 flex items-center gap-2 animate-fade-in">
          <span className="w-5 h-5 rounded-full bg-emerald-500 text-white flex items-center justify-center text-[11px]">✓</span>
          <span>{copyToastMessage}</span>
        </div>
      )}

      {showAdmin && (
        <AdminModal
          onClose={() => setShowAdmin(false)}
          profile={profile}
          catalog={catalog}
          profiles={profiles}
          meetings={meetings}
          globalPlans={globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS}
          onSaveGlobalPlans={handleSaveGlobalPlans}
          onRefreshAll={() => loadAllData(session.user.id, true)}
        />
      )}
    </div>
  );
}

