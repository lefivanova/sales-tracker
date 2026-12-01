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

  // Форма нового элемента каталога
  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState('main');
  const [newItemPrice, setNewItemPrice] = useState('270');

  // Локальные правки цен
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

  // Пост в канал команды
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
        {/* Шапка админки */}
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
            className="w-8 h-8 rounded-full bg-gray-