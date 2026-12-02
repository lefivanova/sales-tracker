export function isItemAllowedForMain(item, mainProduct) {
  if (!mainProduct) return false;
  const allowedIds = mainProduct.allowed_ids || [];
  if (allowedIds.length === 0) return false;
  return allowedIds.includes(item.external_id);
}

export function isItemFocusForMain(item, mainProduct) {
  if (!mainProduct) return false;
  const potentialIds = mainProduct.potential_ids || [];
  return potentialIds.includes(item.external_id);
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

  const selectedExtIds = new Set([
    ...selectedCross.map((c) => c.external_id),
    ...selectedServices.map((s) => s.external_id),
  ]);

  const missed = [];
  const potentialIds = mainProduct.potential_ids || [];

  // Если Комбо одобрили — Кредитный лимит (204) обязателен в расчёте упущенного
  const effectivePotentialIds =
    comboApproved === true && !potentialIds.includes(204)
      ? [204, ...potentialIds]
      : potentialIds;

  effectivePotentialIds.forEach((extId) => {
    // Кредитный лимит (204) не попадает в упущенное, если Комбо явно "Не одобрили"
    if (extId === 204 && comboApproved === false) return;
    if (!selectedExtIds.has(extId)) {
      const item = catalog.find((c) => c.external_id === extId);
      if (item && item.is_active) {
        const minPrice = item.variants?.[0]?.price ?? 0;
        missed.push({
          name: item.name,
          price: Number(minPrice),
          category: item.category,
        });
      }
    }
  });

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
