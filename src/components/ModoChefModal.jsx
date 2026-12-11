import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Check, Minus, Plus, RefreshCw, ShoppingBag, Sparkles, ArrowRight } from 'lucide-react';
import { API_URL } from '../config/api';
import homeCardChefImg from '../assets/mobile/home_card_chef.png';
import chefBurgerImg from '../assets/mobile/chef_3d_burger.png';
import chefHotdogImg from '../assets/mobile/chef_3d_hotdog.png';
import chefSalchipapaImg from '../assets/mobile/chef_3d_salchipapa.png';

const DISH_TYPES = {
  burger: {
    id: 'burger',
    label: 'Hamburguesa',
    subtitle: 'Pan artesanal, carnes jugosas, quesos y salsas',
    heroImg: chefBurgerImg,
    emoji: '🍔',
  },
  hotdog: {
    id: 'hotdog',
    label: 'Perro caliente',
    subtitle: 'Pan suave, salchicha o chorizo y toppings crocantes',
    heroImg: chefHotdogImg,
    emoji: '🌭',
  },
  salchipapa: {
    id: 'salchipapa',
    label: 'Salchipapa',
    subtitle: 'Cama de papas doradas con proteínas, queso y salsas',
    heroImg: chefSalchipapaImg,
    emoji: '🍟',
  },
};

const GROUP_STEPS = [
  { id: 'base', label: 'Base', emoji: '🍞', helper: 'Elige 1 base principal para tu creación' },
  { id: 'protein', label: 'Proteínas', emoji: '🥩', helper: 'Agrega tus proteínas favoritas' },
  { id: 'cheese', label: 'Quesos', emoji: '🧀', helper: 'Dale el toque fundido ideal' },
  { id: 'topping', label: 'Toppings', emoji: '🥓', helper: 'Textura, frescura y crocancia' },
  { id: 'sauce', label: 'Salsas', emoji: '🥣', helper: 'El sello de sabor Distric House' },
];

const FALLBACK_CHEF_ITEMS = [
  { id: 'base_brioche', name: 'Pan Brioche Dorado', subtitle: 'Suave, mantequilloso y tostado a la plancha', group_id: 'base', price: 4500, max_qty: 1, product_types: ['burger'], icon_key: 'bun_burger' },
  { id: 'base_papa', name: 'Pan Artesanal de Papa', subtitle: 'Esponjoso con semillas de ajonjolí', group_id: 'base', price: 4500, max_qty: 1, product_types: ['burger'], icon_key: 'bun_burger' },
  { id: 'base_perro', name: 'Pan Perro Extra Suave', subtitle: 'Pan artesanal largo esponjoso al vapor', group_id: 'base', price: 4000, max_qty: 1, product_types: ['hotdog'], icon_key: 'bun_hotdog' },
  { id: 'base_papas_francesa', name: 'Cama de Papas a la Francesa', subtitle: 'Porción generosa de papas crujientes', group_id: 'base', price: 6500, max_qty: 1, product_types: ['salchipapa'], icon_key: 'fries_base' },
  { id: 'prot_res_120', name: 'Carne Artesanal 120g', subtitle: '100% res seleccionada asada al fuego', group_id: 'protein', price: 7000, max_qty: 4, product_types: ['burger', 'salchipapa'], icon_key: 'beef_patty' },
  { id: 'prot_pollo_crispy', name: 'Filete de Pollo Crispy', subtitle: 'Pechuga empanizada extra crujiente', group_id: 'protein', price: 7500, max_qty: 3, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'chicken_crispy' },
  { id: 'prot_salchicha', name: 'Salchicha Americana Premium', subtitle: 'Ahumada a la plancha con toque dorado', group_id: 'protein', price: 6000, max_qty: 3, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'sausage_chorizo' },
  { id: 'prot_chorizo', name: 'Chorizo Artesanal', subtitle: 'Chorizo asado a la parrilla', group_id: 'protein', price: 6500, max_qty: 3, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'sausage_chorizo' },
  { id: 'cheese_cheddar', name: 'Queso Cheddar Fundido', subtitle: 'Cremoso e intenso', group_id: 'cheese', price: 3000, max_qty: 4, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'cheese' },
  { id: 'cheese_mozzarella', name: 'Queso Mozzarella Doble Crema', subtitle: 'Gratinado suave y elástico', group_id: 'cheese', price: 3000, max_qty: 4, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'cheese' },
  { id: 'top_tocineta', name: 'Tocineta Ahumada Crocante', subtitle: 'Tiras doradas a la plancha', group_id: 'topping', price: 4000, max_qty: 4, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'bacon' },
  { id: 'top_maicitos', name: 'Maicitos Tiernos', subtitle: 'Dulces y salteados', group_id: 'topping', price: 3000, max_qty: 3, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'egg_corn' },
  { id: 'top_papas_angel', name: 'Papas Cabello de Ángel', subtitle: 'Extra crocancia', group_id: 'topping', price: 2000, max_qty: 3, product_types: ['burger', 'hotdog'], icon_key: 'fries_base' },
  { id: 'sauce_lena', name: 'Salsa Distric Leña', subtitle: 'Toque ahumado de la casa', group_id: 'sauce', price: 1500, max_qty: 2, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'sauces' },
  { id: 'sauce_casa', name: 'Salsa Especial de la Casa', subtitle: 'Receta original Distric', group_id: 'sauce', price: 1000, max_qty: 2, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'sauces' },
  { id: 'sauce_bbq', name: 'Salsa BBQ Artesanal', subtitle: 'Dulce y ahumada', group_id: 'sauce', price: 1500, max_qty: 2, product_types: ['burger', 'hotdog', 'salchipapa'], icon_key: 'sauces' },
];

