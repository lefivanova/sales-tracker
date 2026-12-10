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

export function isCompactedSummaryMeeting(m) {
  return Boolean(
    m?.main_product?.is_monthly_summary ||
      m?.meeting_time === 'ARCHIVE' ||
      (Array.isArray(m?.tags) && m.tags.includes('ARCHIVE_SUMMARY'))
  );
}

export function getMeetingCountValue(m) {
  if (!m) return 0;
  if (isCompactedSummaryMeeting(m)) {
    return Number(m.main_product?.meetings_cnt || 0);
  }
  return 1;
}

export function buildMonthlyCompactedRecords(meetings = [], plans = DEFAULT_GLOBAL_PLANS, monthPrefix = '') {
  const targetMeetings = (meetings || []).filter(
    (m) => m?.meeting_date?.startsWith(monthPrefix) && !isCompactedSummaryMeeting(m)
  );
  if (targetMeetings.length === 0) return { summaries: [], idsToDelete: [] };

  const byUser = new Map();
  for (const m of targetMeetings) {
    if (!m.user_id) continue;
    if (!byUser.has(m.user_id)) byUser.set(m.user_id, []);
    byUser.get(m.user_id).push(m);
  }

  const summaries = [];
  for (const [userId, uMeets] of byUser.entries()) {
    const meetings_cnt = uMeets.length;
    const total_sum = uMeets.reduce((acc, m) => acc + Number(m.total_amount || 0), 0);
    const potential_sum = uMeets.reduce((acc, m) => acc + Number(m.potential_amount || 0), 0);
    const mp_eligible = uMeets.filter((m) => m.mp_installed !== null).length;
    const mp_yes = uMeets.filter((m) => m.mp_installed === true).length;

    const product_counts = {};
    const product_amounts = {};
    const variant_counts = {};
    let main_total = 0;
    let cross_total = 0;
    let service_total = 0;

    const addCount = (name, variant, price, cat) => {
      if (!name) return;
      const key = String(name).trim();
      const lower = key.toLowerCase();
      product_counts[key] = (product_counts[key] || 0) + 1;
      product_counts[lower] = (product_counts[lower] || 0) + 1;
      const amt = Number(price || 0);
      product_amounts[key] = (product_amounts[key] || 0) + amt;
      if (variant) {
        const vKey = `${lower}__${String(variant).trim().toLowerCase()}`;
        variant_counts[vKey] = (variant_counts[vKey] || 0) + 1;
      }
      if (cat === 'main') main_total += amt;
      else if (cat === 'cross') cross_total += amt;
      else if (cat === 'service') service_total += amt;
    };

    for (const m of uMeets) {
      if (m.main_product?.name) {
        addCount(m.main_product.name, m.main_product.variant, m.main_product.price, 'main');
      }
      for (const c of m.cross_products || []) {
        if (c?.name) addCount(c.name, c.variant, c.price, 'cross');
      }
      for (const s of m.services || []) {
        if (s?.name) addCount(s.name, s.variant, s.price, 'service');
      }
    }

    const plan_stats = {};
    for (const pl of plans || []) {
      const { fact, base } = evaluatePlanForMeetings(uMeets, pl);
      plan_stats[pl.id] = { fact, base };
    }

    summaries.push({
      user_id: userId,
      meeting_date: `${monthPrefix}-01`,
      meeting_time: 'ARCHIVE',
      main_product: {
        is_monthly_summary: true,
        month: monthPrefix,
        name: `Сводка за ${monthPrefix}`,
        variant: 'Архив дашборда',
        meetings_cnt,
        mp_eligible,
        mp_yes,
        product_counts,
        product_amounts,
        variant_counts,
        plan_stats,
        main_total,
        cross_total,
        service_total,
      },
      cross_products: [],
      services: [],
      missed_items: [],
      mp_platform: null,
      mp_installed: null,
      combo_approved: null,
      is_pensioner: null,
      total_amount: total_sum,
      potential_amount: potential_sum,
      tags: ['ARCHIVE_SUMMARY', monthPrefix],
    });
  }

  return {
    summaries,
    idsToDelete: targetMeetings.map((m) => m.id).filter(Boolean),
  };
}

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
    if (isCompactedSummaryMeeting(m)) {
      const savedPlan = m.main_product?.plan_stats?.[plan.id];
      if (savedPlan) {
        fact += Number(savedPlan.fact || 0);
        base += Number(savedPlan.base || 0);
        continue;
      }
      const pCounts = m.main_product?.product_counts || {};
      const vCounts = m.main_product?.variant_counts || {};
      for (const t of targets) {
        if (targetVar) {
          fact += Number(vCounts[`${t}__${targetVar}`] || 0);
        } else {
          fact += Number(pCounts[t] || 0);
        }
      }
      if (plan.type !== 'count') {
        if (baseList.length === 0) {
          base += Number(m.main_product?.meetings_cnt || 0);
        } else {
          for (const b of baseList) {
            base += Number(pCounts[b] || 0);
          }
        }
      }
      continue;
    }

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
    target_product: 'БС (покупка акций от 1000р)',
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
    target_product: 'Кредитный лимит',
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
    target_product: 'Пенсия',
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
    target_product: 'Розыск Авто',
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
    target_product: 'Кросс детская',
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
    target_product: '',
    icon: '🔰',
    levels: [{ id: 'first_deal', name: 'Первая сделка', target: 1, icon: '🔰' }],
  },
  {
    id: 'tenner',
    kind: 'single',
    title: 'Десятка',
    desc: '10 встреч за одну смену',
    stat: 'bestDayCnt',
    target_product: '',
    icon: '💪',
    levels: [{ id: 'tenner', name: 'Десятка', target: 10, icon: '💪' }],
  },
  {
    id: 'millionaire',
    kind: 'single',
    title: 'Сто тысяч',
    desc: '100 000 ₽ заработка за месяц',
    stat: 'income',
    target_product: '',
    icon: '💰',
    levels: [{ id: 'millionaire', name: 'Сто тысяч', target: 100000, icon: '💰' }],
  },
];

