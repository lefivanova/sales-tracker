export const ROLES = {
  admin: { label: 'Админ', color: '#ef4444' },
  rn: { label: 'РН', color: '#f59e0b' },
  nadomnik: { label: 'Надомник', color: '#6366f1' },
  outsource: { label: 'Аутсорс', color: '#64748b' },
};

export const COMPANIES = [
  'Альфа Банк',
  'Экскурс',
  'Ефин',
  'ВС-Экспресс',
  'Файндер',
  'Фабрика',
  'Финагент',
  'ФПС',
];

export function normalizeRole(role = '') {
  const r = String(role || '').toLowerCase();
  if (r === 'admin') return 'admin';
  if (r === 'rn' || r === 'team_lead' || r === 'teamlead' || r === 'srkp') return 'rn';
  if (r === 'outsource') return 'outsource';
  return 'nadomnik';
}

export function getRoleLabel(role = '') {
  const norm = normalizeRole(role);
  if (norm === 'admin') return 'Админ';
  if (norm === 'rn') return 'РН';
  if (norm === 'outsource') return 'Аутсорс';
  return 'Надомник';
}

export function isComboTriggerCrossProduct(item) {
  if (!item) return false;
  if (Number(item.external_id) === 204) return true;
  const norm = String(item.name || '').trim().toLowerCase();
  return (
    norm.includes('кредитный лимит') ||
    norm.includes('кросс cc') ||
    norm.includes('кросс сс')
  );
}

export function formatMeetingReportText(m, isOutsource = false) {
  if (!m) return '';
  const mainName = m.main_product?.name || '';
  const mainVar = m.main_product?.variant || '';
  const mainLine =
    mainVar && mainVar !== 'Стандарт' ? `${mainName} ${mainVar}` : mainName;

  const lines = [mainLine];

  const crossList = Array.isArray(m.cross_products) ? m.cross_products : [];
  const srvList = Array.isArray(m.services) ? m.services : [];

  for (const c of crossList) {
    if (c?.name) lines.push(`${c.name} ✅`);
  }

  let hasVocService = false;
  for (const s of srvList) {
    if (!s?.name) continue;
    const normName = String(s.name).trim().toUpperCase();
    if (normName === 'VOC' || normName.includes('VOC')) {
      hasVocService = true;
    } else {
      lines.push(`${s.name} ✅`);
    }
  }

  lines.push(`VOC на встрече: ${hasVocService ? '✅' : '❌'}`);

  if (m.mp_platform || m.mp_installed !== null) {
    const plat = m.mp_platform || 'Android';
    lines.push(`${plat}: ${m.mp_installed ? '✅' : '❌'}`);
  }

  if (m.combo_approved !== null && m.combo_approved !== undefined) {
    lines.push(`Комбо: ${m.combo_approved ? 'Одобрили ✅' : 'Не одобрили ❌'}`);
  }
  lines.push(`Пенсионер: ${m.is_pensioner ? 'Да ✅' : 'Нет ❌'}`);

  if (!isOutsource) {
    lines.push(`Итоговая сумма: ${Number(m.total_amount || 0)}`);
  }

  return lines.join('\n');
}

export const REACTION_EMOJIS = ['🔥', '👏', '💪', '🚀', '🎯', '💎', '👑', '❤️'];