function getIconEmoji(iconKey, groupId) {
  const key = String(iconKey || '').toLowerCase();
  if (key.includes('bun_hotdog')) return '🌭';
  if (key.includes('bun')) return '🍔';
  if (key.includes('fries')) return '🍟';
  if (key.includes('beef')) return '🥩';
  if (key.includes('chicken')) return '🍗';
  if (key.includes('sausage')) return '🌭';
  if (key.includes('cheese')) return '🧀';
  if (key.includes('bacon')) return '🥓';
  if (key.includes('veggies')) return '🥬';
  if (key.includes('egg') || key.includes('corn')) return '🌽';
  if (key.includes('sauce')) return '🥣';
  if (groupId === 'base') return '🍞';
  if (groupId === 'protein') return '🥩';
  if (groupId === 'cheese') return '🧀';
  if (groupId === 'sauce') return '🥣';
  return '✨';
}

function getNameSuggestions(dishId, customerName) {
  const first = String(customerName || '').trim().split(/\s+/)[0];
  const owner = first && first.toLowerCase() !== 'cliente' ? first : 'la Casa';
  if (dishId === 'hotdog') {
    return [`El Perro de ${owner}`, 'Súper Dog Distric', 'Perro Explosivo'];
  }
  if (dishId === 'salchipapa') {
    return [`Salchi de ${owner}`, 'La Salchi Monster', 'Salchi Especial'];
  }
  return [`La Burger de ${owner}`, 'La Poderosa Distric', 'Especial del Chef'];
}

