'use client';

import { useState } from 'react';
import { X, Plus, Trash2, Save, Shield, Package, Users, Calendar } from 'lucide-react';
import { supabase } from '@/lib/supabase';

export default function AdminModal({
  onClose,
  catalog,
  profiles,
  meetings,
  onRefreshAll,
}) {
  const [tab, setTab] = useState('catalog');
  const [catFilter, setCatFilter] = useState('main');
  const [savingId, setSavingId] = useState(null);

  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState('main');
  const [newItemPrice, setNewItemPrice] = useState('270');

  const [draftCatalog, setDraftCatalog] = useState(() =>
    catalog.reduce((acc, item) => {
      acc[item.id] = {
        name: item.name,
        variants: JSON.parse(JSON.stringify(item.variants || [])),
        is_active: item.is_active,
        show_cross: item.show_cross,
        show_services: item.show_services,
        show_mp: item.show_mp,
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
      })
      .eq('id', itemId);
    setSavingId(null);
    await onRefreshAll();
  };

  const handleAddCatalogItem = async (e) => {
    e.preventDefault();
    if (!newItemName.trim()) return;
    await supabase.from('catalog_items').insert({
      category: newItemCat,
      name: newItemName.trim(),
      variants: [{ label: 'Стандарт', price: Number(newItemPrice) || 0 }],
      allowed_for_main: newItemCat === 'main' ? [] : ['ALL'],
      focus_for_main: [],
      sort_order: 99,
    });
    setNewItemName('');
    setNewItemPrice('270');
    await onRefreshAll();
  };

  const handleUpdateUser = async (userId, updates) => {
    setSavingId(userId);
    await supabase.from('profiles').update(updates).eq('id', userId);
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
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="bg-white px-4 py-2.5 border-b border-gray-100 flex gap-2 overflow-x-auto">
          <button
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
            onClick={() => setTab('users')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition ${
              tab === 'users'
                ? 'bg-indigo-600 text-white'
                : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Сотрудники ({profiles.length})
          </button>
          <button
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
                    onChange={(e) => setNewItemCat(e.target.value)}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs font-medium"
                  >
                    <option value="main">Основной</option>
                    <option value="cross">Кросс-карта</option>
                    <option value="service">Услуга</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Название"
                    value={newItemName}
                    onChange={(e) => setNewItemName(e.target.value)}
                    className="sm:col-span-2 bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Цена ₽"
                    value={newItemPrice}
                    onChange={(e) => setNewItemPrice(e.target.value)}
                    className="bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                  />
                </div>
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
                    onClick={() => setCatFilter(c.id)}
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
                              </div>
                            ))}
                          </div>
                        </div>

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

          {tab === 'users' && (
            <div className="space-y-4">
              <form
                onSubmit={handlePublishPost}
                className="bg-white p-4 rounded-2xl shadow-sm space-y-2.5"
              >
                <div className="text-xs font-bold text-gray-700 uppercase">
                  Опубликовать пост в «Канал команды»
                </div>
                <input
                  type="text"
                  placeholder="Заголовок объявления"
                  value={postTitle}
                  onChange={(e) => setPostTitle(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <textarea
                  rows={2}
                  placeholder="Текст поста или итоги дня..."
                  value={postBody}
                  onChange={(e) => setPostBody(e.target.value)}
                  className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="w-full bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl py-2.5 text-xs font-semibold transition"
                >
                  Опубликовать в Инфо
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {profiles.map((u) => (
                  <div
                    key={u.id}
                    className="bg-white p-4 rounded-2xl shadow-sm space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-sm text-gray-900 truncate">
                          {u.full_name}
                        </div>
                        <div className="text-xs text-gray-500 truncate">{u.email}</div>
                      </div>
                      <select
                        value={u.role === 'employee' ? 'agent' : u.role === 'teamlead' ? 'team_lead' : (u.role || 'agent')}
                        onChange={(e) =>
                          handleUpdateUser(u.id, {
                            role: e.target.value,
                            position_title:
                              e.target.value === 'admin'
                                ? 'Администратор'
                                : e.target.value === 'team_lead'
                                ? 'Тимлид'
                                : e.target.value === 'srkp'
                                ? 'СРКП'
                                : e.target.value === 'outsource'
                                ? 'Аутсорс'
                                : 'Специалист',
                          })
                        }
                        className="bg-indigo-50 text-indigo-700 font-semibold text-xs rounded-xl px-2.5 py-1.5 shrink-0"
                      >
                        <option value="agent">Сотрудник</option>
                        <option value="outsource">Аутсорс</option>
                        <option value="team_lead">Тимлид</option>
                        <option value="srkp">СРКП</option>
                        <option value="admin">Админ</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        defaultValue={u.lc_name}
                        onBlur={(e) =>
                          handleUpdateUser(u.id, { lc_name: e.target.value })
                        }
                        placeholder="Локация ЛЦ"
                        className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        defaultValue={u.position_title}
                        onBlur={(e) =>
                          handleUpdateUser(u.id, { position_title: e.target.value })
                        }
                        placeholder="Должность"
                        className="bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs"
                      />
                      <input
                        type="text"
                        defaultValue={u.teamlead_name || ''}
                        onBlur={(e) => handleUpdateUser(u.id, { teamlead_name: e.target.value })}
                        placeholder="Тимлид (например, Бегишев Г.)"
                        className="col-span-2 bg-gray-50 border border-gray-200 rounded-xl px-2.5 py-1.5 text-xs"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'meetings' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {meetings.map((m) => {
                const author = profiles.find((p) => p.id === m.user_id);
                return (
                  <div
                    key={m.id}
                    className="bg-white p-3.5 rounded-2xl shadow-sm flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs text-gray-500">
                        {author?.full_name || 'Сотрудник'} · {m.meeting_date}
                      </div>
                      <div className="font-bold text-sm text-gray-900 truncate">
                        {m.main_product?.name} ({m.main_product?.variant}) —{' '}
                        <span className="text-emerald-600">{m.total_amount} ₽</span>
                      </div>
                      {m.cross_products?.length > 0 && (
                        <div className="text-xs text-gray-500 truncate">
                          Кросс: {m.cross_products.map((c) => c.name).join(', ')}
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleDeleteMeeting(m.id)}
                      className="p-2 rounded-xl bg-red-50 hover:bg-red-100 text-red-600 shrink-0 transition"
                      title="Удалить встречу"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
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

