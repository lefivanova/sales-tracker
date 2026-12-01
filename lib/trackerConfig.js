export function isItemAllowedForMain(item, mainName) {
  if (!mainName) return false;
  const allowed = item.allowed_for_main || [];
  if (allowed.includes('ALL')) return true;
  return allowed.includes(mainName);
}

export function isItemFocusForMain(item, mainName) {
  if (!mainName) return false;
  const focus = item.focus_for_main || [];
  if (focus.includes('ALL')) return true;
  return focus.includes(mainName);
}

export function calculateMissedAndPotential({
  mainProduct,
  selectedCross,
  selectedServices,
  catalog,
  comboApproved = null,
}) {
  if (!mainProduct) return { missed: [], potential: 0, total: 0, missedSum: 0 };

  const baseSum =
    Number(mainProduct.price || 0) +
    selectedCross.reduce((acc, c) => acc + Number(c.price || 0), 0) +
    selectedServices.reduce((acc, s) => acc + Number(s.price || 0), 0);

  const selectedCrossNames = new Set(selectedCross.map((c) => c.name));
  const selectedServiceNames = new Set(selectedServices.map((s) => s.name));

  const missed = [];

  // Если Комбо одобрили, а Кредитный лимит не выбран — добавляем его первым в Упущено
  if (comboApproved === true && !selectedCrossNames.has('Кредитный лимит')) {
    const klItem = catalog.find((i) => i.name === 'Кредитный лимит');
    const klPrice = klItem?.variants?.[0]?.price ?? 630;
    missed.push({ name: 'Кредитный лимит', price: Number(klPrice), category: 'cross' });
  }

  if (mainProduct.show_cross) {
    catalog
      .filter((i) => i.is_active && i.category === 'cross')
      .filter((i) => i.name !== 'Кредитный лимит')
      .filter((i) => isItemAllowedForMain(i, mainProduct.name))
      .filter((i) => isItemFocusForMain(i, mainProduct.name))
      .forEach((item) => {
        if (!selectedCrossNames.has(item.name)) {
          const minPrice = item.variants?.[0]?.price ?? 0;
          missed.push({ name: item.name, price: Number(minPrice), category: 'cross' });
        }
      });
  }

  if (mainProduct.show_services) {
    catalog
      .filter((i) => i.is_active && i.category === 'service')
      .filter((i) => isItemAllowedForMain(i, mainProduct.name))
      .filter((i) => isItemFocusForMain(i, mainProduct.name))
      .forEach((item) => {
        if (!selectedServiceNames.has(item.name)) {
          const minPrice = item.variants?.[0]?.price ?? 0;
          missed.push({ name: item.name, price: Number(minPrice), category: 'service' });
        }
      });
  }

  const missedSum = missed.reduce((acc, m) => acc + Number(m.price || 0), 0);
  return {
    missed,
    missedSum,
    total: baseSum,
    potential: baseSum + missedSum,
  };
}

export function getInitials(name = '') {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'СП';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}
