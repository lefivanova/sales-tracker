'use client';

import { useState } from 'react';
import { X, Plus, Trash2, Save, Shield, Package, Users, Calendar, Target, CheckCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { DEFAULT_GLOBAL_PLANS, ROLES, COMPANIES, getRoleLabel, normalizeRole } from '@/lib/trackerConfig';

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

  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState('main');
  const [newItemPrice, setNewItemPrice] = useState('270');
  const [newItemPriceMode, setNewItemPriceMode] = useState('two'); // 'one' | 'two' | 'custom'
  const [newItemVariants, setNewItemVariants] = useState([
    { label: 'БТР', price: '160' },
    { label: 'ТР+', price: '310' },
  ]);
  const [newItemAllowedMain, setNewItemAllowedMain] = useState(['ALL']);
  const [newItemShowCross, setNewItemShowCross] = useState(true);
  const [newItemShowServices, setNewItemShowServices] = useState(true);
  const [newItemShowMp, setNewItemShowMp] = useState(true);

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

  const handleToggleNewAllowedMain = (mainName) => {
    setNewItemAllowedMain((prev) => {
      const withoutSpecial = prev.filter((x) => x !== 'ALL' && x !== 'NONE');
      const exists = withoutSpecial.includes(mainName);
      const next = exists
        ? withoutSpecial.filter((x) => x !== mainName)
        : [...withoutSpecial, mainName];
      return next.length > 0 ? next : ['NONE'];
    });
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
      ...catalog.map((c) => c.name),
      'ДК', 'ДК 14-17', 'ДК Нерезидент', 'ДК Only', 'Х5', 'Х5 Нерезидент',
      'КК1', 'КК2', 'RE', 'Семейный', 'СИМ', 'Кредитный лимит', 'Кросс СИМ',
      'БС (покупка акций от 1000р)', 'Смарт (30+30)', 'Финансовая защита', 'VOC',
    ])
  ).filter(Boolean);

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

  const [postTitle, setPostTitle] = useState('');
  const [postBody, setPostBody] = useState('');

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
        show_cross: newItemCat === 'main' ? newItemShowCross : false,
        show_services: newItemCat === 'main' ? newItemShowServices : false,
        show_mp: newItemCat === 'main' ? newItemShowMp : false,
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
    console.log("Updating user:", userId, updates);
    setSavingId(userId);
    const { error } = await supabase.from('profiles').update(updates).eq('id', userId);
    if (error) console.error("Update error:", error);
    setSavingId(null);
    await onRefreshAll();
  };


  const handleDeleteMeeting = async (meetingId) => {
    if (!confirm('Удалить эту встречу?')) return;
    await supabase.from('meetings').delete().eq('id', meetingId);
    await onRefreshAll();
  };

  const handlePublishPost = async (e) => {
    e.preventDefault();
    if (!postTitle.trim() || !postBody.trim()) return;
    await supabase.from('posts').insert({
      channel: 'Канал команды',
      title: postTitle.trim(),
      body: postBody.trim(),
    });
    setPostTitle('');
    setPostBody('');
    alert('Пост опубликован в канале команды!');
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
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleUpdateUser(u.id, { is_verified: true }); }}
                          className={`text-[10px] font-bold px-2 py-1 rounded-full transition ${u.is_verified === true ? 'bg-emerald-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                          Да
                        </button>
                        <button 
                          onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleUpdateUser(u.id, { is_verified: false }); }}
                          className={`text-[10px] font-bold px-2 py-1 rounded-full transition ${u.is_verified === false ? 'bg-red-600 text-white' : 'bg-gray-100 text-gray-600'}`}
                        >
                          Нет
                        </button>

                      </div>
                    </div>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <select value={roleNorm} onChange={(e) => handleUpdateUser(u.id, { role: e.target.value })} className="text-xs bg-gray-50 border rounded-lg px-2 py-1.5 font-semibold">
                        {Object.entries(ROLES).map(([key, val]) => <option key={key} value={key}>{val.label}</option>)}
                      </select>
                      
                      {!isManagement && (
                        <>
                          <select value={u.company || ''} onChange={(e) => handleUpdateUser(u.id, { company: e.target.value })} className={`text-xs border rounded-lg px-2 py-1.5 ${!u.company ? 'bg-red-50 border-red-300' : 'bg-gray-50'}`}>
                            <option value="" disabled>-- Компания --</option>
                            {COMPANIES.map(c => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <select value={u.rn_id || ''} onChange={(e) => handleUpdateUser(u.id, { rn_id: e.target.value })} className="text-xs bg-gray-50 border rounded-lg px-2 py-1.5 col-span-2">
                            <option value="">РН не назначен</option>
                            {profiles.filter(p => normalizeRole(p.role) === 'rn').map(p => <option key={p.id} value={p.id}>{p.full_name}</option>)}
                          </select>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}


        </div>
      </div>
    </div>
  );
}