export const ACHIEVEMENT_STAT_OPTIONS = [
  { id: 'product', label: 'Продукт / услуга из каталога (кол-во за месяц)' },
  { id: 'meets', label: 'Всего встреч за месяц' },
  { id: 'bestDayCnt', label: 'Максимум встреч за одну смену (день)' },
  { id: 'income', label: 'Заработок за месяц (₽)' },
  { id: 'brokerCount', label: 'Брокерские счета (БС)' },
  { id: 'creditLimitCount', label: 'Кредитный лимит (КЛ)' },
  { id: 'pensionCount', label: 'Пенсия' },
  { id: 'autoSearchCount', label: 'Розыск авто' },
  { id: 'kidsCrossCount', label: 'Кросс детских карт' },
];

export function extractAchievementTracksFromCatalog(catalog = []) {
  const customItems = (catalog || [])
    .filter((c) => c && c.category === 'achievement' && c.is_active !== false)
    .sort((a, b) => Number(a.sort_order ?? 0) - Number(b.sort_order ?? 0));

  if (customItems.length === 0) return ACHIEVEMENT_TRACKS;

  return customItems.map((item, idx) => {
    const meta = Array.isArray(item.variants) && item.variants[0] ? item.variants[0] : {};
    const rawLevels = Array.isArray(meta.levels) && meta.levels.length > 0 ? meta.levels : [];
    const icon = meta.icon || '🏅';
    const levels =
      rawLevels.length > 0
        ? rawLevels.map((lvl, lIdx) => ({
            id: lvl.id || `${meta.track_id || item.id}_lvl_${lIdx + 1}`,
            name: lvl.name || item.name || 'Достижение',
            target: Number(lvl.target ?? 1),
            icon: lvl.icon || icon,
          }))
        : [
            {
              id: `${meta.track_id || item.id}_lvl_1`,
              name: meta.badge_name || item.name || 'Достижение',
              target: Number(meta.target ?? 10),
              icon,
            },
          ];

    return {
      id: meta.track_id || `ach_${item.id || idx}`,
      db_id: item.id,
      kind: levels.length > 1 ? 'product' : 'single',
      title: item.name || meta.title || 'Достижение',
      desc: meta.desc || '',
      unit: meta.unit || 'шт.',
      stat: meta.stat || 'product',
      target_product: meta.target_product || '',
      icon,
      levels,
    };
  });
}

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

