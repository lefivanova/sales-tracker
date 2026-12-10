'use client';

import { useMemo, useState } from 'react';
import { X, Plus, Trash2, Save, Shield, Package, Users, Calendar, Target, Award } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import {
  DEFAULT_GLOBAL_PLANS,
  ROLES,
  normalizeRole,
  isCompactedSummaryMeeting,
  buildMonthlyCompactedRecords,
  ACHIEVEMENT_STAT_OPTIONS,
  extractAchievementTracksFromCatalog,
} from '@/lib/trackerConfig';

export default function AdminModal({
  onClose,
  profile,
  catalog,
  profiles,
  meetings,
  globalPlans,
  onSaveGlobalPlans,
  onRefreshAll,
}) {
  const isAdmin = normalizeRole(profile?.role) === 'admin';
  const [tab, setTab] = useState(isAdmin ? 'catalog' : 'users');
  const [catFilter, setCatFilter] = useState('main');
  const [savingId, setSavingId] = useState(null);
  const [userOverrides, setUserOverrides] = useState({});

  const localProfiles = useMemo(
    () => (profiles || []).map((u) => (userOverrides[u.id] ? { ...u, ...userOverrides[u.id] } : u)),
    [profiles, userOverrides]
  );

  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState('main');
  const [newItemPrice, setNewItemPrice] = useState('270');
  const [newItemPriceMode, setNewItemPriceMode] = useState('two'); // 'one' | 'two' | 'custom'
  const [newItemVariants, setNewItemVariants] = useState([
    { label: 'БТР', price: '160' },
    { label: 'ТР+', price: '310' },
  ]);
  const [newItemAllowedMain, setNewItemAllowedMain] = useState(['ALL']);

  const mainProductItems = catalog.filter((c) => c.category === 'main');
  const mainProductNames = Array.from(
    new Set([
      ...mainProductItems.map((c) => c.name),
      'ДК', 'ДК 14-17', 'ДК Нерезидент', 'ДК Only', 'Х5', 'Х5 Нерезидент',
      'КК1', 'КК2', 'RE', 'Семейный', 'СИМ',
    ])
  ).filter(Boolean);

  const applyNewPriceMode = (mode) => {
    setNewItemPriceMode(mode);
    if (mode === 'one') {
      setNewItemVariants([{ label: 'Стандарт', price: newItemPrice || '270' }]);
    } else if (mode === 'two') {
      setNewItemVariants([
        { label: 'БТР', price: '160' },
        { label: 'ТР+', price: '310' },
      ]);
    }
  };

  const handleSelectCatTab = (catId) => {
    setCatFilter(catId);
    setNewItemCat(catId);
    if (catId === 'main') {
      applyNewPriceMode('two');
    } else {
      applyNewPriceMode('one');
    }
  };

  const [plansDraft, setPlansDraft] = useState(() =>
    (globalPlans && globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS).map((p, idx) => ({
      id: p.id || `plan_${Date.now()}_${idx}`,
      title: p.title || p.target_product || 'Новый план',
      target_product: p.target_product || '',
      target_variant: p.target_variant || '',
      type: p.type || 'percent',
      target_value: Number(p.target_value ?? 15),
      weight: Number(p.weight ?? 1),
      base_products: Array.isArray(p.base_products) ? [...p.base_products] : [],
    }))
  );
  const [savingPlans, setSavingPlans] = useState(false);

  const allProductNames = Array.from(
    new Set([
      ...catalog.filter((c) => c.category !== 'lc' && c.category !== 'achievement').map((c) => c.name),
      'ДК', 'ДК 14-17', 'ДК Нерезидент', 'ДК Only', 'Х5', 'Х5 Нерезидент',
      'КК1', 'КК2', 'RE', 'Семейный', 'СИМ', 'Кредитный лимит', 'Кросс СИМ',
      'БС (покупка акций от 1000р)', 'Смарт (30+30)', 'Финансовая защита', 'VOC', 'Пенсия', 'Розыск Авто', 'Кросс детская',
    ])
  ).filter(Boolean);

  const [achievementsDraft, setAchievementsDraft] = useState(() =>
    extractAchievementTracksFromCatalog(catalog).map((tr, idx) => ({
      id: tr.id || `ach_${Date.now()}_${idx}`,
      db_id: tr.db_id || null,
      title: tr.title || 'Новое достижение',
      icon: tr.icon || '🏅',
      stat: tr.stat || 'product',
      target_product: tr.target_product || '',
      unit: tr.unit || 'шт.',
      desc: tr.desc || '',
      levels: (tr.levels || []).map((lvl, lIdx) => ({
        id: lvl.id || `${tr.id || idx}_lvl_${lIdx + 1}`,
        name: lvl.name || tr.title || 'Уровень',
        target: Number(lvl.target ?? 10),
        icon: lvl.icon || tr.icon || '🏅',
      })),
    }))
  );
  const [savingAchievements, setSavingAchievements] = useState(false);

  const handleAchFieldChange = (trackId, field, value) => {
    setAchievementsDraft((prev) =>
      prev.map((tr) => {
        if (tr.id !== trackId) return tr;
        const updated = { ...tr, [field]: value };
        if (field === 'icon') {
          updated.levels = (tr.levels || []).map((lvl) => ({ ...lvl, icon: value }));
        }
        return updated;
      })
    );
  };

  const handleAchLevelChange = (trackId, lvlIdx, field, value) => {
    setAchievementsDraft((prev) =>
      prev.map((tr) => {
        if (tr.id !== trackId) return tr;
        const nextLevels = (tr.levels || []).map((lvl, idx) =>
          idx === lvlIdx
            ? { ...lvl, [field]: field === 'target' ? Number(value) : value }
            : lvl
        );
        return { ...tr, levels: nextLevels };
      })
    );
  };

  const handleAddAchLevel = (trackId) => {
    setAchievementsDraft((prev) =>
      prev.map((tr) => {
        if (tr.id !== trackId) return tr;
        const curLevels = tr.levels || [];
        const lastTarget = curLevels.length > 0 ? Number(curLevels[curLevels.length - 1].target || 10) : 5;
        return {
          ...tr,
          levels: [
            ...curLevels,
            {
              id: `${tr.id}_lvl_${Date.now()}`,
              name: `${tr.title} ${curLevels.length + 1}`,
              target: lastTarget * 2,
              icon: tr.icon || '🏅',
            },
          ],
        };
      })
    );
  };

  const handleRemoveAchLevel = (trackId, lvlIdx) => {
    setAchievementsDraft((prev) =>
      prev.map((tr) => {
        if (tr.id !== trackId) return tr;
        if ((tr.levels || []).length <= 1) return tr;
        return {
          ...tr,
          levels: tr.levels.filter((_, idx) => idx !== lvlIdx),
        };
      })
    );
  };

  const handleAddAchievementTrack = () => {
    const firstProd = allProductNames[0] || 'Кредитный лимит';
    const newId = `ach_${Date.now()}`;
    setAchievementsDraft((prev) => [
      ...prev,
      {
        id: newId,
        db_id: null,
        title: `Трек: ${firstProd}`,
        icon: '🏆',
        stat: 'product',
        target_product: firstProd,
        unit: 'шт.',
        desc: '',
        levels: [
          { id: `${newId}_1`, name: 'Новичок', target: 5, icon: '🏆' },
          { id: `${newId}_2`, name: 'Профи', target: 15, icon: '🏆' },
          { id: `${newId}_3`, name: 'Мастер', target: 30, icon: '🏆' },
        ],
      },
    ]);
  };

  const handleDeleteAchievementTrack = (trackId) => {
    setAchievementsDraft((prev) => prev.filter((tr) => tr.id !== trackId));
  };

  const handleSaveAllAchievements = async () => {
    setSavingAchievements(true);
    try {
      const existingAchIds = (catalog || [])
        .filter((c) => c.category === 'achievement')
        .map((c) => c.id)
        .filter(Boolean);

      if (existingAchIds.length > 0) {
        await supabase.from('catalog_items').delete().in('id', existingAchIds);
      }

      const rowsToInsert = achievementsDraft.map((tr, idx) => ({
        category: 'achievement',
        name: (tr.title || 'Достижение').trim(),
        variants: [
          {
            track_id: tr.id,
            title: (tr.title || 'Достижение').trim(),
            icon: tr.icon || '🏅',
            stat: tr.stat || 'product',
            target_product: tr.target_product || '',
            unit: tr.unit || 'шт.',
            desc: tr.desc || '',
            levels: (tr.levels || []).map((lvl, lIdx) => ({
              id: lvl.id || `${tr.id}_lvl_${lIdx + 1}`,
              name: (lvl.name || tr.title || 'Уровень').trim(),
              target: Number(lvl.target ?? 1),
              icon: lvl.icon || tr.icon || '🏅',
            })),
          },
        ],
        is_active: true,
        show_cross: false,
        show_services: false,
        show_mp: false,
        allowed_ids: [],
        allowed_for_main: [],
        focus_for_main: [],
        sort_order: 300 + idx,
      }));

      if (rowsToInsert.length > 0) {
        await supabase.from('catalog_items').insert(rowsToInsert);
      }
      await onRefreshAll();
      alert('Достижения и треки успешно сохранены!');
    } finally {
      setSavingAchievements(false);
    }
  };

  const handlePlanFieldChange = (planId, field, value) => {
    setPlansDraft((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, [field]: value } : p))
    );
  };

  const handleToggleBaseProduct = (planId, prodName) => {
    setPlansDraft((prev) =>
      prev.map((p) => {
        if (p.id !== planId) return p;
        const exists = (p.base_products || []).includes(prodName);
        const nextBase = exists
          ? p.base_products.filter((b) => b !== prodName)
          : [...(p.base_products || []), prodName];
        return { ...p, base_products: nextBase };
      })
    );
  };

  const handleAddPlanRow = () => {
    const firstProd = catalog[0]?.name || 'Кредитный лимит';
    setPlansDraft((prev) => [
      ...prev,
      {
        id: `plan_${Date.now()}`,
        title: `План: ${firstProd}`,
        target_product: firstProd,
        target_variant: '',
        type: 'percent',
        target_value: 20,
        weight: 1,
        base_products: ['ДК', 'Х5'],
      },
    ]);
  };

  const handleDeletePlanRow = async (planId) => {
    setPlansDraft((prev) => prev.filter((p) => p.id !== planId));
    try {
      await supabase.from('global_plans').delete().eq('id', planId);
    } catch {}
  };

  const handleSaveAllPlans = async () => {
    setSavingPlans(true);
    try {
      await onSaveGlobalPlans?.(plansDraft);
      alert('Конструктор KPI и целевых планов сохранён!');
    } finally {
      setSavingPlans(false);
    }
  };

  const [draftCatalog, setDraftCatalog] = useState(() =>
    catalog.reduce((acc, item) => {
      let initAllowed = Array.isArray(item.allowed_for_main) ? [...item.allowed_for_main] : [];
      if (item.category !== 'main' && initAllowed.length === 0) {
        const matchedNames = catalog
          .filter(
            (m) =>
              m.category === 'main' &&
              Array.isArray(m.allowed_ids) &&
              ((item.external_id != null && m.allowed_ids.includes(item.external_id)) ||
                m.allowed_ids.includes(item.id))
          )
          .map((m) => m.name);
        initAllowed = matchedNames.length > 0 ? matchedNames : ['ALL'];
      }
      acc[item.id] = {
        name: item.name,
        variants: JSON.parse(JSON.stringify(item.variants || [])),
        is_active: item.is_active,
        show_cross: item.show_cross ?? true,
        show_services: item.show_services ?? true,
        show_mp: item.show_mp ?? true,
        allowed_for_main: initAllowed,
      };
      return acc;
    }, {})
  );

  const handleVariantChange = (itemId, idx, field, value) => {
    setDraftCatalog((prev) => {
      const copy = { ...prev };
      const variants = [...copy[itemId].variants];
      variants[idx] = {
        ...variants[idx],
        [field]: field === 'price' ? Number(value) : value,
      };
      copy[itemId] = { ...copy[itemId], variants };
      return copy;
    });
  };

  const handleAddDraftVariant = (itemId) => {
    setDraftCatalog((prev) => {
      const copy = { ...prev };
      const variants = [
        ...(copy[itemId].variants || []),
        { label: copy[itemId].variants?.length === 1 ? 'ТР+' : 'Вариант', price: 310 },
      ];
      copy[itemId] = { ...copy[itemId], variants };
      return copy;
    });
  };

  const handleRemoveDraftVariant = (itemId, idx) => {
    setDraftCatalog((prev) => {
      const copy = { ...prev };
      const variants = (copy[itemId].variants || []).filter((_, i) => i !== idx);
      if (variants.length === 0) return prev;
      copy[itemId] = { ...copy[itemId], variants };
      return copy;
    });
  };

  const handleToggleDraftAllowedMain = (itemId, mainName) => {
    setDraftCatalog((prev) => {
      const cur = prev[itemId];
      if (!cur) return prev;
      const list = Array.isArray(cur.allowed_for_main) ? cur.allowed_for_main : [];
      if (mainName === 'ALL') {
        return {
          ...prev,
          [itemId]: { ...cur, allowed_for_main: list.includes('ALL') ? ['NONE'] : ['ALL'] },
        };
      }
      const baseList = list.includes('ALL')
        ? [...mainProductNames]
        : list.filter((x) => x !== 'ALL' && x !== 'NONE');
      const exists = baseList.includes(mainName);
      const next = exists
        ? baseList.filter((x) => x !== mainName)
        : [...baseList, mainName];
      return {
        ...prev,
        [itemId]: { ...cur, allowed_for_main: next.length > 0 ? next : ['NONE'] },
      };
    });
  };

  const handleSaveCatalogItem = async (itemId) => {
    setSavingId(itemId);
    const data = draftCatalog[itemId];
    await supabase
      .from('catalog_items')
      .update({
        name: data.name,
        variants: data.variants,
        is_active: data.is_active,
        show_cross: data.show_cross,
        show_services: data.show_services,
        show_mp: data.show_mp,
        allowed_for_main: data.allowed_for_main,
      })
      .eq('id', itemId);
    setSavingId(null);
    await onRefreshAll();
  };

  const handleAddCatalogItem = async (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    const defaultCrossAndServices = catalog
      .filter((c) => c.category === 'cross' || c.category === 'service')
      .map((c) => c.external_id ?? c.id)
      .filter((v) => v != null);

    const preparedVariants =
      newItemCat === 'main'
        ? newItemVariants.map((v) => ({
            label: (v.label || 'Стандарт').trim(),
            price: Number(v.price) || 0,
          }))
        : [{ label: 'Стандарт', price: Number(newItemPrice) || 0 }];

    const { data: insertedRows } = await supabase
      .from('catalog_items')
      .insert({
        category: newItemCat,
        name: newItemName.trim(),
        variants: preparedVariants,
        is_active: true,
        show_cross: newItemCat === 'main',
        show_services: newItemCat === 'main',
        show_mp: newItemCat === 'main',
        allowed_ids: newItemCat === 'main' ? defaultCrossAndServices : [],
        allowed_for_main:
          newItemCat === 'main'
            ? []
            : newItemAllowedMain.length > 0
            ? newItemAllowedMain
            : ['ALL'],
        focus_for_main: [],
        sort_order: 99,
      })
      .select();

    const createdItem = insertedRows?.[0];
    if (createdItem) {
      setDraftCatalog((prev) => ({
        ...prev,
        [createdItem.id]: {
          name: createdItem.name,
          variants: JSON.parse(JSON.stringify(createdItem.variants || [])),
          is_active: createdItem.is_active ?? true,
          show_cross: createdItem.show_cross ?? true,
          show_services: createdItem.show_services ?? true,
          show_mp: createdItem.show_mp ?? true,
          allowed_for_main: Array.isArray(createdItem.allowed_for_main)
            ? [...createdItem.allowed_for_main]
            : ['ALL'],
        },
      }));
    }

    setNewItemName('');
    setNewItemPrice('270');
    if (newItemCat === 'main') {
      applyNewPriceMode('two');
    } else {
      setNewItemAllowedMain(['ALL']);
    }
    await onRefreshAll();
  };

  const handleUpdateUser = async (userId, updates) => {
    setSavingId(userId);
    setUserOverrides((prev) => ({
      ...prev,
      [userId]: { ...(prev[userId] || {}), ...updates },
    }));
    try {
      const cachedRaw = localStorage.getItem('st_profile_overrides');
      const cached = cachedRaw ? JSON.parse(cachedRaw) : {};
      cached[userId] = { ...(cached[userId] || {}), ...updates };
      localStorage.setItem('st_profile_overrides', JSON.stringify(cached));
    } catch {}
    const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
    if (error) {
      const safePatch = {};
      if ('role' in updates) safePatch.role = updates.role;
      if ('position_title' in updates) safePatch.position_title = updates.position_title;
      if ('lc_name' in updates) safePatch.lc_name = updates.lc_name;
      if ('teamlead_name' in updates) safePatch.teamlead_name = updates.teamlead_name;
      if ('disabled' in updates) safePatch.disabled = updates.disabled;
      if ('is_verified' in updates) safePatch.disabled = updates.is_verified === false;
      if (Object.keys(safePatch).length > 0) {
        await supabase.from('profiles').update(safePatch).eq('id', userId);
      }
    }
    setSavingId(null);
    await onRefreshAll();
  };

  const [compactingMonth, setCompactingMonth] = useState(false);
  const [newLcInput, setNewLcInput] = useState('');
  const [savingLc, setSavingLc] = useState(false);

  const lcItems = useMemo(
    () =>
      (catalog || []).filter(
        (c) => c.category === 'lc' && c.is_active !== false && String(c.name || '').trim()
      ),
    [catalog]
  );

  const availableLcNames = useMemo(() => {
    const fromCatalog = lcItems.map((c) => String(c.name).trim());
    const fromProfiles = (localProfiles || [])
      .map((u) => String(u.lc_name || '').trim())
      .filter(Boolean);
    return Array.from(new Set([...fromCatalog, ...fromProfiles]));
  }, [lcItems, localProfiles]);

  const handleAddLcOption = async (e) => {
    e?.preventDefault?.();
    const clean = newLcInput.trim();
    if (!clean) return;
    setSavingLc(true);
    try {
      await supabase.from('catalog_items').insert({
        category: 'lc',
        name: clean,
        variants: [],
        is_active: true,
        show_cross: false,
        show_services: false,
        show_mp: false,
        allowed_ids: [],
        allowed_for_main: [],
        focus_for_main: [],
        sort_order: 200,
      });
      setNewLcInput('');
      await onRefreshAll();
    } finally {
      setSavingLc(false);
    }
  };

  const handleDeleteLcOption = async (lcItemId) => {
    setSavingLc(true);
    try {
      await supabase.from('catalog_items').delete().eq('id', lcItemId);
      await onRefreshAll();
    } finally {
      setSavingLc(false);
    }
  };

  const pastMonthCompactInfo = useMemo(() => {
    const now = new Date();
    const curPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const defaultPrevPrefix = `${prevDate.getFullYear()}-${String(
      prevDate.getMonth() + 1
    ).padStart(2, '0')}`;

    const detailedPast = (meetings || []).filter(
      (m) =>
        m?.meeting_date &&
        String(m.meeting_date).slice(0, 7) < curPrefix &&
        !isCompactedSummaryMeeting(m)
    );
    const months = Array.from(
      new Set(detailedPast.map((m) => String(m.meeting_date).slice(0, 7)))
    ).sort();
    const archivedCount = (meetings || []).filter((m) => isCompactedSummaryMeeting(m)).length;
    return {
      months,
      defaultPrevPrefix,
      detailedPastCount: detailedPast.length,
      archivedCount,
    };
  }, [meetings]);

  const handleCompactPastMonths = async () => {
    if (pastMonthCompactInfo.detailedPastCount === 0) return;
    setCompactingMonth(true);
    try {
      const activePlans =
        globalPlans && globalPlans.length > 0 ? globalPlans : DEFAULT_GLOBAL_PLANS;
      for (const monthPrefix of pastMonthCompactInfo.months) {
        const { summaries, idsToDelete } = buildMonthlyCompactedRecords(
          meetings,
          activePlans,
          monthPrefix
        );
        if (summaries.length > 0 && idsToDelete.length > 0) {
          const { error: insErr } = await supabase.from('meetings').insert(summaries);
          if (!insErr) {
            await supabase.from('meetings').delete().in('id', idsToDelete);
            await supabase
              .from('photo_reports')
              .delete()
              .gte('report_date', `${monthPrefix}-01`)
              .lte('report_date', `${monthPrefix}-31`);
          }
        }
      }
      await onRefreshAll();
    } finally {
      setCompactingMonth(false);
    }
  };

  const handleDeleteMeeting = async (meetingId) => {
    if (!confirm('Удалить эту встречу?')) return;
    await supabase.from('meetings').delete().eq('id', meetingId);
    await onRefreshAll();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center sm:p-4">
      <div className="bg-[#F4F5F8] w-full max-w-3xl h-[92vh] sm:h-[85vh] rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl">
        <div className="bg-white px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-bold text-gray-900 text-base leading-tight">
                Панель администратора
              </h2>
              <p className="text-xs text-gray-500">Управление продуктами, командой и встречами</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white px-4 py-2.5 border-b border-gray-100 flex gap-2 overflow-x-auto">
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={() => setTab('catalog')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  tab === 'catalog'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Package className="w-3.5 h-3.5" /> Продукты и цены
              </button>
              <button
                type="button"
                onClick={() => setTab('plans')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  tab === 'plans'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Target className="w-3.5 h-3.5" /> Конструктор KPI и % ({plansDraft.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('achievements')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
                  tab === 'achievements'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                <Award className="w-3.5 h-3.5" /> Достижения и треки ({achievementsDraft.length})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
              tab === 'users'
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Сотрудники ({localProfiles.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('meetings')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
              tab === 'meetings'
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" /> Встречи ({meetings.length})
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {tab === 'catalog' && (
            <>
              <form
                onSubmit={handleAddCatalogItem}
                className="bg-white p-4 rounded-2xl shadow-sm space-y-3"
              >
                <div className="text-xs font-bold text-gray-700 uppercase">
                  Добавить новый продукт / услугу
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={newItemCat}
                    onChange={(e) => {
                      const nextCat = e.target.value;
                      setNewItemCat(nextCat);
                      if (nextCat === 'main') {
                        applyNewPriceMode('two');
                      } else {
                        applyNewPriceMode('one');
                      }
                    }}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium"
                  >
                    <option value="main">Основной</option>
                    <option value="cross">Кросс-карта</option>
                    <option value="service">Услуга</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Название продукта / услуги"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className={`${newItemCat === 'main' ? 'sm:col-span-3' : 'sm:col-span-2'} bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs`}
                  />
                  {newItemCat !== 'main' && (
                    <input
                      type="number"
                      placeholder="Цена ₽"
                      value={newItemPrice}
                      onChange={(e) => setNewItemPrice(e.target.value)}
                      className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                    />
                  )}
                </div>

                {newItemCat === 'main' && (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-700">
                        Количество цен в продукте (например, как в КК1 или ДК):
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => applyNewPriceMode('one')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                            newItemPriceMode === 'one' && newItemVariants.length === 1
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          1 цена (Стандарт)
                        </button>
                        <button
                          type="button"
                          onClick={() => applyNewPriceMode('two')}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                            newItemPriceMode === 'two' && newItemVariants.length === 2
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                          }`}
                        >
                          2 цены (ТР- / ТР+)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setNewItemPriceMode('custom');
                            setNewItemVariants((prev) => [
                              ...prev,
                              { label: `Вариант ${prev.length + 1}`, price: '310' },
                            ]);
                          }}
                          className="px-2.5 py-1 rounded-lg text-xs font-semibold border bg-white text-indigo-600 border-indigo-200 hover:bg-indigo-50 transition"
                        >
                          + Ещё цена
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {newItemVariants.map((v, idx) => (
                        <div key={idx} className="flex items-center gap-1.5 bg-white p-1.5 rounded-lg border border-gray-200">
                          <input
                            type="text"
                            placeholder="Вариант (ТР- / ТР+)"
                            value={v.label}
                            onChange={(e) =>
                              setNewItemVariants((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item))
                              )
                            }
                            className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs"
                          />
                          <input
                            type="number"
                            placeholder="Цена ₽"
                            value={v.price}
                            onChange={(e) =>
                              setNewItemVariants((prev) =>
                                prev.map((item, i) => (i === idx ? { ...item, price: e.target.value } : item))
                              )
                            }
                            className="w-20 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold text-right"
                          />
                          <span className="text-xs text-gray-400">₽</span>
                          {newItemVariants.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setNewItemVariants((prev) => prev.filter((_, i) => i !== idx))
                              }
                              className="p-1 text-red-500 hover:bg-red-50 rounded"
                              title="Удалить цену"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {(newItemCat === 'cross' || newItemCat === 'service') && (
                  <div className="bg-gray-50 border border-gray-200 rounded-xl p-3 space-y-2">
                    <div className="text-xs font-semibold text-gray-700">
                      К каким основным продуктам отображать для выбора новый продукт:
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {['ALL', ...mainProductNames].map((mainName) => {
                        const isAll = mainName === 'ALL';
                        const active = isAll
                          ? newItemAllowedMain.includes('ALL')
                          : newItemAllowedMain.includes('ALL') || newItemAllowedMain.includes(mainName);
                        return (
                          <button
                            key={mainName}
                            type="button"
                            onClick={() => {
                              if (isAll) {
                                setNewItemAllowedMain((prev) =>
                                  prev.includes('ALL') ? ['NONE'] : ['ALL']
                                );
                              } else {
                                setNewItemAllowedMain((prev) => {
                                  const base = prev.includes('ALL')
                                    ? [...mainProductNames]
                                    : prev.filter((x) => x !== 'ALL' && x !== 'NONE');
                                  const exists = base.includes(mainName);
                                  const next = exists
                                    ? base.filter((x) => x !== mainName)
                                    : [...base, mainName];
                                  return next.length > 0 ? next : ['NONE'];
                                });
                              }
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                              active
                                ? 'bg-indigo-600 text-white border-indigo-600'
                                : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            {active ? '✓ ' : '+ '}
                            {isAll ? 'Все основные продукты' : mainName}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-2.5 text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Добавить в каталог
                </button>
              </form>

              <div className="flex gap-2">
                {[
                  { id: 'main', label: 'Основные' },
                  { id: 'cross', label: 'Кросс-карты' },
                  { id: 'service', label: 'Услуги' },
                ].map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCatTab(c.id)}
                    className={`flex-1 py-2 rounded-xl text-xs font-semibold transition ${
                      catFilter === c.id
                        ? 'bg-white text-indigo-600 shadow-sm'
                        : 'text-gray-500 hover:bg-white/60'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {catalog
                  .filter((item) => item.category === catFilter)
                  .map((item) => {
                    const draft = draftCatalog[item.id];
                    if (!draft) return null;
                    return (
                      <div
                        key={item.id}
                        className="bg-white p-3.5 rounded-2xl shadow-sm space-y-2.5 flex flex-col justify-between"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={draft.name}
                              onChange={(e) =>
                                setDraftCatalog((prev) => ({
                                  ...prev,
                                  [item.id]: { ...prev[item.id], name: e.target.value },
                                }))
                              }
                              className="flex-1 font-semibold text-sm text-gray-900 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5"
                            />
                            <label className="flex items-center gap-1 text-xs text-gray-600 shrink-0">
                              <input
                                type="checkbox"
                                checked={draft.is_active}
                                onChange={(e) =>
                                  setDraftCatalog((prev) => ({
                                    ...prev,
                                    [item.id]: {
                                      ...prev[item.id],
                                      is_active: e.target.checked,
                                    },
                                  }))
                                }
                              />
                              Активен
                            </label>
                          </div>

                          <div className="space-y-1.5">
                            {draft.variants.map((v, idx) => (
                              <div key={idx} className="flex items-center gap-2">
                                <input
                                  type="text"
                                  value={v.label}
                                  onChange={(e) =>
                                    handleVariantChange(item.id, idx, 'label', e.target.value)
                                  }
                                  className="flex-1 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs"
                                />
                                <input
                                  type="number"
                                  value={v.price}
                                  onChange={(e) =>
                                    handleVariantChange(item.id, idx, 'price', e.target.value)
                                  }
                                  className="w-24 bg-gray-50 border border-gray-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-right"
                                />
                                <span className="text-xs text-gray-400">₽</span>
                                {item.category === 'main' && draft.variants.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveDraftVariant(item.id, idx)}
                                    className="p-1 text-red-500 hover:bg-red-50 rounded"
                                    title="Удалить цену"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            ))}
                            {item.category === 'main' && (
                              <button
                                type="button"
                                onClick={() => handleAddDraftVariant(item.id)}
                                className="text-[11px] font-semibold text-indigo-600 hover:text-indigo-700 flex items-center gap-1 pt-0.5"
                              >
                                <Plus className="w-3 h-3" /> Добавить ещё цену
                              </button>
                            )}
                          </div>
                        </div>

                        {(item.category === 'cross' || item.category === 'service') && (
                          <div className="pt-2.5 border-t border-gray-100 space-y-1.5">
                            <div className="text-[10px] font-bold text-gray-500 uppercase">
                              К каким основным продуктам отображать для выбора:
                            </div>
                            <div className="flex flex-wrap gap-1.5">
                              {['ALL', ...mainProductNames].map((mainName) => {
                                const isAll = mainName === 'ALL';
                                const list = Array.isArray(draft.allowed_for_main)
                                  ? draft.allowed_for_main
                                  : [];
                                const active = isAll
                                  ? list.includes('ALL')
                                  : list.includes('ALL') || list.includes(mainName);
                                return (
                                  <button
                                    key={mainName}
                                    type="button"
                                    onClick={() => handleToggleDraftAllowedMain(item.id, mainName)}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                      active
                                        ? 'bg-indigo-600 text-white border-indigo-600'
                                        : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                    }`}
                                  >
                                    {active ? '✓ ' : '+ '}
                                    {isAll ? 'Все основные' : mainName}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        )}

                        <button
                          onClick={() => handleSaveCatalogItem(item.id)}
                          disabled={savingId === item.id}
                          className="w-full py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition"
                        >
                          <Save className="w-3.5 h-3.5" />
                          {savingId === item.id ? 'Сохранение...' : 'Сохранить изменения'}
                        </button>
                      </div>
                    );
                  })}
              </div>
            </>
          )}

          {tab === 'plans' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-gray-900">
                    Конструктор показателей и процентов (KPI)
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    Настройте, какой целевой продукт считать, от каких базовых продуктов считать % и какой план выставить в дашборде и рейтинге
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddPlanRow}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Добавить показатель
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllPlans}
                    disabled={savingPlans}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingPlans ? 'Сохранение...' : 'Сохранить все планы'}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {plansDraft.map((pl) => (
                  <div
                    key={pl.id}
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 flex-1">
                        <div className="sm:col-span-2">
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Название показателя в дашборде
                          </div>
                          <input
                            type="text"
                            value={pl.title || ''}
                            onChange={(e) => handlePlanFieldChange(pl.id, 'title', e.target.value)}
                            placeholder="Напр.: % Смарт к ДК"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-900"
                          />
                        </div>

                        <div>
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Целевой продукт (числитель)
                          </div>
                          <input
                            type="text"
                            list={`prod-list-${pl.id}`}
                            value={pl.target_product || ''}
                            onChange={(e) =>
                              handlePlanFieldChange(pl.id, 'target_product', e.target.value)
                            }
                            placeholder="Продукт или услуга"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800"
                          />
                          <datalist id={`prod-list-${pl.id}`}>
                            {allProductNames.map((n) => (
                              <option key={n} value={n} />
                            ))}
                          </datalist>
                        </div>

                        <div>
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Вариант (необяз.)
                          </div>
                          <input
                            type="text"
                            value={pl.target_variant || ''}
                            onChange={(e) =>
                              handlePlanFieldChange(pl.id, 'target_variant', e.target.value)
                            }
                            placeholder="Все (или ТР+)"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs text-gray-700"
                          />
                        </div>

                        <div className="grid grid-cols-2 gap-1.5">
                          <div>
                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                              Тип
                            </div>
                            <select
                              value={pl.type || 'percent'}
                              onChange={(e) => handlePlanFieldChange(pl.id, 'type', e.target.value)}
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2 py-2 text-xs font-bold text-indigo-700"
                            >
                              <option value="percent">% Конверсия</option>
                              <option value="count">Шт. (кол-во)</option>
                            </select>
                          </div>
                          <div>
                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                              План ({pl.type === 'count' ? 'шт' : '%'})
                            </div>
                            <input
                              type="number"
                              value={pl.target_value ?? 0}
                              onChange={(e) =>
                                handlePlanFieldChange(pl.id, 'target_value', Number(e.target.value))
                              }
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-extrabold text-gray-900"
                            />
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeletePlanRow(pl.id)}
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition shrink-0 mt-4"
                        title="Удалить показатель"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {pl.type !== 'count' && (
                      <>
                      <div className="pt-2 border-t border-gray-100 space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold text-gray-600">
                            База для расчёта (в каких продуктах искать):
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {allProductNames.map((prodName) => {
                            const active = (pl.base_products || []).includes(prodName);
                            return (
                              <button
                                key={prodName}
                                type="button"
                                onClick={() => handleToggleBaseProduct(pl.id, prodName)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                  active
                                    ? 'bg-indigo-600 text-white border-indigo-600 shadow-xs'
                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                }`}
                              >
                                {active ? '✓ ' : '+ '}
                                {prodName}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-100 space-y-2">
                        <div className="text-[11px] font-bold text-gray-600">
                          Привязка к основным продуктам (где показывать этот KPI):
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {['ALL', ...mainProductNames].map((mainName) => {
                            const isAll = mainName === 'ALL';
                            const active = isAll
                              ? (pl.allowed_for_main || []).includes('ALL')
                              : (pl.allowed_for_main || []).includes(mainName);
                            return (
                              <button
                                key={mainName}
                                type="button"
                                onClick={() => handleToggleDraftAllowedMain(pl.id, mainName)}
                                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                                  active
                                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                                    : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                                }`}
                              >
                                {active ? '✓ ' : '+ '}
                                {isAll ? 'Все продукты' : mainName}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      </>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'achievements' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-bold text-sm text-gray-900">
                    Конструктор достижений и треков (ачивок)
                  </div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    Настройте карточки в блоке «Достижения и треки»: какой показатель или продукт брать и сколько нужно набрать для каждого уровня награды
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleAddAchievementTrack}
                    className="px-3.5 py-2 rounded-xl bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-xs font-bold flex items-center gap-1.5 transition"
                  >
                    <Plus className="w-3.5 h-3.5" /> Добавить достижение
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAllAchievements}
                    disabled={savingAchievements}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm transition"
                  >
                    <Save className="w-3.5 h-3.5" />
                    {savingAchievements ? 'Сохранение...' : 'Сохранить достижения'}
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {achievementsDraft.map((tr) => (
                  <div
                    key={tr.id}
                    className="bg-white p-4 rounded-2xl shadow-sm border border-gray-100 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="grid grid-cols-1 sm:grid-cols-6 gap-2.5 flex-1">
                        <div>
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Иконка (эмодзи)
                          </div>
                          <input
                            type="text"
                            value={tr.icon || ''}
                            onChange={(e) => handleAchFieldChange(tr.id, 'icon', e.target.value)}
                            placeholder="🏅"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-base text-center font-bold"
                          />
                        </div>

                        <div className="sm:col-span-2">
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Название трека (вверху карточки)
                          </div>
                          <input
                            type="text"
                            value={tr.title || ''}
                            onChange={(e) => handleAchFieldChange(tr.id, 'title', e.target.value)}
                            placeholder="Напр.: Брокерские счета"
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-bold text-gray-900"
                          />
                        </div>

                        <div className={tr.stat === 'product' ? 'sm:col-span-1' : 'sm:col-span-3'}>
                          <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                            Какой показатель считать
                          </div>
                          <select
                            value={tr.stat || 'product'}
                            onChange={(e) => handleAchFieldChange(tr.id, 'stat', e.target.value)}
                            className="w-full bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 text-xs font-semibold text-indigo-700"
                          >
                            {ACHIEVEMENT_STAT_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        {tr.stat === 'product' && (
                          <div className="sm:col-span-2">
                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">
                              Продукт / услуга из каталога
                            </div>
                            <input
                              type="text"
                              list={`ach-prod-list-${tr.id}`}
                              value={tr.target_product || ''}
                              onChange={(e) =>
                                handleAchFieldChange(tr.id, 'target_product', e.target.value)
                              }
                              placeholder="Выберите или введите название"
                              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold text-gray-800"
                            />
                            <datalist id={`ach-prod-list-${tr.id}`}>
                              {allProductNames.map((n) => (
                                <option key={n} value={n} />
                              ))}
                            </datalist>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDeleteAchievementTrack(tr.id)}
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 transition shrink-0 mt-4"
                        title="Удалить трек достижения"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="pt-2.5 border-t border-gray-100 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-bold text-gray-600">
                          Уровни ачивки (название звания и сколько нужно набрать):
                        </span>
                        <button
                          type="button"
                          onClick={() => handleAddAchLevel(tr.id)}
                          className="px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 text-[11px] font-bold flex items-center gap-1 transition"
                        >
                          <Plus className="w-3 h-3" /> Добавить уровень
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(tr.levels || []).map((lvl, lIdx) => (
                          <div
                            key={lvl.id || lIdx}
                            className="bg-gray-50 border border-gray-200 rounded-xl p-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-extrabold text-indigo-600 uppercase">
                                Уровень {lIdx + 1}
                              </span>
                              {(tr.levels || []).length > 1 && (
                                <button
                                  type="button"
                                  onClick={() => handleRemoveAchLevel(tr.id, lIdx)}
                                  className="text-gray-400 hover:text-red-600 transition"
                                  title="Удалить уровень"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                            <div>
                              <div className="text-[10px] text-gray-400 font-semibold mb-0.5">
                                Звание (название ачивки)
                              </div>
                              <input
                                type="text"
                                value={lvl.name || ''}
                                onChange={(e) =>
                                  handleAchLevelChange(tr.id, lIdx, 'name', e.target.value)
                                }
                                placeholder="Напр.: Брокер"
                                className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-bold text-gray-900"
                              />
                            </div>
                            <div>
                              <div className="text-[10px] text-gray-400 font-semibold mb-0.5">
                                Сколько нужно набрать
                              </div>
                              <input
                                type="number"
                                min="1"
                                value={lvl.target ?? 1}
                                onChange={(e) =>
                                  handleAchLevelChange(tr.id, lIdx, 'target', e.target.value)
                                }
                                className="w-full bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 text-xs font-extrabold text-indigo-700"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          
          {tab === 'users' && (
            <div className="space-y-4">
              {isAdmin && (
                <div className="bg-white p-4 rounded-2xl shadow-sm border border-indigo-100 space-y-3">
                  <div>
                    <div className="font-bold text-sm text-gray-900">
                      Справочник ЛЦ (логистических центров)
                    </div>
                    <div className="text-xs text-gray-500 mt-0.5">
                      Добавьте названия ЛЦ, которые будут доступны для выбора сотрудникам и в фильтрах дашборда
                    </div>
                  </div>
                  <form onSubmit={handleAddLcOption} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={newLcInput}
                      onChange={(e) => setNewLcInput(e.target.value)}
                      placeholder="Название нового ЛЦ..."
                      className="flex-1 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-semibold"
                    />
                    <button
                      type="submit"
                      disabled={savingLc || !newLcInput.trim()}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold flex items-center gap-1.5 transition shrink-0"
                    >
                      <Plus className="w-3.5 h-3.5" /> Добавить ЛЦ
                    </button>
                  </form>
                  {lcItems.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {lcItems.map((lcItem) => (
                        <span
                          key={lcItem.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 text-xs font-bold"
                        >
                          <span>{lcItem.name}</span>
                          <button
                            type="button"
                            disabled={savingLc}
                            onClick={() => handleDeleteLcOption(lcItem.id)}
                            className="text-indigo-400 hover:text-red-600 transition"
                            title="Удалить ЛЦ из списка"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div className="text-xs text-gray-400">
                      Список ЛЦ пока пуст — добавьте первый ЛЦ выше.
                    </div>
                  )}
                </div>
              )}

              {localProfiles.map((u) => {
                const roleNorm = normalizeRole(u.role);
                const isManagement = roleNorm === 'admin' || roleNorm === 'rn';
                const verifiedVal =
                  typeof u.is_verified === 'boolean'
                    ? u.is_verified
                    : u.disabled === true
                    ? false
                    : true;
                return (
                  <div
                    key={u.id}
                    className={`bg-white p-4 rounded-2xl shadow-sm border space-y-3 ${
                      verifiedVal === false ? 'border-red-200 bg-red-50/20' : 'border-gray-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-gray-900 truncate">{u.full_name}</div>
                        <div className="text-[11px] font-semibold mt-0.5">
                          {verifiedVal ? (
                            <span className="text-emerald-600">✓ Доступ к сайту открыт</span>
                          ) : (
                            <span className="text-red-600">✕ Доступ к сайту ограничен</span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] font-bold text-gray-500 mr-1">Верификация:</span>
                        <button
                          type="button"
                          disabled={savingId === u.id}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleUpdateUser(u.id, { is_verified: true, disabled: false });
                          }}
                          className={`text-xs font-bold px-3 py-1 rounded-full transition ${
                            verifiedVal === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-600 hover:bg-emerald-50 hover:text-emerald-700'
                          }`}
                        >
                          Да
                        </button>
                        <button
                          type="button"
                          disabled={savingId === u.id}
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            handleUpdateUser(u.id, { is_verified: false, disabled: true });
                          }}
                          className={`text-xs font-bold px-3 py-1 rounded-full transition ${
                            verifiedVal === false
                              ? 'bg-red-600 text-white shadow-xs'
                              : 'bg-gray-100 text-gray-600 hover:bg-red-50 hover:text-red-700'
                          }`}
                        >
                          Нет
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <div>
                        <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Роль</div>
                        <select
                          value={roleNorm}
                          onChange={(e) => {
                            const nextRole = e.target.value;
                            if (!isAdmin && (nextRole === 'admin' || nextRole === 'rn')) return;
                            handleUpdateUser(u.id, { role: nextRole });
                          }}
                          className="w-full text-xs bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 font-semibold"
                        >
                          {Object.entries(ROLES)
                            .filter(([key]) => isAdmin || key === 'nadomnik' || key === 'outsource' || key === roleNorm)
                            .map(([key, val]) => (
                              <option key={key} value={key}>
                                {val.label}
                              </option>
                            ))}
                        </select>
                      </div>

                      {!isManagement && (
                        <>
                          <div>
                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">ЛЦ</div>
                            <select
                              value={u.lc_name || ''}
                              onChange={(e) => handleUpdateUser(u.id, { lc_name: e.target.value })}
                              className="w-full text-xs bg-gray-50 border border-gray-200 text-gray-800 rounded-xl px-2.5 py-2 font-semibold"
                            >
                              <option value="">-- Выберите ЛЦ --</option>
                              {availableLcNames.map((lc) => (
                                <option key={lc} value={lc}>
                                  {lc}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div className="sm:col-span-2">
                            <div className="text-[10px] font-bold text-gray-400 uppercase mb-1">Руководитель направления (РН)</div>
                            <select
                              value={u.rn_id || ''}
                              onChange={(e) => {
                                const rnId = e.target.value;
                                const rnUser = localProfiles.find((p) => p.id === rnId);
                                handleUpdateUser(u.id, {
                                  rn_id: rnId || null,
                                  teamlead_name: rnUser ? rnUser.full_name : '',
                                });
                              }}
                              className="w-full text-xs bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-2 font-semibold"
                            >
                              <option value="">-- Выберите РН --</option>
                              {localProfiles
                                .filter((p) => normalizeRole(p.role) === 'rn')
                                .map((p) => (
                                  <option key={p.id} value={p.id}>
                                    {p.full_name}
                                  </option>
                                ))}
                            </select>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {tab === 'meetings' && (
            <div className="space-y-4">
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-indigo-100 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-bold text-sm text-gray-900">
                    Архивация прошлых месяцев (оптимизация базы данных)
                  </div>
                  <div className="text-xs text-gray-500">
                    Детальные встречи за прошлые месяцы сворачиваются в компактную сводку дашборда (автоматически с 5-го числа каждого месяца или вручную).
                  </div>
                  <div className="text-[11px] font-semibold text-indigo-600 pt-0.5">
                    Детальных записей за прошлые месяцы: {pastMonthCompactInfo.detailedPastCount} шт. · Сводных строк архива в базе: {pastMonthCompactInfo.archivedCount} шт.
                  </div>
                </div>
                <button
                  type="button"
                  disabled={compactingMonth || pastMonthCompactInfo.detailedPastCount === 0}
                  onClick={handleCompactPastMonths}
                  className={`px-4 py-2.5 rounded-xl text-xs font-bold transition shrink-0 ${
                    pastMonthCompactInfo.detailedPastCount === 0
                      ? 'bg-gray-100 text-gray-400 cursor-not-allowed'
                      : 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm'
                  }`}
                >
                  {compactingMonth
                    ? 'Свёртка в архив...'
                    : pastMonthCompactInfo.detailedPastCount === 0
                    ? 'Прошлые месяцы уже свёрнуты'
                    : `Свернуть прошлые месяцы (${pastMonthCompactInfo.detailedPastCount} встр.)`}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {meetings.map((m) => {
                  const author = localProfiles.find((p) => p.id === m.user_id);
                  const isArchiveRow = isCompactedSummaryMeeting(m);
                  return (
                    <div
                      key={m.id}
                      className="bg-white p-3.5 rounded-2xl shadow-sm flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="text-xs text-gray-500">
                          {author?.full_name || 'Сотрудник'} · {m.meeting_date}
                          {isArchiveRow ? ' · АРХИВ МЕСЯЦА' : ''}
                        </div>
                        <div className="font-bold text-sm text-gray-900 truncate">
                          {m.main_product?.name} (
                          {isArchiveRow
                            ? `${m.main_product?.meetings_cnt || 0} встреч`
                            : m.main_product?.variant}
                          ) — <span className="text-emerald-600">{m.total_amount} ₽</span>
                        </div>
                        {m.cross_products?.length > 0 && (
                          <div className="text-xs text-gray-500 truncate">
                            Кросс: {m.cross_products.map((c) => c.name).join(', ')}
                          </div>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteMeeting(m.id)}
                        className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 shrink-0 transition"
                        title="Удалить запись"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}


        </div>
      </div>
    </div>
  );
}