export const DEFAULT_GLOBAL_PLANS = [
  {
    id: 'plan_kl',
    title: 'Кредитный лимит',
    target_product: 'Кредитный лимит',
    target_variant: '',
    type: 'percent',
    target_value: 15,
    weight: 1,
    base_products: ['ДК', 'Х5', 'ДК Only'],
  },
  {
    id: 'plan_kl_tr',
    title: '% Транзакции КЛ',
    target_product: 'Кредитный лимит',
    target_variant: 'ТР+',
    type: 'percent',
    target_value: 75,
    weight: 1,
    base_products: ['Кредитный лимит'],
  },
  {
    id: 'plan_bs',
    title: 'БС (покупка акций от 1000р)',
    target_product: 'БС (покупка акций от 1000р)',
    target_variant: '',
    type: 'percent',
    target_value: 15,
    weight: 1,
    base_products: ['ДК', 'ДК 14-17', 'ДК Only', 'Х5', 'КК1', 'КК2', 'RE', 'Семейный', 'СИМ'],
  },
  {
    id: 'plan_sim',
    title: 'Кросс СИМ',
    target_product: 'Кросс СИМ',
    target_variant: '',
    type: 'percent',
    target_value: 5,
    weight: 1,
    base_products: ['ДК', 'ДК 14-17', 'ДК Only', 'Х5', 'КК1', 'КК2', 'RE', 'Семейный', 'СИМ'],
  },
  {
    id: 'plan_smart',
    title: '% Смарт к ДК',
    target_product: 'Смарт (30+30)',
    target_variant: '',
    type: 'percent',
    target_value: 78,
    weight: 1,
    base_products: ['ДК'],
  },
  {
    id: 'plan_dk_tr',
    title: '% Транзакция ДК',
    target_product: 'ДК',
    target_variant: 'ТР+',
    type: 'percent',
    target_value: 95,
    weight: 1,
    base_products: ['ДК', 'ДК 14-17', 'ДК Only'],
  },
  {
    id: 'plan_kk1_tr',
    title: '% Транзакция КК1',
    target_product: 'КК1',
    target_variant: 'ТР+',
    type: 'percent',
    target_value: 95,
    weight: 1,
    base_products: ['КК1'],
  },
  {
    id: 'plan_ppi',
    title: '% PPI КК1/2',
    target_product: 'Финансовая защита',
    target_variant: '',
    type: 'percent',
    target_value: 93,
    weight: 1,
    base_products: ['КК1', 'КК2'],
  },
  {
    id: 'plan_voc',
    title: '% VOC',
    target_product: 'VOC',
    target_variant: '',
    type: 'percent',
    target_value: 85,
    weight: 1,
    base_products: ['ДК', 'ДК 14-17', 'ДК Нерезидент', 'ДК Only', 'Х5', 'Х5 Нерезидент', 'КК1', 'КК2', 'СИМ'],
  },
];

export function evaluatePlanForMeetings(meetings, plan) {
  const targetRaw = String(plan.target_product || '');
  const targets = targetRaw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const targetVar = String(plan.target_variant || '').trim().toLowerCase();
  const baseList = Array.isArray(plan.base_products)
    ? plan.base_products.map((s) => String(s).trim().toLowerCase()).filter(Boolean)
    : [];

  let fact = 0;
  let base = 0;

  for (const m of meetings || []) {
    const items = [];
    if (m.main_product?.name) {
      items.push({
        name: String(m.main_product.name).toLowerCase(),
        variant: String(m.main_product.variant || '').toLowerCase(),
      });
    }
    for (const c of m.cross_products || []) {
      if (c?.name) {
        items.push({
          name: String(c.name).toLowerCase(),
          variant: String(c.variant || '').toLowerCase(),
        });
      }
    }
    for (const s of m.services || []) {
      if (s?.name) {
        items.push({
          name: String(s.name).toLowerCase(),
          variant: String(s.variant || '').toLowerCase(),
        });
      }
    }

    const matchedTarget =
      targets.length > 0 &&
      items.some((it) => {
        const nameOk = targets.some((t) => it.name === t || it.name.includes(t) || t.includes(it.name));
        const varOk = !targetVar || it.variant === targetVar || it.variant.includes(targetVar);
        return nameOk && varOk;
      });
    if (matchedTarget) fact += 1;

    if (plan.type !== 'count') {
      const matchedBase =
        baseList.length === 0
          ? true
          : items.some((it) =>
              baseList.some((b) => it.name === b || it.name.includes(b) || b.includes(it.name))
            );
      if (matchedBase) base += 1;
    }
  }

  const pct =
    plan.type === 'count'
      ? Number(plan.target_value) > 0
        ? Math.round((fact / Number(plan.target_value)) * 100)
        : 0
      : base > 0
      ? Math.round((fact / base) * 100)
      : 0;

  return { fact, base, pct };
}