function countProductInMeetings(mList, targetProductName = '') {
  const kw = String(targetProductName || '').trim().toLowerCase();
  if (!kw) return 0;
  let total = 0;
  for (const m of mList) {
    if (isCompactedSummaryMeeting(m)) {
      const pCounts = m.main_product?.product_counts || {};
      if (pCounts[kw] !== undefined) {
        total += Number(pCounts[kw] || 0);
      } else {
        for (const [k, cnt] of Object.entries(pCounts)) {
          if (k !== k.toLowerCase()) continue;
          if (k === kw || k.includes(kw) || kw.includes(k)) {
            total += Number(cnt || 0);
          }
        }
      }
      continue;
    }

    const allNames = [
      m.main_product?.name,
      ...(m.cross_products || []).map((c) => c?.name),
      ...(m.services || []).map((s) => s?.name),
    ]
      .filter(Boolean)
      .map((n) => String(n).trim().toLowerCase());

    if (allNames.some((n) => n === kw || n.includes(kw) || kw.includes(n))) {
      total += 1;
    }
  }
  return total;
}

export function computeUserAchievements(userMeetings, monthPrefix = '', customTracks = ACHIEVEMENT_TRACKS) {
  const mList = userMeetings.filter((m) => m.meeting_date?.startsWith(monthPrefix));

  let brokerCount = 0;
  let creditLimitCount = 0;
  let pensionCount = 0;
  let autoSearchCount = 0;
  let kidsCrossCount = 0;
  let meets = 0;
  const byDay = {};

  for (const m of mList) {
    if (isCompactedSummaryMeeting(m)) {
      const pCounts = m.main_product?.product_counts || {};
      meets += Number(m.main_product?.meetings_cnt || 0);
      for (const [k, cnt] of Object.entries(pCounts)) {
        if (k !== k.toLowerCase()) continue;
        const val = Number(cnt || 0);
        if (k.includes('бс')) brokerCount += val;
        if (k === 'кредитный лимит') creditLimitCount += val;
        if (k === 'пенсия') pensionCount += val;
        if (k.includes('розыск авто')) autoSearchCount += val;
        if (k.includes('детская')) kidsCrossCount += val;
      }
      continue;
    }

    meets += 1;
    byDay[m.meeting_date] = (byDay[m.meeting_date] || 0) + 1;
    if ((m.services || []).some((s) => s.external_id === 301 || s.name.includes('БС'))) {
      brokerCount += 1;
    }
    if ((m.cross_products || []).some((c) => c.external_id === 204 || c.name === 'Кредитный лимит')) {
      creditLimitCount += 1;
    }
    if ((m.services || []).some((s) => s.external_id === 311 || s.name === 'Пенсия')) {
      pensionCount += 1;
    }
    if (m.main_product?.external_id === 322 || m.main_product?.name?.includes('Розыск Авто')) {
      autoSearchCount += 1;
    }
    if ((m.cross_products || []).some((c) => c.external_id === 210 || c.external_id === 211 || c.name.includes('детская'))) {
      kidsCrossCount += 1;
    }
  }

  const bestDayCnt = Math.max(0, ...Object.values(byDay));
  const income = mList.reduce((a, m) => a + Number(m.total_amount || 0), 0);

  const stats = {
    brokerCount,
    creditLimitCount,
    pensionCount,
    autoSearchCount,
    kidsCrossCount,
    meets,
    bestDayCnt,
    income,
  };

  const activeTracks =
    Array.isArray(customTracks) && customTracks.length > 0 ? customTracks : ACHIEVEMENT_TRACKS;

  return activeTracks.map((track) => {
    let val = 0;
    if (track.stat === 'product' && track.target_product) {
      val = countProductInMeetings(mList, track.target_product);
    } else if (track.stat in stats) {
      val = stats[track.stat] || 0;
    } else if (track.target_product) {
      val = countProductInMeetings(mList, track.target_product);
    }
    let earnedLevel = 0;
    const sortedLevels = [...(track.levels || [])].sort(
      (a, b) => Number(a.target || 0) - Number(b.target || 0)
    );
    sortedLevels.forEach((lvl, idx) => {
      if (val >= Number(lvl.target || 0)) earnedLevel = idx + 1;
    });
    const best = earnedLevel > 0 ? sortedLevels[earnedLevel - 1] : null;
    const next = sortedLevels[earnedLevel] || null;
    const targetForProgress = next ? Number(next.target || 1) : best ? Number(best.target || 1) : 1;
    const progress = targetForProgress > 0 ? Math.min(1, val / targetForProgress) : 1;
    return { ...track, levels: sortedLevels, val, earnedLevel, best, next, progress };
  });
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'СП';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