export default function ModoChefModal({
  isOpen,
  onClose,
  chefConfig = null,
  chefItems = [],
  formatter,
  customerName = '',
  isRestaurantOpen = true,
  onOpenSchedule,
  onAddChefToCart,
  onOpenCart,
}) {
  const [liveConfig, setLiveConfig] = useState(chefConfig);
  const [liveItems, setLiveItems] = useState(chefItems);

  const [setupDone, setSetupDone] = useState(false);
  const [selectedDishId, setSelectedDishId] = useState(null);
  const [creationName, setCreationName] = useState('');
  const [setupError, setSetupError] = useState('');

  const [stepIdx, setStepIdx] = useState(0); // 0..4 = GROUP_STEPS, 5 = Resumen
  const [quantities, setQuantities] = useState({});
  const [extraNote, setExtraNote] = useState('');
  const [successDialog, setSuccessDialog] = useState(null);

  useEffect(() => {
    if (chefConfig) setLiveConfig(chefConfig);
  }, [chefConfig]);

  useEffect(() => {
    if (Array.isArray(chefItems) && chefItems.length > 0) {
      setLiveItems(chefItems);
    }
  }, [chefItems]);

  useEffect(() => {
    if (!isOpen) return;
    if (!Array.isArray(liveItems) || liveItems.length === 0) {
      fetch(`${API_URL}/modo-chef`, { headers: { 'X-Client-Platform': 'web' } })
        .then((r) => r.json())
        .then((d) => {
          if (d?.status === 'ok') {
            if (d.config) setLiveConfig(d.config);
            if (Array.isArray(d.items) && d.items.length > 0) setLiveItems(d.items);
          }
        })
        .catch(() => {});
    }
  }, [isOpen, liveItems]);

  const catalogSource = useMemo(() => {
    const active = (Array.isArray(liveItems) && liveItems.length > 0 ? liveItems : FALLBACK_CHEF_ITEMS)
      .filter((it) => it && it.is_active !== false);
    return active.length > 0 ? active : FALLBACK_CHEF_ITEMS;
  }, [liveItems]);

  const availableDishes = useMemo(() => {
    const cfg = liveConfig || {};
    const list = [];
    if (cfg.enable_burger !== false) list.push(DISH_TYPES.burger);
    if (cfg.enable_hotdog !== false) list.push(DISH_TYPES.hotdog);
    if (cfg.enable_salchipapa !== false) list.push(DISH_TYPES.salchipapa);
    return list.length > 0 ? list : [DISH_TYPES.burger];
  }, [liveConfig]);

  const dishItems = useMemo(() => {
    if (!selectedDishId) return [];
    return catalogSource.filter((it) => {
      const types = Array.isArray(it.product_types) ? it.product_types : ['burger', 'hotdog', 'salchipapa'];
      return types.map((t) => String(t).toLowerCase()).includes(selectedDishId);
    });
  }, [catalogSource, selectedDishId]);

  const itemsByGroup = useMemo(() => {
    const map = { base: [], protein: [], cheese: [], topping: [], sauce: [] };
    for (const item of dishItems) {
      const g = String(item.group_id || 'topping').toLowerCase();
      if (map[g]) map[g].push(item);
    }
    return map;
  }, [dishItems]);

  const initializeDefaultSelection = (dishId) => {
    const filtered = catalogSource.filter((it) => {
      const types = Array.isArray(it.product_types) ? it.product_types : ['burger', 'hotdog', 'salchipapa'];
      return types.map((t) => String(t).toLowerCase()).includes(dishId);
    });
    const firstBase = filtered.find((it) => String(it.group_id).toLowerCase() === 'base');
    const firstProtein = filtered.find((it) => String(it.group_id).toLowerCase() === 'protein');
    const nextQty = {};
    if (firstBase) nextQty[firstBase.id] = 1;
    if (firstProtein) nextQty[firstProtein.id] = 1;
    setQuantities(nextQty);
    setExtraNote('');
    setStepIdx(0);
  };

  const handleStartBuilding = () => {
    if (!selectedDishId) {
      setSetupError('Selecciona qué deseas preparar hoy (Hamburguesa, Perro caliente o Salchipapa).');
      return;
    }
    if (!creationName.trim()) {
      setSetupError('Escribe o toca una sugerencia para ponerle nombre a tu creación.');
      return;
    }
    setSetupError('');
    initializeDefaultSelection(selectedDishId);
    setSetupDone(true);
  };

  const handleSelectBase = (baseItem) => {
    setQuantities((prev) => {
      const next = { ...prev };
      for (const b of itemsByGroup.base) {
        delete next[b.id];
      }
      next[baseItem.id] = 1;
      return next;
    });
  };

  const handleChangeQty = (item, delta) => {
    const maxQty = Math.max(1, Math.min(10, Number(item.max_qty) || 3));
    setQuantities((prev) => {
      const cur = Number(prev[item.id] || 0);
      const updated = Math.max(0, Math.min(maxQty, cur + delta));
      const next = { ...prev };
      if (updated === 0) delete next[item.id];
      else next[item.id] = updated;
      return next;
    });
  };

  const selectedEntries = useMemo(() => {
    const list = [];
    for (const step of GROUP_STEPS) {
      for (const it of itemsByGroup[step.id] || []) {
        const q = Number(quantities[it.id] || 0);
        if (q > 0) {
          list.push({ item: it, qty: q, lineTotal: (Number(it.price) || 0) * q });
        }
      }
    }
    return list;
  }, [itemsByGroup, quantities]);

  const totalPrice = useMemo(
    () => selectedEntries.reduce((sum, e) => sum + e.lineTotal, 0),
    [selectedEntries]
  );

  const selectedBaseEntry = useMemo(
    () => selectedEntries.find((e) => String(e.item.group_id).toLowerCase() === 'base') || null,
    [selectedEntries]
  );

  if (!isOpen) return null;

  const activeDish = DISH_TYPES[selectedDishId] || DISH_TYPES.burger;
  const welcomeTitle = (liveConfig?.welcome_title || '').trim() || '¡Bienvenido al Modo Chef!';
  const welcomeMessage = (liveConfig?.welcome_message || '').trim()
    || 'Hoy tú mandas en la cocina de DISTRIC HOUSE. Elige qué deseas preparar para el día de hoy, ponle nombre a tu creación y ármala a tu gusto.';
  const suggestions = getNameSuggestions(selectedDishId || 'burger', customerName);

  const handleFinishCreation = () => {
    if (!isRestaurantOpen) {
      onOpenSchedule?.();
      return;
    }
    if (!selectedBaseEntry) {
      setStepIdx(0);
      return;
    }

    const cleanTitle = creationName.trim() || `Mi ${activeDish.label} Distric`;
    const additions = selectedEntries.map(({ item, qty }) => ({
      id: item.id,
      title: item.name,
      name: item.name,
      price: Number(item.price) || 0,
      quantity: qty,
      group: item.group_id,
    }));

    const nonBaseLabels = selectedEntries
      .filter((e) => String(e.item.group_id).toLowerCase() !== 'base')
      .map((e) => (e.qty > 1 ? `${e.qty}x ${e.item.name}` : e.item.name));

    const recipeSummary = `Base: ${selectedBaseEntry.item.name}${nonBaseLabels.length ? ' | ' + nonBaseLabels.join(', ') : ''}`;
    const displayNotes = extraNote.trim() ? `${extraNote.trim()} (${recipeSummary})` : recipeSummary;

    const customCartProduct = {
      id: `custom_${Date.now()}`,
      is_custom: true,
      title: `👨‍🍳 ${cleanTitle} (${activeDish.label})`,
      description: `${activeDish.label}: ${recipeSummary}`,
      price: totalPrice,
      category: 'Modo Chef',
      image: activeDish.heroImg,
      base_id: selectedBaseEntry.item.id,
      adiciones: additions,
      modifiers: additions.filter((a) => String(a.group).toLowerCase() !== 'base'),
      chef_user_note: extraNote.trim(),
    };

    onAddChefToCart?.(customCartProduct, 1, displayNotes);
    setSuccessDialog({
      title: cleanTitle,
      dishLabel: activeDish.label,
      heroImg: activeDish.heroImg,
      totalPrice,
    });
  };

  // ---------------- PASO 1: BIENVENIDA Y CONFIGURACIÓN ----------------
  if (!setupDone) {
    return (
      <div className="mhs-fullscreen-modal" role="dialog" aria-modal="true">
        <div
          style={{
            background: 'linear-gradient(180deg, #F0CDCC 0%, #F8E6E5 58%, #FFFFFF 100%)',
            padding: '12px 16px 8px',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            flexShrink: 0,
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 36,
              height: 36,
              borderRadius: '50%',
              border: 'none',
              background: 'rgba(255,255,255,0.75)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="Volver"
          >
            <ArrowLeft size={19} color="#111827" />
          </button>
          <strong style={{ fontSize: 16.5, fontWeight: 900, letterSpacing: 0.3, color: '#111827' }}>
            MODO CHEF · 3D
          </strong>
        </div>

        <div style={{ flex: 1, overflowY: 'auto', padding: '10px 16px 28px' }}>
          {/* Tarjeta de Bienvenida con Chef 3D */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 13,
              padding: 15,
              borderRadius: 22,
              background: '#FFFFFF',
              border: '1.2px solid #F3D5D4',
              boxShadow: '0 6px 16px rgba(179, 4, 1, 0.07)',
              marginBottom: 18,
            }}
          >
            <div
              style={{
                width: 80,
                height: 80,
                borderRadius: 18,
                background: '#FBEAD8',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
                overflow: 'hidden',
              }}
            >
              <img src={homeCardChefImg} alt="Modo Chef" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
            </div>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 15.5, fontWeight: 900, color: '#B30401', marginBottom: 4 }}>
                {welcomeTitle}
              </div>
              <p style={{ margin: 0, fontSize: 12, color: '#4B5563', lineHeight: 1.4 }}>
                {welcomeMessage}
              </p>
            </div>
          </div>

          {/* 1. Elegir tipo de plato */}
          <div style={{ fontSize: 13.5, fontWeight: 900, color: '#111827', marginBottom: 10 }}>
            1. ¿Qué deseas preparar hoy?
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
            {availableDishes.map((dish) => {
              const isSelected = selectedDishId === dish.id;
              return (
                <button
                  key={dish.id}
                  type="button"
                  onClick={() => {
                    setSelectedDishId(dish.id);
                    setSetupError('');
                  }}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 18,
                    border: isSelected ? '2px solid #B30401' : '1.5px solid #E5E7EB',
                    background: isSelected ? '#FEF2F2' : '#FFFFFF',
                    textAlign: 'left',
                    cursor: 'pointer',
                    transition: 'all 0.16s ease',
                  }}
                >
                  <div
                    style={{
                      width: 62,
                      height: 62,
                      borderRadius: 14,
                      background: isSelected ? '#FDE2E1' : '#F9FAFB',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      padding: 4,
                    }}
                  >
                    <img src={dish.heroImg} alt={dish.label} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 15, fontWeight: 800, color: '#111827' }}>{dish.label}</div>
                    <div style={{ fontSize: 11.5, color: '#6B7280', marginTop: 2 }}>{dish.subtitle}</div>
                  </div>
                  <div
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: '50%',
                      border: isSelected ? 'none' : '1.8px solid #D1D5DB',
                      background: isSelected ? '#B30401' : 'transparent',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    {isSelected && <Check size={14} strokeWidth={3} />}
                  </div>
                </button>
              );
            })}
          </div>

          {/* 2. Bautizar creación */}
          <div style={{ fontSize: 13.5, fontWeight: 900, color: '#111827', marginBottom: 8 }}>
            2. Bautiza tu creación
          </div>

          <input
            type="text"
            maxLength={50}
            value={creationName}
            onChange={(e) => {
              setCreationName(e.target.value);
              if (setupError) setSetupError('');
            }}
            placeholder="Ej: La Poderosa Distric…"
            style={{
              width: '100%',
              padding: '13px 14px',
              borderRadius: 14,
              border: '1.5px solid #D1D5DB',
              fontSize: 14,
              fontWeight: 700,
              boxSizing: 'border-box',
              marginBottom: 10,
            }}
          />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, marginBottom: 18 }}>
            {suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => {
                  setCreationName(sug);
                  setSetupError('');
                }}
                style={{
                  padding: '6px 11px',
                  borderRadius: 999,
                  border: creationName === sug ? '1.5px solid #B30401' : '1px solid #E5E7EB',
                  background: creationName === sug ? '#FEE2E2' : '#F9FAFB',
                  color: creationName === sug ? '#B30401' : '#374151',
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Sparkles size={11} style={{ marginRight: 4, verticalAlign: 'middle' }} />
                {sug}
              </button>
            ))}
          </div>

          {setupError && (
            <div
              style={{
                padding: '10px 12px',
                borderRadius: 12,
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                fontSize: 12.5,
                fontWeight: 700,
                marginBottom: 14,
              }}
            >
              ⚠️ {setupError}
            </div>
          )}

          <button
            type="button"
            onClick={handleStartBuilding}
            style={{
              width: '100%',
              height: 50,
              borderRadius: 16,
              border: 'none',
              background: '#B30401',
              color: '#FFFFFF',
              fontSize: 14.5,
              fontWeight: 900,
              letterSpacing: 0.4,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(179, 4, 1, 0.28)',
            }}
          >
            ¡EMPEZAR A PREPARAR!
          </button>
        </div>
      </div>
    );
  }

  // ---------------- PASO 2: CONSTRUCTOR INTERACTIVO ----------------
  const isSummaryStep = stepIdx === GROUP_STEPS.length;
  const currentGroup = GROUP_STEPS[stepIdx] || GROUP_STEPS[0];
  const currentGroupItems = isSummaryStep ? [] : (itemsByGroup[currentGroup.id] || []);

  return (
    <div className="mhs-fullscreen-modal" role="dialog" aria-modal="true" style={{ background: '#FAFAFA' }}>
      {/* Barra superior del constructor */}
      <div
        style={{
          background: '#FFFFFF',
          padding: '10px 14px',
          borderBottom: '1px solid #E5E7EB',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 'none',
              background: '#F3F4F6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
            }}
            aria-label="Cerrar Modo Chef"
          >
            <ArrowLeft size={18} color="#111827" />
          </button>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, fontWeight: 900, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              👨‍🍳 {creationName.trim() || 'MODO CHEF'}
            </div>
            <div style={{ fontSize: 11.5, fontWeight: 700, color: '#B30401' }}>
              Preparando: {activeDish.label}
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
          <button
            type="button"
            onClick={() => setSetupDone(false)}
            style={{
              padding: '6px 10px',
              borderRadius: 999,
              border: '1px solid #FECACA',
              background: '#FEF2F2',
              color: '#B30401',
              fontSize: 11.5,
              fontWeight: 800,
              cursor: 'pointer',
            }}
          >
            Cambiar
          </button>
          <button
            type="button"
            onClick={() => initializeDefaultSelection(selectedDishId)}
            style={{
              width: 34,
              height: 34,
              borderRadius: '50%',
              border: 'none',
              background: '#F3F4F6',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
            aria-label="Reiniciar ingredientes"
          >
            <RefreshCw size={15} color="#4B5563" />
          </button>
        </div>
      </div>

      {/* Escenario visual 3D con resumen en vivo */}
      <div
        style={{
          background: 'linear-gradient(180deg, #FDF2F2 0%, #FFFFFF 100%)',
          padding: '10px 16px 10px',
          borderBottom: '1px solid #F3F4F6',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 74,
            height: 74,
            borderRadius: 18,
            background: '#FBEAD8',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 6,
            flexShrink: 0,
          }}
        >
          <img src={activeDish.heroImg} alt={activeDish.label} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
        </div>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span style={{ fontSize: 11.5, fontWeight: 800, color: '#6B7280' }}>
              {selectedEntries.length} ingrediente{selectedEntries.length === 1 ? '' : 's'}
            </span>
            <span
              style={{
                padding: '3px 9px',
                borderRadius: 999,
                background: '#B30401',
                color: '#FFFFFF',
                fontSize: 12.5,
                fontWeight: 900,
              }}
            >
              {formatter.format(totalPrice)}
            </span>
          </div>
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: 4,
              marginTop: 6,
              maxHeight: 44,
              overflow: 'hidden',
            }}
          >
            {selectedEntries.map(({ item, qty }) => (
              <span
                key={item.id}
                style={{
                  fontSize: 10.5,
                  fontWeight: 700,
                  padding: '2px 7px',
                  borderRadius: 999,
                  background: '#F3F4F6',
                  color: '#374151',
                  whiteSpace: 'nowrap',
                }}
              >
                {qty > 1 ? `${qty}x ` : ''}{item.name}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Barra de pasos por grupo */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          padding: '9px 14px',
          background: '#FFFFFF',
          borderBottom: '1px solid #E5E7EB',
          flexShrink: 0,
          scrollbarWidth: 'none',
        }}
      >
        {GROUP_STEPS.map((g, idx) => {
          const active = stepIdx === idx;
          const countInGroup = (itemsByGroup[g.id] || []).reduce((acc, it) => acc + Number(quantities[it.id] || 0), 0);
          return (
            <button
              key={g.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              style={{
                padding: '7px 12px',
                borderRadius: 999,
                border: active ? 'none' : '1px solid #E5E7EB',
                background: active ? '#B30401' : '#F9FAFB',
                color: active ? '#FFFFFF' : '#374151',
                fontSize: 12,
                fontWeight: 800,
                whiteSpace: 'nowrap',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                flexShrink: 0,
              }}
            >
              <span>{g.emoji}</span>
              <span>{g.label}</span>
              {countInGroup > 0 && (
                <span
                  style={{
                    padding: '1px 6px',
                    borderRadius: 999,
                    background: active ? 'rgba(255,255,255,0.24)' : '#FEE2E2',
                    color: active ? '#FFFFFF' : '#B30401',
                    fontSize: 10.5,
                    fontWeight: 900,
                  }}
                >
                  {countInGroup}
                </span>
              )}
            </button>
          );
        })}

        <button
          type="button"
          onClick={() => setStepIdx(GROUP_STEPS.length)}
          style={{
            padding: '7px 12px',
            borderRadius: 999,
            border: isSummaryStep ? 'none' : '1px solid #E5E7EB',
            background: isSummaryStep ? '#15803D' : '#F0FDF4',
            color: isSummaryStep ? '#FFFFFF' : '#15803D',
            fontSize: 12,
            fontWeight: 800,
            whiteSpace: 'nowrap',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          ✅ Resumen
        </button>
      </div>

      {/* Lista de ingredientes del paso actual o Resumen */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '12px 16px 20px' }}>
        {!isSummaryStep ? (
          <>
            <div style={{ fontSize: 12, color: '#6B7280', fontWeight: 600, marginBottom: 10 }}>
              {currentGroup.helper}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
              {currentGroupItems.map((item) => {
                const qty = Number(quantities[item.id] || 0);
                const isBase = currentGroup.id === 'base';
                const maxQty = isBase ? 1 : Math.max(1, Math.min(10, Number(item.max_qty) || 3));
                return (
                  <div
                    key={item.id}
                    onClick={() => { if (isBase) handleSelectBase(item); }}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 11,
                      padding: '11px 13px',
                      borderRadius: 16,
                      background: '#FFFFFF',
                      border: qty > 0 ? '1.8px solid #B30401' : '1px solid #E5E7EB',
                      cursor: isBase ? 'pointer' : 'default',
                    }}
                  >
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        background: qty > 0 ? '#FEF2F2' : '#F3F4F6',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 22,
                        flexShrink: 0,
                        overflow: 'hidden',
                      }}
                    >
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      ) : (
                        getIconEmoji(item.icon_key, item.group_id)
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 800, color: '#111827' }}>{item.name}</div>
                      {item.subtitle && (
                        <div style={{ fontSize: 11, color: '#6B7280', marginTop: 1 }}>{item.subtitle}</div>
                      )}
                      <div style={{ fontSize: 12.5, fontWeight: 900, color: '#B30401', marginTop: 3 }}>
                        + {formatter.format(Number(item.price) || 0)}
                      </div>
                    </div>

                    {isBase ? (
                      <div
                        style={{
                          width: 24,
                          height: 24,
                          borderRadius: '50%',
                          border: qty > 0 ? 'none' : '1.8px solid #D1D5DB',
                          background: qty > 0 ? '#B30401' : 'transparent',
                          color: '#FFFFFF',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {qty > 0 && <Check size={14} strokeWidth={3} />}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                        <button
                          type="button"
                          disabled={qty <= 0}
                          onClick={() => handleChangeQty(item, -1)}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 9,
                            border: '1px solid #E5E7EB',
                            background: qty > 0 ? '#FFFFFF' : '#F3F4F6',
                            color: qty > 0 ? '#111827' : '#9CA3AF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: qty > 0 ? 'pointer' : 'not-allowed',
                          }}
                        >
                          <Minus size={14} />
                        </button>
                        <span style={{ minWidth: 18, textAlign: 'center', fontWeight: 900, fontSize: 14 }}>
                          {qty}
                        </span>
                        <button
                          type="button"
                          disabled={qty >= maxQty}
                          onClick={() => handleChangeQty(item, 1)}
                          style={{
                            width: 30,
                            height: 30,
                            borderRadius: 9,
                            border: 'none',
                            background: qty >= maxQty ? '#E5E7EB' : '#B30401',
                            color: qty >= maxQty ? '#9CA3AF' : '#FFFFFF',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: qty >= maxQty ? 'not-allowed' : 'pointer',
                          }}
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 18,
                padding: 15,
                border: '1px solid #E5E7EB',
              }}
            >
              <div style={{ fontSize: 14.5, fontWeight: 900, color: '#111827', marginBottom: 10 }}>
                🧾 Receta de "{creationName.trim()}"
              </div>
              {selectedEntries.map(({ item, qty, lineTotal }) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '7px 0',
                    borderBottom: '1px dashed #F3F4F6',
                    fontSize: 13,
                  }}
                >
                  <span style={{ fontWeight: 700, color: '#374151' }}>
                    {qty > 1 ? `${qty}x ` : ''}{item.name}
                  </span>
                  <strong style={{ color: '#111827' }}>{formatter.format(lineTotal)}</strong>
                </div>
              ))}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingTop: 10,
                  marginTop: 4,
                  fontSize: 15,
                  fontWeight: 900,
                }}
              >
                <span>Total creación</span>
                <span style={{ color: '#B30401' }}>{formatter.format(totalPrice)}</span>
              </div>
            </div>

            <div
              style={{
                background: '#FFFFFF',
                borderRadius: 18,
                padding: 14,
                border: '1px solid #E5E7EB',
              }}
            >
              <label style={{ display: 'block', fontSize: 12.5, fontWeight: 800, color: '#374151', marginBottom: 6 }}>
                Nota adicional para cocina (opcional)
              </label>
              <input
                type="text"
                maxLength={140}
                value={extraNote}
                onChange={(e) => setExtraNote(e.target.value)}
                placeholder="Ej: Bien asada, salsas aparte…"
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: '1px solid #D1D5DB',
                  fontSize: 13,
                  boxSizing: 'border-box',
                }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Barra inferior de acción */}
      <div
        style={{
          background: '#FFFFFF',
          padding: '11px 16px calc(12px + env(safe-area-inset-bottom))',
          borderTop: '1px solid #E5E7EB',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          flexShrink: 0,
        }}
      >
        {!isSummaryStep ? (
          <>
            <button
              type="button"
              onClick={() => setStepIdx((i) => Math.min(GROUP_STEPS.length, i + 1))}
              style={{
                flex: 1,
                height: 46,
                borderRadius: 14,
                border: '1.5px solid #B30401',
                background: '#FEF2F2',
                color: '#B30401',
                fontWeight: 800,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <span>Siguiente paso</span>
              <ArrowRight size={15} />
            </button>
            <button
              type="button"
              onClick={handleFinishCreation}
              style={{
                flex: 1.25,
                height: 46,
                borderRadius: 14,
                border: 'none',
                background: '#B30401',
                color: '#FFFFFF',
                fontWeight: 900,
                fontSize: 13,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                cursor: 'pointer',
              }}
            >
              <ShoppingBag size={15} />
              <span>Agregar · {formatter.format(totalPrice)}</span>
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={handleFinishCreation}
            style={{
              width: '100%',
              height: 48,
              borderRadius: 15,
              border: 'none',
              background: '#B30401',
              color: '#FFFFFF',
              fontWeight: 900,
              fontSize: 14.5,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              cursor: 'pointer',
              boxShadow: '0 6px 16px rgba(179, 4, 1, 0.28)',
            }}
          >
            <ShoppingBag size={17} />
            <span>Agregar al pedido · {formatter.format(totalPrice)}</span>
          </button>
        )}
      </div>

      {/* Diálogo de éxito "¡CREACIÓN TERMINADA!" */}
      {successDialog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 10030,
            background: 'rgba(0,0,0,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 20,
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: 360,
              background: '#FFFFFF',
              borderRadius: 24,
              padding: 24,
              textAlign: 'center',
              boxShadow: '0 16px 40px rgba(0,0,0,0.25)',
            }}
          >
            <div style={{ height: 88, display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
              <img src={successDialog.heroImg} alt="" style={{ maxHeight: 88, objectFit: 'contain' }} />
            </div>
            <div style={{ fontSize: 18, fontWeight: 900, color: '#111827', marginBottom: 6 }}>
              ¡CREACIÓN TERMINADA!
            </div>
            <p style={{ margin: '0 0 20px', fontSize: 13, color: '#4B5563', lineHeight: 1.45 }}>
              <strong>"{successDialog.title}"</strong> ({successDialog.dishLabel}) fue agregada a tu pedido por{' '}
              <strong>{formatter.format(successDialog.totalPrice)}</strong>.
            </p>
            <button
              type="button"
              onClick={() => {
                setSuccessDialog(null);
                onClose?.();
                onOpenCart?.();
              }}
              style={{
                width: '100%',
                height: 46,
                borderRadius: 14,
                border: 'none',
                background: '#B30401',
                color: '#FFFFFF',
                fontWeight: 900,
                fontSize: 14,
                cursor: 'pointer',
                marginBottom: 8,
              }}
            >
              Ver mi pedido
            </button>
            <button
              type="button"
              onClick={() => {
                setSuccessDialog(null);
                setSetupDone(false);
                setSelectedDishId(null);
                setCreationName('');
                setQuantities({});
              }}
              style={{
                width: '100%',
                padding: '10px 12px',
                border: 'none',
                background: 'transparent',
                color: '#6B7280',
                fontWeight: 700,
                fontSize: 12.5,
                cursor: 'pointer',
              }}
            >
              Preparar otra creación desde cero
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