export const ACHIEVEMENT_TRACKS = [
  {
    id: 'broker',
    kind: 'product',
    title: 'Брокерские счета',
    unit: 'БС',
    stat: 'brokerCount',
    icon: '🏦',
    levels: [
      { id: 'broker_10', name: 'Брокер', target: 10, icon: '🏦' },
      { id: 'broker_25', name: 'Старший брокер', target: 25, icon: '🏦' },
      { id: 'broker_45', name: 'Мастер БС', target: 45, icon: '🏦' },
    ],
  },
  {
    id: 'credit',
    kind: 'product',
    title: 'Кредитные лимиты',
    unit: 'КЛ',
    stat: 'creditLimitCount',
    icon: '💳',
    levels: [
      { id: 'credit_10', name: 'Лимит', target: 10, icon: '💳' },
      { id: 'credit_25', name: 'Лимит-про', target: 25, icon: '💳' },
      { id: 'credit_45', name: 'Лимит-мастер', target: 45, icon: '💳' },
    ],
  },
  {
    id: 'pension',
    kind: 'product',
    title: 'Пенсии Альфа',
    unit: 'подключений',
    stat: 'pensionCount',
    icon: '🏛️',
    levels: [
      { id: 'pension_5', name: 'Хранитель', target: 5, icon: '🏛️' },
      { id: 'pension_15', name: 'Опекун', target: 15, icon: '🏛️' },
      { id: 'pension_30', name: 'Патриарх', target: 30, icon: '🏛️' },
    ],
  },
  {
    id: 'auto',
    kind: 'product',
    title: 'Розыск авто',
    unit: 'авто',
    stat: 'autoSearchCount',
    icon: '🔍',
    levels: [
      { id: 'auto_5', name: 'Розыскник', target: 1, icon: '🔍' },
      { id: 'auto_15', name: 'Детектив', target: 3, icon: '🔍' },
      { id: 'auto_50', name: 'Эвакуатор', target: 10, icon: '🔍' },
    ],
  },
  {
    id: 'kids',
    kind: 'product',
    title: 'Кросс детских',
    unit: 'продаж',
    stat: 'kidsCrossCount',
    icon: '👶',
    levels: [
      { id: 'kids_5', name: 'Нянька', target: 5, icon: '👶' },
      { id: 'kids_15', name: 'Воспитатель', target: 15, icon: '👶' },
      { id: 'kids_30', name: 'Наставник', target: 30, icon: '👶' },
    ],
  },
  {
    id: 'first_deal',
    kind: 'single',
    title: 'Первая сделка',
    desc: 'Хотя бы одна встреча за месяц',
    stat: 'meets',
    icon: '🔰',
    levels: [{ id: 'first_deal', name: 'Первая сделка', target: 1, icon: '🔰' }],
  },
  {
    id: 'tenner',
    kind: 'single',
    title: 'Десятка',
    desc: '10 встреч за одну смену',
    stat: 'bestDayCnt',
    icon: '💪',
    levels: [{ id: 'tenner', name: 'Десятка', target: 10, icon: '💪' }],
  },
  {
    id: 'millionaire',
    kind: 'single',
    title: 'Сто тысяч',
    desc: '100 000 ₽ заработка за месяц',
    stat: 'income',
    icon: '💰',
    levels: [{ id: 'millionaire', name: 'Сто тысяч', target: 100000, icon: '💰' }],
  },
];

export function isItemAllowedForMain(item, mainProduct) {
  if (!mainProduct) return false;

  const allowedForMain = Array.isArray(item.allowed_for_main) ? item.allowed_for_main : [];
  if (allowedForMain.length > 0) {
    if (allowedForMain.includes('NONE')) return false;
    if (allowedForMain.includes('ALL')) return true;
    const mainName = String(mainProduct.name || '').trim();
    const mainId = String(mainProduct.id ?? '');
    const mainExtId = String(mainProduct.external_id ?? '');
    return allowedForMain.some((val) => {
      const s = String(val).trim();
      return s === mainName || s === mainId || (mainExtId && s === mainExtId);
    });
  }

  const allowedIds = mainProduct.allowed_ids || [];
  if (allowedIds.length === 0) return false;

  if (item.category === 'cross') {
    if (mainProduct.is_ios_only && !item.name.toLowerCase().includes('ios')) {
      return false;
    }
    return (
      (item.external_id != null && allowedIds.includes(item.external_id)) ||
      allowedIds.includes(item.id)
    );
  }

  if (item.category === 'service') {
    if (mainProduct.is_ios_only) return false;
    const isKK =
      mainProduct.name?.toUpperCase() === 'КК1' ||
      mainProduct.name?.toUpperCase() === 'КК2';
    if (item.name.toLowerCase().includes('финансовая защита') && !isKK) {
      return false;
    }
    return (
      (item.external_id != null && allowedIds.includes(item.external_id)) ||
      allowedIds.includes(item.id)
    );
  }

  return false;
}

export function isItemFocusForMain(item, mainProduct) {
  if (!mainProduct) return false;
  const focusForMain = Array.isArray(item.focus_for_main) ? item.focus_for_main : [];
  if (focusForMain.length > 0) {
    if (focusForMain.includes('NONE')) return false;
    if (focusForMain.includes('ALL')) return true;
    const mainName = String(mainProduct.name || '').trim();
    const mainId = String(mainProduct.id ?? '');
    const mainExtId = String(mainProduct.external_id ?? '');
    return focusForMain.some((val) => {
      const s = String(val).trim();
      return s === mainName || s === mainId || (mainExtId && s === mainExtId);
    });
  }
  const potentialIds = mainProduct.potential_ids || [];
  return (
    (item.external_id != null && potentialIds.includes(item.external_id)) ||
    potentialIds.includes(item.id)
  );
}

// Расчёт цены с учётом месячной лесенки (например, ИЗК от 4 шт -> 630₽, Кросс СИМ от 5/10 шт)
export function getTieredPrice(item, monthCountWithCurrent) {
  const basePrice = Number(item.variants?.[0]?.price ?? item.price ?? 0);
  const tiers = Array.isArray(item.price_tiers) ? item.price_tiers : [];
  if (tiers.length === 0) return { price: basePrice, nextTier: null };

  const sorted = [...tiers].sort((a, b) => Number(a.from) - Number(b.from));
  let activePrice = basePrice;
  for (const t of sorted) {
    if (monthCountWithCurrent >= Number(t.from)) {
      activePrice = Number(t.p);
    }
  }
  const next = sorted.find((t) => Number(t.from) > monthCountWithCurrent);
  return {
    price: activePrice,
    nextTier: next ? { from: Number(next.from), price: Number(next.p), left: Number(next.from) - monthCountWithCurrent } : null,
  };
}

export function calculateMissedAndPotential({
  mainProduct,
  selectedCross,
  selectedServices,
  catalog,
  comboApproved = null,
  isPensioner = null,
}) {
  if (!mainProduct) return { missed: [], potential: 0, total: 0, missedSum: 0 };

  const baseSum =
    Number(mainProduct.price || 0) +
    selectedCross.reduce((acc, c) => acc + Number(c.price || 0), 0) +
    selectedServices.reduce((acc, s) => acc + Number(s.price || 0), 0);

  const selectedExtIds = new Set([
    ...selectedCross.map((c) => c.external_id),
    ...selectedServices.map((s) => s.external_id),
  ]);

  const missed = [];
  const potentialIds = mainProduct.potential_ids || [];

  potentialIds.forEach((extId) => {
    if (selectedExtIds.has(extId)) return;
    const item = catalog.find((c) => c.external_id === extId);
    if (!item || !item.is_active) return;

    // Кредитный лимит (204) попадает в упущенное ТОЛЬКО если Комбо = Одобрили
    if (extId === 204 && comboApproved !== true) return;
    // Пенсия (311) попадает в упущенное ТОЛЬКО если Пенсионер = Да
    if (extId === 311 && isPensioner !== true) return;

    let minPrice = Number(item.variants?.[0]?.price ?? 0);
    if (!minPrice && extId === 204) minPrice = 630;
    if (!minPrice && extId === 311) minPrice = 280;

    missed.push({
      name: item.name,
      price: minPrice,
      category: item.category,
    });
  });

  const missedSum = missed.reduce((acc, m) => acc + Number(m.price || 0), 0);
  return {
    missed,
    missedSum,
    total: baseSum,
    potential: baseSum + missedSum,
  };
}

export function computeUserAchievements(userMeetings, monthPrefix = '') {
  const mList = userMeetings.filter((m) => m.meeting_date?.startsWith(monthPrefix));

  const brokerCount = mList.filter((m) =>
    (m.services || []).some((s) => s.external_id === 301 || s.name.includes('БС'))
  ).length;
  const creditLimitCount = mList.filter((m) =>
    (m.cross_products || []).some((c) => c.external_id === 204 || c.name === 'Кредитный лимит')
  ).length;
  const pensionCount = mList.filter((m) =>
    (m.services || []).some((s) => s.external_id === 311 || s.name === 'Пенсия')
  ).length;
  const autoSearchCount = mList.filter(
    (m) => m.main_product?.external_id === 322 || m.main_product?.name?.includes('Розыск Авто')
  ).length;
  const kidsCrossCount = mList.filter((m) =>
    (m.cross_products || []).some((c) => c.external_id === 210 || c.external_id === 211 || c.name.includes('детская'))
  ).length;

  const byDay = {};
  mList.forEach((m) => {
    byDay[m.meeting_date] = (byDay[m.meeting_date] || 0) + 1;
  });
  const bestDayCnt = Math.max(0, ...Object.values(byDay));
  const income = mList.reduce((a, m) => a + Number(m.total_amount || 0), 0);

  const stats = {
    brokerCount,
    creditLimitCount,
    pensionCount,
    autoSearchCount,
    kidsCrossCount,
    meets: mList.length,
    bestDayCnt,
    income,
  };

  return ACHIEVEMENT_TRACKS.map((track) => {
    const val = stats[track.stat] || 0;
    let earnedLevel = 0;
    track.levels.forEach((lvl, idx) => {
      if (val >= lvl.target) earnedLevel = idx + 1;
    });
    const best = earnedLevel > 0 ? track.levels[earnedLevel - 1] : null;
    const next = track.levels[earnedLevel] || null;
    const targetForProgress = next ? next.target : (best ? best.target : 1);
    const progress = targetForProgress > 0 ? Math.min(1, val / targetForProgress) : 1;
    return { ...track, val, earnedLevel, best, next, progress };
  });
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'СП';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

