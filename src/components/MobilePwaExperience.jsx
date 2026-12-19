import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Bike,
  ChevronDown,
  ChevronRight,
  Clock,
  Eye,
  Flame,
  Gamepad2,
  MapPin,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Star,
  Store,
  User,
  Users,
  UtensilsCrossed,
  X,
  Zap,
} from 'lucide-react';
import { API_URL } from '../config/api';
import { smartTitleCase, smartAddressCase } from '../utils/textFormat';
import homeCardChefImg from '../assets/mobile/home_card_chef.png';
import homeCardJugarImg from '../assets/mobile/home_card_jugar.png';
import ModoChefModal from './ModoChefModal';
import TriviaGameModal from './TriviaGameModal';
import './MobileHomeShowcase.css';
import './MobilePwaExperience.css';

const ALLOWED_EMOJIS = ['🔥', '❤️', '😍', '🍔', '👏', '😂'];

function getShortFirstName(fullName) {
  const trimmed = smartTitleCase(fullName);
  if (!trimmed) return 'Cliente';
  const first = trimmed.split(/\s+/)[0];
  return first.length > 11 ? `${first.slice(0, 10)}…` : first;
}

function getInitials(fullName) {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return 'DH';
  const parts = trimmed.split(/\s+/);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatTimeAgo(isoStr) {
  if (!isoStr) return 'Hoy';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoStr).getTime()) / 1000));
  if (diffSec < 60) return 'Ahora';
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `Hace ${mins} min`;
  const hrs = Math.floor(mins / 60);
  return `Hace ${hrs} h`;
}

export default function MobilePwaExperience({
  products = [],
  categories = [],
  searchQuery = '',
  setSearchQuery,
  appBanners = [],
  appBannerInterval = 4,
  catalogRevision = 0,
  announcement = null,
  chefConfig = null,
  chefItems = [],
  settings = {},
  logoImg,
  isOpen = false,
  formatter,
  cart = [],
  cartTotalItems = 0,
  isCartOpen = false,
  isOverlayOpen = false,
  customer,
  setCustomer,
  latestOrder = null,
  onSelectProduct,
  onQuickAddProduct,
  onOpenCart,
  onOpenSchedule,
  onOpenTracking,
  onTrackCustomOrder,
  onAddChefToCart,
}) {
  // Pestañas inferiores de distric_mobile (sin Cuenta / Login):
  // 'menu' | 'jugar' | 'rastrear' | 'comunidad'
  const [activeTab, setActiveTab] = useState('menu');
  const [isNavCollapsed, setIsNavCollapsed] = useState(false);
  const [isTriviaPlaying, setIsTriviaPlaying] = useState(false);
  const lastScrollY = useRef(0);

  // Modales y hojas inferiores estilo distric_mobile
  const [chefModalOpen, setChefModalOpen] = useState(false);
  const [createSheetOpen, setCreateSheetOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);
  const [addressSheetOpen, setAddressSheetOpen] = useState(false);
  const [toastMsg, setToastMsg] = useState('');
  const toastTimerRef = useRef(null);

  // Categoría activa independiente en móvil (inicia en "" = "Todos", igual que distric_mobile)
  const [activeCategory, setActiveCategory] = useState('');

  // Filtros avanzados de distric_mobile
  const [sortBy, setSortBy] = useState('default'); // 'default' | 'popular' | 'price_asc' | 'price_desc'
  const [maxPriceFilter, setMaxPriceFilter] = useState(null);
  const [onlyFeaturedFilter, setOnlyFeaturedFilter] = useState(false);

  // Estado borrador dentro del FilterSheet
  const [draftSort, setDraftSort] = useState('default');
  const [draftMaxPrice, setDraftMaxPrice] = useState(null);
  const [draftOnlyFeatured, setDraftOnlyFeatured] = useState(false);
  const [draftCategory, setDraftCategory] = useState('');

  // Bandeja de notificaciones local (igual a NotificationsSheet de distric_mobile)
  const [notifications, setNotifications] = useState([
    {
      id: '1',
      title: '¡Bienvenido a Distric House!',
      body: 'Disfruta de las mejores hamburguesas, perros y salchipapas preparadas al instante.',
      time: 'Hace 5 min',
      color: '#B30401',
      isRead: false,
    },
    {
      id: '2',
      title: 'Modo Chef 3D Disponible',
      body: 'Arma tu hamburguesa, perro o salchipapa a tu gusto y ponle tu propio nombre.',
      time: 'Hoy',
      color: '#D97706',
      isRead: false,
    },
    {
      id: '3',
      title: 'Seguimiento en Vivo Activado',
      body: 'Al confirmar tu pedido podrás seguir el estado de cocina y el recorrido del domiciliario en vivo.',
      time: 'Hoy',
      color: '#16A34A',
      isRead: true,
    },
  ]);

  // Rastreo invitado en pestaña Rastrear
  const [lookupId, setLookupId] = useState(latestOrder?.id ? String(latestOrder.id) : '');
  const [lookupPhone, setLookupPhone] = useState(latestOrder?.phone ? String(latestOrder.phone) : '');

  // Pestaña Comunidad
  const [communityFeedTab, setCommunityFeedTab] = useState(0); // 0 = Para ti, 1 = Recientes

  const showInfoToast = useCallback((msg) => {
    setToastMsg(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastMsg(''), 3200);
  }, []);

  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);

  // Efecto reactivo al scroll para contraer/expandir la barra inferior flotante igual que HomeScreen
  useEffect(() => {
    const onScroll = () => {
      const cur = window.scrollY || 0;
      const delta = cur - lastScrollY.current;
      if (delta > 8 && cur > 40) {
        setIsNavCollapsed(true);
      } else if (delta < -8 || cur <= 20) {
        setIsNavCollapsed(false);
      }
      lastScrollY.current = cur;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleSelectTab = (nextTab) => {
    if (nextTab === activeTab) return;
    if (activeTab === 'jugar' && isTriviaPlaying) {
      if (!window.confirm('Tienes una partida de Trivia en curso. ¿Deseas salir de la ronda?')) {
        return;
      }
      setIsTriviaPlaying(false);
    }
    setActiveTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // ---------------- HISTORIAS PÚBLICAS DE LA COMUNIDAD (SIN LOGIN EN PWA) ----------------
  const [storyGroups, setStoryGroups] = useState([]);
  const [loadingStories, setLoadingStories] = useState(false);
  const [viewerState, setViewerState] = useState(null);
  const [storyProgress, setStoryProgress] = useState(0);

  const loadStories = useCallback(async () => {
    setLoadingStories(true);
    try {
      const res = await fetch(`${API_URL}/stories?limit=30&offset=0`, {
        headers: { 'X-Client-Platform': 'web' },
      });
      if (!res.ok) return;
      const data = await res.json();
      setStoryGroups(Array.isArray(data.groups) ? data.groups : []);
    } catch {
      // Silencioso en caso de red intermitente
    } finally {
      setLoadingStories(false);
    }
  }, []);

  useEffect(() => {
    loadStories();
  }, [loadStories, catalogRevision]);

  const activeViewerGroup = viewerState?.groups?.[viewerState.groupIndex] || null;
  const activeStory = activeViewerGroup?.stories?.[viewerState?.storyIndex || 0] || null;

  const advanceViewerStory = useCallback((dir = 1) => {
    setViewerState((prev) => {
      if (!prev) return null;
      const curGroup = prev.groups[prev.groupIndex];
      if (!curGroup) return null;
      const nextStoryIdx = prev.storyIndex + dir;
      if (nextStoryIdx >= 0 && nextStoryIdx < curGroup.stories.length) {
        return { ...prev, storyIndex: nextStoryIdx };
      }
      const nextGroupIdx = prev.groupIndex + dir;
      if (nextGroupIdx >= 0 && nextGroupIdx < prev.groups.length) {
        const targetGroup = prev.groups[nextGroupIdx];
        return {
          ...prev,
          groupIndex: nextGroupIdx,
          storyIndex: dir > 0 ? 0 : Math.max(0, (targetGroup.stories?.length || 1) - 1),
        };
      }
      return null;
    });
    setStoryProgress(0);
  }, []);

  useEffect(() => {
    if (!activeStory) return undefined;
    setStoryProgress(0);
    if (activeStory.media_type === 'video') return undefined;
    const durationMs = 6000;
    const stepMs = 100;
    let elapsed = 0;
    const timer = setInterval(() => {
      elapsed += stepMs;
      setStoryProgress(Math.min(100, (elapsed / durationMs) * 100));
      if (elapsed >= durationMs) {
        clearInterval(timer);
        advanceViewerStory(1);
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [activeStory?.id, activeStory?.media_type, advanceViewerStory]);

  const handleOpenCommunityGroup = (idx) => {
    if (idx < 0 || idx >= storyGroups.length) return;
    setStoryProgress(0);
    setViewerState({
      groups: storyGroups,
      groupIndex: idx,
      storyIndex: 0,
    });
  };

  // ---------------- BANNERS DE PROMO APP ----------------
  const effectiveBanners = useMemo(() => {
    if (Array.isArray(appBanners) && appBanners.length > 0) {
      return appBanners.map((b, idx) => {
        const imageUrl = b.image_url || b.image || '';
        return {
          id: b.id || `app_banner_${idx}`,
          imageUrl,
          tag: b.tag || b.cta_label || 'PROMO APP',
          title: imageUrl ? (b.title || '') : (b.title || b.body || 'Promoción Especial Distric House'),
          ctaUrl: b.cta_url || b.cta_link || '',
        };
      });
    }
    if (announcement && (announcement.is_active || announcement.is_visible)) {
      return [{
        id: announcement.id || 'ann_fallback',
        imageUrl: announcement.image_url || '',
        tag: 'PROMO APP',
        title: announcement.title || announcement.body || 'Especial Distric House',
        ctaUrl: announcement.cta_url || '',
      }];
    }
    return [];
  }, [appBanners, announcement]);

  const [promoIdx, setPromoIdx] = useState(0);
  const promoTouchStartX = useRef(0);

  useEffect(() => {
    if (promoIdx >= effectiveBanners.length && effectiveBanners.length > 0) {
      setPromoIdx(0);
    }
  }, [effectiveBanners.length, promoIdx]);

  useEffect(() => {
    if (activeTab !== 'menu' || effectiveBanners.length <= 1) return undefined;
    const sec = Math.max(3, Number(appBannerInterval) || 4);
    const timer = setInterval(() => {
      setPromoIdx((cur) => (cur + 1) % effectiveBanners.length);
    }, sec * 1000);
    return () => clearInterval(timer);
  }, [activeTab, effectiveBanners.length, appBannerInterval]);

  // ---------------- TOP 5 LO MÁS VENDIDO ----------------
  const activeMenuProducts = useMemo(
    () => (products || []).filter((p) => String(p.status || 'Activo').toLowerCase() !== 'inactivo'),
    [products]
  );

  const bestSellers = useMemo(() => {
    return activeMenuProducts
      .filter((p) => {
        if (String(p.category || '').toLowerCase() === 'adicionales') return false;
        if (p.track_stock && Number(p.stock) <= 0) return false;
        return true;
      })
      .sort((a, b) => {
        const diff = (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0);
        if (diff !== 0) return diff;
        if (Boolean(b.is_featured) !== Boolean(a.is_featured)) return b.is_featured ? 1 : -1;
        return String(a.title || '').localeCompare(String(b.title || ''), 'es');
      })
      .slice(0, 5);
  }, [activeMenuProducts]);

  const [bestIdx, setBestIdx] = useState(0);
  const bestTouchStartX = useRef(0);

  useEffect(() => {
    if (activeTab !== 'menu' || bestSellers.length <= 1) return undefined;
    const timer = setInterval(() => {
      setBestIdx((cur) => (cur + 1) % bestSellers.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [activeTab, bestSellers.length]);

  // ---------------- CATEGORÍAS Y FILTRADO ESTILO CATALOG_VIEW.DART ----------------
  const normalizedCategories = useMemo(() => {
    return (categories || [])
      .filter((c) => c && c.id !== 'all')
      .map((c) => ({ id: String(c.id), name: String(c.name || c.id) }));
  }, [categories]);

  const hasExtraFilters = sortBy !== 'default' || maxPriceFilter !== null || onlyFeaturedFilter;
  const isSearching = searchQuery.trim().length > 0;

  const filteredMobileProducts = useMemo(() => {
    let list = [...activeMenuProducts];

    if (isSearching) {
      const q = searchQuery.trim().toLowerCase();
      list = list.filter((p) => (
        String(p.title || '').toLowerCase().includes(q)
        || String(p.description || '').toLowerCase().includes(q)
        || String(p.category || '').toLowerCase().includes(q)
      ));
    } else if (activeCategory) {
      if (activeCategory === 'featured') {
        list = list.filter((p) => Boolean(p.is_featured));
      } else {
        list = list.filter((p) => (
          String(p.category || '').toLowerCase() === String(activeCategory).toLowerCase()
          || String(p.category_id || '') === String(activeCategory)
        ));
      }
    }

    if (maxPriceFilter !== null) {
      list = list.filter((p) => Number(p.price || 0) <= maxPriceFilter);
    }

    if (onlyFeaturedFilter) {
      list = list.filter((p) => Boolean(p.is_featured));
    }

    if (sortBy === 'popular') {
      list.sort((a, b) => (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0));
    } else if (sortBy === 'price_asc') {
      list.sort((a, b) => (Number(a.price) || 0) - (Number(b.price) || 0));
    } else if (sortBy === 'price_desc') {
      list.sort((a, b) => (Number(b.price) || 0) - (Number(a.price) || 0));
    }

    return list;
  }, [activeMenuProducts, isSearching, searchQuery, activeCategory, maxPriceFilter, onlyFeaturedFilter, sortBy]);

  // Secciones destacadas justo debajo del Banner Promo APP: Combos Distric -> Combos Salchipapa -> Lo más vendido
  const combosDistricItems = useMemo(() => {
    const exact = activeMenuProducts.filter((p) => String(p.category || '').trim().toLowerCase() === 'combos distric');
    if (exact.length > 0) return exact;
    return activeMenuProducts.filter((p) => {
      const cat = String(p.category || '').toLowerCase();
      const title = String(p.title || '').toLowerCase();
      return (cat.includes('combo') || title.includes('combo')) && !cat.includes('salchi') && !title.includes('salchi');
    });
  }, [activeMenuProducts]);

  const combosSalchipapaItems = useMemo(() => {
    return activeMenuProducts.filter((p) => {
      const cat = String(p.category || '').trim().toLowerCase();
      const title = String(p.title || '').toLowerCase();
      return cat === 'combo salchipapa'
        || cat === 'combos salchipapa'
        || ((cat.includes('salchi') || title.includes('salchi')) && (cat.includes('combo') || title.includes('combo')));
    });
  }, [activeMenuProducts]);

  // Secciones restantes del menú (sin repetir Combos Distric ni Combos Salchipapa abajo en modo "Todos")
  const homeCategorySections = useMemo(() => {
    if (isSearching || activeCategory || hasExtraFilters) return [];
    const sections = [];
    const usedIds = new Set([
      ...combosDistricItems.map((p) => p.id),
      ...combosSalchipapaItems.map((p) => p.id),
    ]);

    const pushSection = (title, items, isCompact = false) => {
      if (!items.length) return;
      items.forEach((p) => usedIds.add(p.id));
      sections.push({ title, items, isCompact });
    };

    // 1. Combos Burger
    const comboBurgers = filteredMobileProducts.filter((p) => {
      if (usedIds.has(p.id)) return false;
      const cat = String(p.category || '').toLowerCase();
      const title = String(p.title || '').toLowerCase();
      const isCombo = cat.includes('combo') || title.includes('combo');
      const isSalchi = cat.includes('salchi') || title.includes('salchi');
      const isDog = cat.includes('dog') || cat.includes('perro') || title.includes('dog') || title.includes('perro');
      const isBurger = cat.includes('burger') || cat.includes('buger') || title.includes('burger');
      return isCombo && (isBurger || (!isSalchi && !isDog));
    });
    pushSection('Combos Burger', comboBurgers, false);

    // 2. Bebidas
    const bebidas = filteredMobileProducts.filter((p) => {
      if (usedIds.has(p.id)) return false;
      const cat = String(p.category || '').toLowerCase();
      return cat === 'bebidas' || cat.includes('bebida');
    });
    pushSection('Bebidas', bebidas, true);

    // 3. Combos Dog
    const comboDogs = filteredMobileProducts.filter((p) => {
      if (usedIds.has(p.id)) return false;
      const cat = String(p.category || '').toLowerCase();
      const title = String(p.title || '').toLowerCase();
      return (cat.includes('dog') || cat.includes('perro') || title.includes('dog')) && (cat.includes('combo') || title.includes('combo'));
    });
    pushSection('Combos Dog', comboDogs, false);

    // 4. Demás categorías en su orden
    const remaining = filteredMobileProducts.filter((p) => !usedIds.has(p.id));
    const orderedCats = [];
    for (const p of remaining) {
      if (p.category && !orderedCats.includes(p.category)) {
        orderedCats.push(p.category);
      }
    }
    for (const catName of orderedCats) {
      const catItems = remaining.filter((p) => p.category === catName);
      pushSection(catName, catItems, String(catName).toLowerCase().includes('bebida'));
    }

    return sections;
  }, [filteredMobileProducts, isSearching, activeCategory, hasExtraFilters, combosDistricItems, combosSalchipapaItems]);

  const deliveryCostNum = Math.max(0, Number(settings?.delivery_cost || 0));
  const unreadNotifsCount = notifications.filter((n) => !n.isRead).length;
  const currentBanner = effectiveBanners[promoIdx % Math.max(1, effectiveBanners.length)] || null;
  const currentBestSeller = bestSellers[bestIdx % Math.max(1, bestSellers.length)] || null;

  const normalizeMatchText = (str) => String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

  const resolveBannerProduct = useCallback((banner) => {
    if (!banner || !activeMenuProducts.length) return null;
    const available = activeMenuProducts.filter(
      (p) => !(p.track_stock && Number(p.stock) <= 0) && p.status !== 'Agotado'
    );
    const pool = available.length > 0 ? available : activeMenuProducts;

    const rawUrl = String(banner.ctaUrl || '').trim();
    // 1. Vínculo directo a producto: /producto/<id> o ?producto=<id>
    const directMatch = rawUrl.match(/\/producto\/([^/?#]+)/i) || rawUrl.match(/[?&]producto=([^&#]+)/i);
    if (directMatch?.[1]) {
      const targetId = decodeURIComponent(directMatch[1]).trim();
      const foundById = activeMenuProducts.find((p) => String(p.id) === targetId);
      if (foundById) return foundById;
    }

    // 2. Coincidencia directa con el nombre de un producto en el título o destino del banner
    const normTitle = normalizeMatchText(banner.title);
    const normUrl = normalizeMatchText(rawUrl.replace(/^\/categoria\//i, ''));
    const byExactName = pool.find((p) => {
      const pName = normalizeMatchText(p.title);
      return pName && (pName === normTitle || pName === normUrl || (pName.length >= 6 && normTitle.includes(pName)));
    });
    if (byExactName) return byExactName;

    // 3. Coincidencia por categoría promocionada (abre el producto estrella / más vendido de esa promo)
    const combinedHint = `${normUrl} ${normTitle}`;
    const pickTop = (list) => [...list].sort((a, b) => (
      (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0)
    ))[0] || null;

    if (combinedHint.includes('salchi')) {
      const isComboHint = combinedHint.includes('combo');
      const salchiMatches = pool.filter((p) => {
        const c = normalizeMatchText(p.category);
        const t = normalizeMatchText(p.title);
        const hasSalchi = c.includes('salchi') || t.includes('salchi');
        return isComboHint ? (hasSalchi && (c.includes('combo') || t.includes('combo'))) : hasSalchi;
      });
      if (salchiMatches.length) return pickTop(salchiMatches);
    }

    if (combinedHint.includes('combo') && (combinedHint.includes('burger') || combinedHint.includes('buger') || combinedHint.includes('distric'))) {
      const comboBurgerMatches = pool.filter((p) => {
        const c = normalizeMatchText(p.category);
        const t = normalizeMatchText(p.title);
        return (c.includes('combo') || t.includes('combo')) && !c.includes('salchi') && !t.includes('salchi');
      });
      if (comboBurgerMatches.length) return pickTop(comboBurgerMatches);
    }

    if (combinedHint.includes('perro') || combinedHint.includes('dog')) {
      const dogMatches = pool.filter((p) => {
        const c = normalizeMatchText(p.category);
        const t = normalizeMatchText(p.title);
        return c.includes('perro') || c.includes('dog') || t.includes('dog');
      });
      if (dogMatches.length) return pickTop(dogMatches);
    }

    if (combinedHint.includes('burger') || combinedHint.includes('hamburguesa')) {
      const burgerMatches = pool.filter((p) => {
        const c = normalizeMatchText(p.category);
        const t = normalizeMatchText(p.title);
        return c.includes('hamburguesa') || c.includes('burger') || t.includes('burger');
      });
      if (burgerMatches.length) return pickTop(burgerMatches);
    }

    return bestSellers[0] || pool[0] || null;
  }, [activeMenuProducts, bestSellers]);

  const currentBannerProduct = useMemo(
    () => resolveBannerProduct(currentBanner),
    [currentBanner, resolveBannerProduct]
  );

  const handleTapPromoBanner = useCallback((banner) => {
    if (!banner) return;
    if (Number.isInteger(Number(banner.id)) && Number(banner.id) > 0) {
      fetch(`${API_URL}/announcements/${banner.id}/click`, { method: 'POST', keepalive: true }).catch(() => {});
    }
    const targetProduct = resolveBannerProduct(banner);
    if (targetProduct) {
      onSelectProduct?.(targetProduct);
    }
  }, [resolveBannerProduct, onSelectProduct]);

  const addressSummaryLabel = useMemo(() => {
    if (customer?.deliveryType === 'recoger') {
      return 'Recoger en el local';
    }
    const parts = [customer?.address, customer?.barrio].map((s) => String(s || '').trim()).filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : 'Seleccionar tu dirección';
  }, [customer?.deliveryType, customer?.address, customer?.barrio]);

  const renderProductCard = (product, { inSlider = false, isCompact = false } = {}) => {
    const isSoldOut = (product.track_stock && Number(product.stock) <= 0) || product.status === 'Agotado';
    const hasDiscount = Boolean(product.has_discount) && Number(product.original_price) > Number(product.price);
    const discountPct = hasDiscount
      ? (product.discount_percent || Math.round(((Number(product.original_price) - Number(product.price)) / Number(product.original_price)) * 100))
      : 0;
    const cartMatch = (cart || []).filter((c) => c.id === product.id);
    const qtyInCart = cartMatch.reduce((acc, c) => acc + Number(c.qty || 0), 0);

    return (
      <div
        key={product.id}
        className={`dm-pwa-pcard ${inSlider ? 'in-slider' : 'in-grid'} ${isCompact ? 'is-compact' : ''} ${product.is_featured ? 'is-featured' : ''}`}
        onClick={() => onSelectProduct?.(product)}
      >
        <div className="dm-pwa-pcard-media">
          {product.image ? (
            <img src={product.image} alt={product.title} className="dm-pwa-pcard-img" loading="lazy" decoding="async" />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30 }}>
              🍔
            </div>
          )}
          <div className="dm-pwa-pcard-shade" />

          <div className="dm-pwa-pcard-badges">
            <div>
              {product.is_featured && (
                <span className="dm-pwa-top-badge">
                  <Star size={10} fill="#000000" color="#000000" /> TOP
                </span>
              )}
            </div>
            {hasDiscount && (
              <span className="dm-pwa-off-badge">-{discountPct}%</span>
            )}
          </div>

          {isSoldOut && (
            <div className="dm-pwa-soldout-mask">
              <span className="dm-pwa-soldout-pill">Agotado</span>
            </div>
          )}
        </div>

        <div className="dm-pwa-pcard-body">
          <h4 className="dm-pwa-pcard-title">{smartTitleCase(product.title)}</h4>
          {!isCompact && String(product.description || '').trim() && (
            <p className="dm-pwa-pcard-desc">
              {product.description}
            </p>
          )}
          <div className="dm-pwa-pcard-foot">
            <div className="dm-pwa-pcard-price-col">
              {hasDiscount && (
                <span className="dm-pwa-pcard-old-price">{formatter.format(product.original_price)}</span>
              )}
              <span className="dm-pwa-pcard-price">{formatter.format(product.price)}</span>
            </div>
            <button
              type="button"
              className="dm-pwa-pcard-add"
              disabled={isSoldOut}
              onClick={(e) => {
                e.stopPropagation();
                onQuickAddProduct?.(product);
              }}
              aria-label={`Agregar ${product.title}`}
            >
              {qtyInCart > 0 ? (
                <span style={{ fontSize: 11, fontWeight: 900 }}>{qtyInCart}</span>
              ) : (
                <Plus size={isCompact ? 14 : 16} strokeWidth={2.8} />
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  // Momentos públicos para la pestaña Comunidad
  const communityMoments = useMemo(() => {
    const list = [];
    storyGroups.forEach((group, gIdx) => {
      (group.stories || []).forEach((st) => {
        list.push({ story: st, group, groupIndex: gIdx });
      });
    });
    if (communityFeedTab === 1) {
      list.sort((a, b) => new Date(b.story.created_at || 0) - new Date(a.story.created_at || 0));
    } else {
      list.sort((a, b) => (
        ((Number(b.story.reactions_count) || 0) * 3 + (Number(b.story.views_count) || 0))
        - ((Number(a.story.reactions_count) || 0) * 3 + (Number(a.story.views_count) || 0))
      ));
    }
    return list;
  }, [storyGroups, communityFeedTab]);

  const isDevMobileFrame = typeof window !== 'undefined' && window.location.search.includes('frame=mobile');

  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const tone = activeTab === 'comunidad' ? '#0F172A' : '#F0CDCC';
    const metas = document.querySelectorAll('meta[name="theme-color"]');
    metas.forEach((m) => {
      if (!m.media || m.media.includes('max-width')) {
        m.setAttribute('content', tone);
      }
    });
    document.documentElement.style.backgroundColor = tone;
    document.body.style.backgroundColor = tone;
    return () => {
      document.documentElement.style.backgroundColor = '';
      document.body.style.backgroundColor = '';
    };
  }, [activeTab]);

  return (
    <div className={`dm-pwa-root ${isDevMobileFrame ? 'in-dev-frame' : ''}`}>
      {/* Degradado superior continuo igual a HomeScreen de distric_mobile */}
      <div className={`dm-pwa-top-gradient ${activeTab !== 'menu' || isSearching ? 'is-compact' : ''}`} />

      <div className="dm-pwa-content-layer">
        {/* CABECERA SUPERIOR (AppBar de distric_mobile SIN botón de login/registro) */}
        {activeTab !== 'comunidad' && (
          <header>
            <div className="dm-pwa-appbar">
              <img
                src={settings?.web_logo || logoImg}
                alt={settings?.restaurant_name || 'Distric House'}
                className="dm-pwa-brand-logo"
                onClick={() => handleSelectTab('menu')}
              />

              <div className="dm-pwa-appbar-actions">
                <button
                  type="button"
                  className="dm-pwa-icon-btn"
                  onClick={() => setNotificationsOpen(true)}
                  aria-label="Notificaciones"
                >
                  <Bell size={20} />
                  {unreadNotifsCount > 0 && <span className="dm-pwa-notif-dot" />}
                </button>

                <button
                  type="button"
                  className="dm-pwa-icon-btn"
                  onClick={onOpenCart}
                  aria-label="Ver pedido"
                >
                  <ShoppingBag size={20} />
                  {cartTotalItems > 0 && <span className="dm-pwa-cart-badge">{cartTotalItems}</span>}
                </button>

                <button
                  type="button"
                  className={`dm-pwa-status-pill ${isOpen ? 'is-open' : 'is-closed'}`}
                  onClick={onOpenSchedule}
                >
                  <span
                    className="dm-pwa-status-dot"
                    style={{ backgroundColor: isOpen ? '#16A34A' : '#DC2626' }}
                  />
                  <span>{isOpen ? 'Abierto' : 'Cerrado'}</span>
                </button>
              </div>
            </div>

            {/* Dirección directamente debajo del logo superior izquierdo, SIN cuadro blanco */}
            <div className="dm-pwa-address-row">
              <button
                type="button"
                className="dm-pwa-address-btn"
                onClick={() => setAddressSheetOpen(true)}
              >
                <MapPin size={14} color="#B30401" style={{ flexShrink: 0 }} />
                <span className="dm-pwa-address-text">
                  <strong style={{ fontWeight: 800 }}>Entregar en: </strong>
                  <span style={{ fontWeight: 600, color: '#4B5563' }}>{addressSummaryLabel}</span>
                </span>
                <ChevronDown size={16} color="#111827" style={{ flexShrink: 0 }} />
              </button>
            </div>

            {/* Buscador ovalado blanco + botón de filtro circular (solo en pestaña Menú) */}
            {activeTab === 'menu' && (
              <div className="dm-pwa-search-row">
                <div className="dm-pwa-search-pill">
                  <Search size={20} color="#B30401" style={{ flexShrink: 0 }} />
                  <input
                    type="text"
                    className="dm-pwa-search-input"
                    placeholder="¿Qué se te antoja hoy?"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery?.(e.target.value)}
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      className="dm-pwa-search-clear"
                      onClick={() => setSearchQuery?.('')}
                      aria-label="Limpiar búsqueda"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className={`dm-pwa-filter-btn ${hasExtraFilters || activeCategory ? 'is-active' : ''}`}
                  onClick={() => {
                    setDraftSort(sortBy);
                    setDraftMaxPrice(maxPriceFilter);
                    setDraftOnlyFeatured(onlyFeaturedFilter);
                    setDraftCategory(activeCategory || '');
                    setFilterSheetOpen(true);
                  }}
                  aria-label="Filtrar y ordenar"
                >
                  <SlidersHorizontal size={19} />
                </button>
              </div>
            )}
          </header>
        )}

        {/* ====================================================================
            PESTAÑA 0: MENÚ (CatalogView de distric_mobile)
            ==================================================================== */}
        {activeTab === 'menu' && (
          <div>
            {!isSearching && (
              <>
                {/* 1. BANDEJA DE HISTORIAS DE LA COMUNIDAD (24H) */}
                <section className="mhs-stories-wrap" aria-label="Historias de la comunidad">
                  <div className="mhs-stories-header">
                    <div className="mhs-stories-title-group">
                      <Zap size={16} color="#B30401" fill="#B30401" />
                      <span className="mhs-stories-title">Historias de la Comunidad</span>
                      <span className="mhs-stories-24h-pill">24h</span>
                    </div>
                    <button
                      type="button"
                      className="mhs-stories-refresh-btn"
                      onClick={loadStories}
                      disabled={loadingStories}
                    >
                      <RefreshCw size={13} className={loadingStories ? 'animate-spin' : ''} />
                      <span>Actualizar</span>
                    </button>
                  </div>

                  <div className="mhs-stories-track">
                    <div className="mhs-story-tile">
                      <div className="mhs-story-ring-wrap">
                        <div
                          role="button"
                          tabIndex={0}
                          onClick={() => showInfoToast('📸 Próximamente podrás subir tus historias desde la Web App.')}
                          onKeyDown={(e) => { if (e.key === 'Enter') showInfoToast('📸 Próximamente podrás subir tus historias desde la Web App.'); }}
                          className="mhs-story-ring"
                        >
                          <div className="mhs-story-ring-inner">
                            <div className="mhs-story-avatar-fallback">
                              <User size={22} color="#B30401" />
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="mhs-story-add-badge"
                          onClick={() => showInfoToast('📸 Próximamente podrás subir tus historias desde la Web App.')}
                          aria-label="Tu historia"
                        >
                          <Plus size={14} strokeWidth={3} />
                        </button>
                      </div>
                      <span
                        className="mhs-story-label"
                        onClick={() => showInfoToast('📸 Próximamente podrás subir tus historias desde la Web App.')}
                      >
                        Tu historia
                      </span>
                    </div>

                    {storyGroups.map((group, idx) => {
                      const authorName = group.author?.name || 'Cliente';
                      return (
                        <button
                          key={group.author?.id || idx}
                          type="button"
                          className="mhs-story-tile"
                          onClick={() => handleOpenCommunityGroup(idx)}
                        >
                          <div className="mhs-story-ring-wrap">
                            <div className="mhs-story-ring is-unseen">
                              <div className="mhs-story-ring-inner">
                                {group.author?.avatar_url ? (
                                  <img src={group.author.avatar_url} alt={authorName} className="mhs-story-avatar-img" />
                                ) : (
                                  <div className="mhs-story-avatar-fallback">{getInitials(authorName)}</div>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="mhs-story-label">{getShortFirstName(authorName)}</span>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* 2. DOS CUADROS GRANDES 3D: MODO CHEF (NO DISPONIBLE TODAVÍA) Y JUGAR */}
                <section className="mhs-quick-cards-row" aria-label="Modo Chef y Jugar">
                  <button
                    type="button"
                    className="mhs-quick-card is-chef"
                    onClick={() => showInfoToast('👨‍🍳 Modo Chef no está disponible todavía. ¡Muy pronto podrás armar tu creación!')}
                  >
                    <div className="mhs-quick-card-img-wrap">
                      <img src={homeCardChefImg} alt="Modo Chef" className="mhs-quick-card-img" />
                    </div>
                    <span className="mhs-quick-card-label">Modo Chef</span>
                    <span className="dm-pwa-soon-pill">No disponible</span>
                  </button>

                  <button
                    type="button"
                    className="mhs-quick-card is-play"
                    onClick={() => handleSelectTab('jugar')}
                  >
                    <div className="mhs-quick-card-img-wrap">
                      <img src={homeCardJugarImg} alt="Jugar" className="mhs-quick-card-img" />
                    </div>
                    <span className="mhs-quick-card-label">Jugar</span>
                  </button>
                </section>

                {/* 3. TIRA INFORMATIVA: ENTREGA · ENVÍO · CALIFICACIÓN */}
                <section className="dm-pwa-metrics-card" aria-label="Información de entrega">
                  <div className="dm-pwa-metric-col">
                    <div className="dm-pwa-metric-icon" style={{ background: 'rgba(179, 4, 1, 0.09)', color: '#B30401' }}>
                      <Clock size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="dm-pwa-metric-label">Entrega</div>
                      <div className="dm-pwa-metric-val">
                        {(() => {
                          const raw = String(settings?.prep_time || '').trim();
                          if (!raw) return '30 - 45 min';
                          return /^\d+(\s*-\s*\d+)?$/.test(raw) ? `${raw} min` : raw;
                        })()}
                      </div>
                    </div>
                  </div>

                  <div className="dm-pwa-metric-divider" />

                  <div className="dm-pwa-metric-col">
                    <div className="dm-pwa-metric-icon" style={{ background: 'rgba(22, 163, 74, 0.1)', color: '#16A34A' }}>
                      <Bike size={16} />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="dm-pwa-metric-label">Envío</div>
                      <div className="dm-pwa-metric-val">
                        {deliveryCostNum > 0 ? formatter.format(deliveryCostNum) : 'Gratis'}
                      </div>
                    </div>
                  </div>

                  <div className="dm-pwa-metric-divider" />

                  <div className="dm-pwa-metric-col">
                    <div className="dm-pwa-metric-icon" style={{ background: 'rgba(217, 119, 6, 0.12)', color: '#D97706' }}>
                      <Star size={16} fill="#D97706" />
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div className="dm-pwa-metric-label">Calificación</div>
                      <div className="dm-pwa-metric-val">4.9 ★ (500+)</div>
                    </div>
                  </div>
                </section>

                {/* 4. BANNER DE PROMO APP (Al tocar abre directo para agregar al carrito como Lo más vendido) */}
                {currentBanner && (
                  <section className="mhs-promo-section" aria-label="Promociones">
                    <div
                      className="mhs-promo-card"
                      onTouchStart={(e) => { promoTouchStartX.current = e.touches[0]?.clientX || 0; }}
                      onTouchEnd={(e) => {
                        if (effectiveBanners.length <= 1) return;
                        const deltaX = (e.changedTouches[0]?.clientX || 0) - promoTouchStartX.current;
                        if (Math.abs(deltaX) > 40) {
                          setPromoIdx((cur) => (deltaX < 0
                            ? (cur + 1) % effectiveBanners.length
                            : (cur - 1 + effectiveBanners.length) % effectiveBanners.length));
                        }
                      }}
                      onClick={() => handleTapPromoBanner(currentBanner)}
                    >
                      {currentBanner.imageUrl && (
                        <img src={currentBanner.imageUrl} alt={currentBanner.title} className="mhs-promo-img" />
                      )}
                      <div className="mhs-promo-overlay" />
                      <div
                        className="mhs-promo-content"
                        style={{
                          flexDirection: 'row',
                          alignItems: 'flex-end',
                          justifyContent: 'space-between',
                          gap: 10,
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          {currentBanner.tag && <span className="mhs-promo-tag" style={{ marginBottom: 4 }}>{currentBanner.tag}</span>}
                          {currentBanner.title && <h3 className="mhs-promo-title">{currentBanner.title}</h3>}
                        </div>
                        {currentBannerProduct && (
                          <span
                            style={{
                              padding: '6px 11px',
                              borderRadius: 10,
                              background: '#B30401',
                              color: '#FFFFFF',
                              fontSize: 12,
                              fontWeight: 900,
                              whiteSpace: 'nowrap',
                              flexShrink: 0,
                              boxShadow: '0 3px 10px rgba(0, 0, 0, 0.35)',
                            }}
                          >
                            Pedir · {formatter.format(currentBannerProduct.price)}
                          </span>
                        )}
                      </div>
                    </div>

                    {effectiveBanners.length > 1 && (
                      <div className="mhs-dots-row">
                        {effectiveBanners.map((b, idx) => (
                          <button
                            key={b.id || idx}
                            type="button"
                            className={`mhs-dot ${idx === (promoIdx % effectiveBanners.length) ? 'is-active' : ''}`}
                            onClick={() => setPromoIdx(idx)}
                            aria-label={`Banner ${idx + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* 4.1 CARRUSEL DESLIZABLE: COMBOS DISTRIC (Justo debajo de Promo APP) */}
                {!activeCategory && !hasExtraFilters && combosDistricItems.length > 0 && (
                  <section className="dm-pwa-section-block" style={{ paddingTop: 10 }}>
                    <div className="dm-pwa-section-header">
                      <div className="dm-pwa-section-title-wrap">
                        <span className="dm-pwa-section-bar" />
                        <h3 className="dm-pwa-section-title">Combos Distric</h3>
                      </div>
                      <span className="dm-pwa-section-count">
                        {combosDistricItems.length} {combosDistricItems.length === 1 ? 'opción' : 'opciones'} ↔
                      </span>
                    </div>
                    <div className="dm-pwa-horiz-slider">
                      {combosDistricItems.map((prod) => renderProductCard(prod, { inSlider: true, isCompact: false }))}
                    </div>
                  </section>
                )}

                {/* 4.2 CARRUSEL DESLIZABLE: COMBOS SALCHIPAPA (Debajo de Combos Distric) */}
                {!activeCategory && !hasExtraFilters && combosSalchipapaItems.length > 0 && (
                  <section className="dm-pwa-section-block" style={{ paddingTop: 12, paddingBottom: 6 }}>
                    <div className="dm-pwa-section-header">
                      <div className="dm-pwa-section-title-wrap">
                        <span className="dm-pwa-section-bar" />
                        <h3 className="dm-pwa-section-title">Combos Salchipapa</h3>
                      </div>
                      <span className="dm-pwa-section-count">
                        {combosSalchipapaItems.length} {combosSalchipapaItems.length === 1 ? 'opción' : 'opciones'} ↔
                      </span>
                    </div>
                    <div className="dm-pwa-horiz-slider">
                      {combosSalchipapaItems.map((prod) => renderProductCard(prod, { inSlider: true, isCompact: false }))}
                    </div>
                  </section>
                )}

                {/* 5. CARRUSEL: LO MÁS VENDIDO (Debajo de Combos Salchipapa) */}
                {currentBestSeller && (
                  <section className="mhs-bestsellers-section" aria-label="Lo Más Vendido">
                    <div className="mhs-bestsellers-header">
                      <div className="mhs-fire-badge">
                        <Flame size={17} fill="#D97706" color="#D97706" />
                      </div>
                      <h2 className="mhs-bestsellers-title">Lo Más Vendido</h2>
                    </div>

                    <div className="mhs-bestseller-viewport">
                      <div
                        className="mhs-bestseller-card"
                        onTouchStart={(e) => { bestTouchStartX.current = e.touches[0]?.clientX || 0; }}
                        onTouchEnd={(e) => {
                          if (bestSellers.length <= 1) return;
                          const deltaX = (e.changedTouches[0]?.clientX || 0) - bestTouchStartX.current;
                          if (Math.abs(deltaX) > 40) {
                            setBestIdx((cur) => (deltaX < 0
                              ? (cur + 1) % bestSellers.length
                              : (cur - 1 + bestSellers.length) % bestSellers.length));
                          }
                        }}
                        onClick={() => onSelectProduct?.(currentBestSeller)}
                      >
                        {currentBestSeller.image && (
                          <img src={currentBestSeller.image} alt={currentBestSeller.title} className="mhs-bestseller-img" />
                        )}
                        <div className="mhs-bestseller-overlay" />

                        <div className="mhs-bestseller-top-badges">
                          <span className="mhs-rank-badge">
                            <Star size={11} fill="#000000" color="#000000" />
                            #{(bestIdx % bestSellers.length) + 1} Más Vendido
                          </span>

                          {currentBestSeller.has_discount && Number(currentBestSeller.original_price) > Number(currentBestSeller.price) && (
                            <span className="mhs-discount-pill">
                              -{currentBestSeller.discount_percent || Math.round(((Number(currentBestSeller.original_price) - Number(currentBestSeller.price)) / Number(currentBestSeller.original_price)) * 100)}% OFF
                            </span>
                          )}
                        </div>

                        <div className="mhs-bestseller-footer">
                          <div className="mhs-bestseller-info">
                            <h3 className="mhs-bestseller-name">{smartTitleCase(currentBestSeller.title)}</h3>
                            {currentBestSeller.description && (
                              <p className="mhs-bestseller-desc">{currentBestSeller.description}</p>
                            )}
                          </div>

                          <div className="mhs-bestseller-price-box">
                            {currentBestSeller.has_discount && Number(currentBestSeller.original_price) > Number(currentBestSeller.price) && (
                              <span className="mhs-bestseller-old-price">
                                {formatter.format(currentBestSeller.original_price)}
                              </span>
                            )}
                            <span className="mhs-bestseller-price-pill">
                              {formatter.format(currentBestSeller.price)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {bestSellers.length > 1 && (
                      <div className="mhs-dots-row">
                        {bestSellers.map((item, idx) => (
                          <button
                            key={item.id}
                            type="button"
                            className={`mhs-dot ${idx === (bestIdx % bestSellers.length) ? 'is-active' : ''}`}
                            onClick={() => setBestIdx(idx)}
                            aria-label={`Más vendido ${idx + 1}`}
                          />
                        ))}
                      </div>
                    )}
                  </section>
                )}

                {/* 6. CHIPS HORIZONTALES DE CATEGORÍAS */}
                <div className="dm-pwa-cat-chips">
                  <button
                    type="button"
                    className={`dm-pwa-cat-chip ${!activeCategory ? 'is-selected' : ''}`}
                    onClick={() => setActiveCategory?.('')}
                  >
                    Todos
                  </button>
                  {normalizedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`dm-pwa-cat-chip ${activeCategory === cat.id ? 'is-selected' : ''}`}
                      onClick={() => setActiveCategory?.(cat.id)}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </>
            )}

            {/* 7. PRODUCTOS: CARRUSELES HORIZONTALES POR CATEGORÍA O GRILLA FILTRADA */}
            {filteredMobileProducts.length === 0 ? (
              <div style={{ padding: '48px 20px', textAlign: 'center', color: '#6B7280' }}>
                <Search size={42} color="#D1D5DB" style={{ marginBottom: 10 }} />
                <div style={{ fontSize: 15, fontWeight: 700 }}>No se encontraron productos</div>
                {(isSearching || activeCategory || hasExtraFilters) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery?.('');
                      setActiveCategory?.('');
                      setSortBy('default');
                      setMaxPriceFilter(null);
                      setOnlyFeaturedFilter(false);
                    }}
                    style={{
                      marginTop: 12,
                      padding: '8px 16px',
                      borderRadius: 999,
                      border: 'none',
                      background: '#B30401',
                      color: '#FFFFFF',
                      fontSize: 12.5,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    Ver Todo el Menú
                  </button>
                )}
              </div>
            ) : homeCategorySections.length > 0 ? (
              homeCategorySections.map((sec) => (
                <section key={sec.title} className="dm-pwa-section-block">
                  <div className="dm-pwa-section-header">
                    <div className="dm-pwa-section-title-wrap">
                      <span className="dm-pwa-section-bar" />
                      <h3 className="dm-pwa-section-title">{smartTitleCase(sec.title)}</h3>
                    </div>
                    <span className="dm-pwa-section-count">
                      {sec.items.length} {sec.items.length === 1 ? 'opción' : 'opciones'} ↔
                    </span>
                  </div>

                  <div className="dm-pwa-horiz-slider">
                    {sec.items.map((prod) => renderProductCard(prod, { inSlider: true, isCompact: sec.isCompact }))}
                  </div>
                </section>
              ))
            ) : (
              <section className="dm-pwa-section-block">
                <div className="dm-pwa-section-header">
                  <div className="dm-pwa-section-title-wrap">
                    <span className="dm-pwa-section-bar" />
                    <h3 className="dm-pwa-section-title">
                      {isSearching
                        ? 'Resultados de Búsqueda'
                        : smartTitleCase(normalizedCategories.find((c) => c.id === activeCategory)?.name || activeCategory || 'Menú Filtrado')}
                    </h3>
                  </div>
                  <span className="dm-pwa-section-count">
                    {filteredMobileProducts.length} productos
                  </span>
                </div>

                <div className={`dm-pwa-grid ${String(activeCategory).toLowerCase().includes('bebida') ? 'is-compact' : ''}`}>
                  {filteredMobileProducts.map((prod) => renderProductCard(prod, {
                    inSlider: false,
                    isCompact: String(activeCategory).toLowerCase().includes('bebida'),
                  }))}
                </div>
              </section>
            )}
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 1: JUGAR (Trivia Distric House integrada sin login)
            ==================================================================== */}
        {activeTab === 'jugar' && (
          <TriviaGameModal
            isOpen
            embedded
            formatter={formatter}
            customerPhone={customer?.phone || ''}
            onPlayingChange={setIsTriviaPlaying}
            onClose={() => handleSelectTab('menu')}
          />
        )}

        {/* ====================================================================
            PESTAÑA 2: RASTREAR (Rastreo en vivo sin login)
            ==================================================================== */}
        {activeTab === 'rastrear' && (
          <div style={{ padding: '14px 16px 32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: '#B30401',
                  color: '#FFFFFF',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bike size={22} />
              </div>
              <div>
                <h2 style={{ margin: 0, fontSize: 18, fontWeight: 900, color: '#111827' }}>
                  Rastrear Mi Pedido
                </h2>
                <div style={{ fontSize: 12, color: '#6B7280' }}>
                  Estado de cocina y ubicación del domiciliario en tiempo real
                </div>
              </div>
            </div>

            {latestOrder?.id && (
              <div
                style={{
                  padding: 16,
                  borderRadius: 20,
                  background: 'linear-gradient(135deg, #B30401 0%, #7F1D1D 100%)',
                  color: '#FFFFFF',
                  boxShadow: '0 8px 20px rgba(179, 4, 1, 0.25)',
                  marginBottom: 16,
                }}
              >
                <div style={{ fontSize: 11.5, fontWeight: 800, color: '#FDE68A', letterSpacing: 0.3 }}>
                  Pedido reciente en este dispositivo
                </div>
                <div style={{ fontSize: 22, fontWeight: 900, margin: '4px 0 10px' }}>
                  Orden #{latestOrder.id}
                </div>
                <button
                  type="button"
                  onClick={onOpenTracking}
                  style={{
                    width: '100%',
                    height: 44,
                    borderRadius: 12,
                    border: 'none',
                    background: '#FFFFFF',
                    color: '#B30401',
                    fontSize: 13.5,
                    fontWeight: 900,
                    cursor: 'pointer',
                  }}
                >
                  Ver Mapa y Estado en Vivo
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleanId = Number(String(lookupId).replace(/\D/g, ''));
                const cleanTel = String(lookupPhone).replace(/\D/g, '');
                if (!cleanId || cleanTel.length < 7) {
                  showInfoToast('Ingresa el número de orden y el celular con el que hiciste el pedido.');
                  return;
                }
                onTrackCustomOrder?.({ id: cleanId, phone: cleanTel });
              }}
              style={{
                padding: 16,
                borderRadius: 20,
                background: '#FFFFFF',
                border: '1px solid #E5E7EB',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.04)',
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>
                Consultar Pedido por Número
              </strong>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#4B5563', marginBottom: 5 }}>
                  Número de orden
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Ej: 1528"
                  value={lookupId}
                  onChange={(e) => setLookupId(e.target.value.replace(/\D/g, ''))}
                  style={{
                    width: '100%',
                    padding: '11px 13px',
                    borderRadius: 12,
                    border: '1px solid #D1D5DB',
                    fontSize: 14,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#4B5563', marginBottom: 5 }}>
                  Celular registrado en el pedido
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="Ej: 3001234567"
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value.replace(/\D/g, '').slice(0, 12))}
                  style={{
                    width: '100%',
                    padding: '11px 13px',
                    borderRadius: 12,
                    border: '1px solid #D1D5DB',
                    fontSize: 14,
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <button
                type="submit"
                style={{
                  width: '100%',
                  height: 46,
                  borderRadius: 14,
                  border: 'none',
                  background: '#B30401',
                  color: '#FFFFFF',
                  fontSize: 14,
                  fontWeight: 900,
                  cursor: 'pointer',
                }}
              >
                Buscar Mi Pedido
              </button>
            </form>

            {settings?.whatsapp_number && (
              <a
                href={`https://wa.me/${String(settings.whatsapp_number).replace(/\D/g, '')}?text=${encodeURIComponent('Hola Distric House, quiero consultar el estado de mi pedido.')}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  marginTop: 14,
                  padding: '13px 16px',
                  borderRadius: 16,
                  background: '#F0FDF4',
                  border: '1px solid #BBF7D0',
                  color: '#15803D',
                  textDecoration: 'none',
                  fontSize: 13,
                  fontWeight: 800,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                }}
              >
                <MessageCircle size={18} />
                <span>¿Necesitas ayuda? Escríbenos por WhatsApp</span>
              </a>
            )}
          </div>
        )}

        {/* ====================================================================
            PESTAÑA 3: COMUNIDAD (CommunityView de distric_mobile sin login)
            ==================================================================== */}
        {activeTab === 'comunidad' && (
          <div>
            <div
              style={{
                background: 'linear-gradient(180deg, #F0CDCC 0%, #FAF0F0 55%, #FFFFFF 100%)',
                padding: 'max(14px, env(safe-area-inset-top)) 16px 12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      background: '#B30401',
                      color: '#FFFFFF',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Users size={20} />
                  </div>
                  <div>
                    <div style={{ fontSize: 16.5, fontWeight: 900, color: '#111827' }}>
                      Comunidad Distric House
                    </div>
                    <div style={{ fontSize: 11.5, color: '#6B7280' }}>
                      Momentos reales compartidos durante las últimas 24h
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={loadStories}
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: '50%',
                    border: 'none',
                    background: 'rgba(255,255,255,0.8)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                  }}
                  aria-label="Actualizar comunidad"
                >
                  <RefreshCw size={15} className={loadingStories ? 'animate-spin' : ''} color="#111827" />
                </button>
              </div>

              <div style={{ display: 'flex', gap: 8, marginTop: 14 }}>
                {['Para ti', 'Recientes'].map((tabLabel, idx) => (
                  <button
                    key={tabLabel}
                    type="button"
                    onClick={() => setCommunityFeedTab(idx)}
                    style={{
                      padding: '7px 15px',
                      borderRadius: 999,
                      border: communityFeedTab === idx ? 'none' : '1px solid #E5E7EB',
                      background: communityFeedTab === idx ? '#B30401' : '#FFFFFF',
                      color: communityFeedTab === idx ? '#FFFFFF' : '#374151',
                      fontSize: 12,
                      fontWeight: 800,
                      cursor: 'pointer',
                    }}
                  >
                    {tabLabel}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ padding: '8px 16px 24px' }}>
              {communityMoments.length === 0 ? (
                <div
                  style={{
                    padding: '32px 20px',
                    borderRadius: 22,
                    background: '#F9FAFB',
                    border: '1px solid #E5E7EB',
                    textAlign: 'center',
                  }}
                >
                  <div style={{ fontSize: 36, marginBottom: 8 }}>📸</div>
                  <div style={{ fontSize: 15.5, fontWeight: 900, color: '#111827', marginBottom: 6 }}>
                    Aún no hay historias activas en estas 24h
                  </div>
                  <p style={{ margin: 0, fontSize: 12.5, color: '#6B7280', lineHeight: 1.45 }}>
                    Aquí aparecerán automáticamente las fotos y momentos que los clientes compartan en la comunidad Distric House.
                  </p>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  {communityMoments.map(({ story, group, groupIndex }) => (
                    <div
                      key={story.id}
                      onClick={() => handleOpenCommunityGroup(groupIndex)}
                      style={{
                        borderRadius: 20,
                        overflow: 'hidden',
                        background: '#FFFFFF',
                        border: '1px solid #E5E7EB',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                          <div
                            style={{
                              width: 34,
                              height: 34,
                              borderRadius: '50%',
                              background: '#FEE2E2',
                              color: '#B30401',
                              fontWeight: 800,
                              fontSize: 13,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              overflow: 'hidden',
                            }}
                          >
                            {group.author?.avatar_url ? (
                              <img src={group.author.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                            ) : (
                              getInitials(group.author?.name)
                            )}
                          </div>
                          <div>
                            <div style={{ fontSize: 13, fontWeight: 800, color: '#111827' }}>
                              {smartTitleCase(group.author?.name) || 'Cliente Distric'}
                            </div>
                            <div style={{ fontSize: 11, color: '#6B7280' }}>
                              {formatTimeAgo(story.created_at)}
                            </div>
                          </div>
                        </div>
                        <span style={{ fontSize: 11.5, color: '#6B7280', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Eye size={13} /> {story.views_count || 0}
                        </span>
                      </div>

                      <div style={{ height: 280, background: '#111827' }}>
                        {story.media_type === 'video' ? (
                          <video src={story.media_url} style={{ width: '100%', height: '100%', objectFit: 'cover' }} muted playsInline />
                        ) : (
                          <img src={story.media_url} alt={story.caption || ''} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        )}
                      </div>

                      {story.caption && (
                        <div style={{ padding: '10px 14px', fontSize: 13, color: '#374151' }}>
                          {story.caption}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* TIRITA LATERAL DERECHA "VER PEDIDO" (Desaparece de inmediato al abrir el carrito o cualquier modal) */}
      {!isCartOpen && !isOverlayOpen && (activeTab === 'menu' || activeTab === 'rastrear') && cartTotalItems > 0 && (
        <button
          type="button"
          className={`dm-pwa-cart-ribbon ${isNavCollapsed ? 'is-collapsed' : ''}`}
          onClick={onOpenCart}
        >
          <span className="dm-pwa-cart-ribbon-count">{cartTotalItems}</span>
          <span className="dm-pwa-cart-ribbon-label">Ver Pedido</span>
          <ChevronRight size={14} />
        </button>
      )}

      {/* BARRA INFERIOR FLOTANTE TRANSLÚCIDA (Oculta cuando se está viendo el carrito) */}
      {!isCartOpen && (
      <nav className={`dm-pwa-bottom-nav-wrap ${isNavCollapsed ? 'is-collapsed' : ''}`} aria-label="Navegación principal">
        <div className="dm-pwa-bottom-nav-inner">
          {/* Izquierda: Menú y Jugar */}
          <div className="dm-pwa-nav-half">
            <button
              type="button"
              className={`dm-pwa-nav-item ${activeTab === 'menu' ? 'is-active' : ''}`}
              onClick={() => handleSelectTab('menu')}
            >
              <UtensilsCrossed size={isNavCollapsed ? 18 : 20} />
              <span className="dm-pwa-nav-item-label">Menú</span>
            </button>

            <button
              type="button"
              className={`dm-pwa-nav-item ${activeTab === 'jugar' ? 'is-active' : ''}`}
              onClick={() => handleSelectTab('jugar')}
            >
              <Gamepad2 size={isNavCollapsed ? 18 : 20} />
              <span className="dm-pwa-nav-item-label">Jugar</span>
            </button>
          </div>

          <div className="dm-pwa-nav-center-spacer" />

          {/* Derecha agrupada en píldora rectangular: Rastrear | Comunidad */}
          <div className={`dm-pwa-nav-grouped-box ${activeTab === 'rastrear' || activeTab === 'comunidad' ? 'has-active' : ''}`}>
            <button
              type="button"
              className={`dm-pwa-nav-item ${activeTab === 'rastrear' ? 'is-active' : ''}`}
              onClick={() => handleSelectTab('rastrear')}
              style={{ borderRadius: 14 }}
            >
              <Bike size={isNavCollapsed ? 17.5 : 19} />
              <span className="dm-pwa-nav-item-label">Rastrear</span>
            </button>

            {activeTab !== 'rastrear' && activeTab !== 'comunidad' && (
              <div style={{ width: 1, height: 20, background: 'rgba(17,24,39,0.14)', flexShrink: 0 }} />
            )}

            <button
              type="button"
              className={`dm-pwa-nav-item ${activeTab === 'comunidad' ? 'is-active' : ''}`}
              onClick={() => handleSelectTab('comunidad')}
              style={{ borderRadius: 14 }}
            >
              <Users size={isNavCollapsed ? 17.5 : 19} />
              <span className="dm-pwa-nav-item-label">Comunidad</span>
            </button>
          </div>

          {/* Botón central circular rojo sobresaliente (+) */}
          <button
            type="button"
            className={`dm-pwa-center-plus-btn ${createSheetOpen ? 'is-open' : ''}`}
            onClick={() => setCreateSheetOpen((v) => !v)}
            aria-label="Crear en Distric House"
          >
            <Plus size={isNavCollapsed ? 23 : 26} strokeWidth={2.8} />
          </button>
        </div>
      </nav>
      )}

      {/* HOJA INFERIOR: BOTÓN CENTRAL (+) "CREAR EN DISTRIC HOUSE" (SIN LOGIN) */}
      {createSheetOpen && (
        <div className="dm-pwa-sheet-backdrop" onClick={() => setCreateSheetOpen(false)}>
          <div className="dm-pwa-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="dm-pwa-sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: '50%', background: '#FEE2E2', color: '#B30401', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Plus size={20} strokeWidth={2.6} />
                </div>
                <strong style={{ fontSize: 17, fontWeight: 900 }}>Crear en Distric House</strong>
              </div>
              <button type="button" onClick={() => setCreateSheetOpen(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                <X size={20} color="#6B7280" />
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <button
                type="button"
                onClick={() => {
                  setCreateSheetOpen(false);
                  showInfoToast('👨‍🍳 Modo Chef no está disponible todavía. ¡Muy pronto podrás armar tu creación!');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: 16,
                  border: '1px solid #E5E7EB',
                  background: '#F9FAFB',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ width: 44, height: 44, borderRadius: 12, background: '#FBEAD8', color: '#A8241A', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Sparkles size={21} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>Modo Chef 3D</span>
                    <span style={{ fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 6, background: '#FEE2E2', color: '#B30401' }}>
                      No disponible todavía
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
                    Muy pronto podrás preparar tu hamburguesa, perro o salchipapa a tu gusto.
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setCreateSheetOpen(false);
                  showInfoToast('📸 Las historias desde la Web App estarán habilitadas próximamente.');
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: 14,
                  borderRadius: 16,
                  border: '1px solid #E5E7EB',
                  background: '#F9FAFB',
                  textAlign: 'left',
                  cursor: 'pointer',
                }}
              >
                <div style={{ width: 44, height: 44, borderRadius: 12, background: '#FFFFFF', border: '1px solid #E5E7EB', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, flexShrink: 0 }}>
                  📸
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                    <span style={{ fontSize: 14, fontWeight: 800, color: '#111827' }}>Crear historia (24h)</span>
                    <span style={{ fontSize: 9.5, fontWeight: 800, padding: '2px 7px', borderRadius: 6, background: '#E5E7EB', color: '#4B5563' }}>
                      Próximamente
                    </span>
                  </div>
                  <div style={{ fontSize: 12, color: '#6B7280', marginTop: 2 }}>
                    Comparte fotos o videos cortos con la comunidad Distric House.
                  </div>
                </div>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* HOJA INFERIOR: FILTRAR Y ORDENAR (Paridad 1:1 con distric_mobile) */}
      {filterSheetOpen && (
        <div className="dm-pwa-sheet-backdrop" onClick={() => setFilterSheetOpen(false)}>
          <div className="dm-pwa-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="dm-pwa-sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <SlidersHorizontal size={20} color="#B30401" />
                <strong style={{ fontSize: 17.5, fontWeight: 900 }}>Filtrar y Ordenar</strong>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDraftSort('default');
                  setDraftMaxPrice(null);
                  setDraftOnlyFeatured(false);
                  setDraftCategory('');
                }}
                style={{ border: 'none', background: 'transparent', color: '#B30401', fontWeight: 800, fontSize: 13, cursor: 'pointer' }}
              >
                Limpiar
              </button>
            </div>

            <div style={{ fontSize: 12, fontWeight: 800, color: '#6B7280', marginBottom: 8 }}>
              Ordenar por
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {[
                { id: 'default', label: 'Recomendados' },
                { id: 'popular', label: 'Más vendidos' },
                { id: 'price_asc', label: 'Menor precio' },
                { id: 'price_desc', label: 'Mayor precio' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setDraftSort(opt.id)}
                  className={`dm-pwa-cat-chip ${draftSort === opt.id ? 'is-selected' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <div style={{ fontSize: 12, fontWeight: 800, color: '#6B7280', marginBottom: 8 }}>
              Precio máximo
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
              {[
                { val: null, label: 'Todos' },
                { val: 18000, label: `Hasta ${formatter.format(18000)}` },
                { val: 25000, label: `Hasta ${formatter.format(25000)}` },
                { val: 35000, label: `Hasta ${formatter.format(35000)}` },
              ].map((opt) => (
                <button
                  key={String(opt.val)}
                  type="button"
                  onClick={() => setDraftMaxPrice(opt.val)}
                  className={`dm-pwa-cat-chip ${draftMaxPrice === opt.val ? 'is-selected' : ''}`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {normalizedCategories.length > 0 && (
              <>
                <div style={{ fontSize: 12, fontWeight: 800, color: '#6B7280', marginBottom: 8 }}>
                  Categoría
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
                  <button
                    type="button"
                    onClick={() => setDraftCategory('')}
                    className={`dm-pwa-cat-chip ${!draftCategory ? 'is-selected' : ''}`}
                  >
                    Todas
                  </button>
                  {normalizedCategories.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDraftCategory(cat.id)}
                      className={`dm-pwa-cat-chip ${draftCategory === cat.id ? 'is-selected' : ''}`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0 16px', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              <span>Solo productos destacados / favoritos</span>
              <input
                type="checkbox"
                checked={draftOnlyFeatured}
                onChange={(e) => setDraftOnlyFeatured(e.target.checked)}
                style={{ width: 18, height: 18, accentColor: '#B30401' }}
              />
            </label>

            <button
              type="button"
              onClick={() => {
                setSortBy(draftSort);
                setMaxPriceFilter(draftMaxPrice);
                setOnlyFeaturedFilter(draftOnlyFeatured);
                setActiveCategory?.(draftCategory);
                setFilterSheetOpen(false);
              }}
              style={{
                width: '100%',
                height: 48,
                borderRadius: 14,
                border: 'none',
                background: '#B30401',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 900,
                letterSpacing: 0.2,
                cursor: 'pointer',
              }}
            >
              Aplicar Filtros
            </button>
          </div>
        </div>
      )}

      {/* HOJA INFERIOR: MODO DE ENTREGA Y DIRECCIÓN (SIN LOGIN) */}
      {addressSheetOpen && (
        <div className="dm-pwa-sheet-backdrop" onClick={() => setAddressSheetOpen(false)}>
          <div className="dm-pwa-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="dm-pwa-sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <strong style={{ fontSize: 17, fontWeight: 900 }}>Modo de Entrega</strong>
              <button type="button" onClick={() => setAddressSheetOpen(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                <X size={20} color="#6B7280" />
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
              <button
                type="button"
                onClick={() => setCustomer?.((prev) => ({ ...prev, deliveryType: 'domicilio' }))}
                style={{
                  padding: '12px 10px',
                  borderRadius: 14,
                  border: customer?.deliveryType === 'domicilio' ? '2px solid #B30401' : '1px solid #E5E7EB',
                  background: customer?.deliveryType === 'domicilio' ? '#FEF2F2' : '#FFFFFF',
                  color: '#111827',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer',
                }}
              >
                <Bike size={22} color="#B30401" />
                <strong style={{ fontSize: 13 }}>A Domicilio</strong>
              </button>

              <button
                type="button"
                onClick={() => setCustomer?.((prev) => ({ ...prev, deliveryType: 'recoger' }))}
                style={{
                  padding: '12px 10px',
                  borderRadius: 14,
                  border: customer?.deliveryType === 'recoger' ? '2px solid #B30401' : '1px solid #E5E7EB',
                  background: customer?.deliveryType === 'recoger' ? '#FEF2F2' : '#FFFFFF',
                  color: '#111827',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 5,
                  cursor: 'pointer',
                }}
              >
                <Store size={22} color="#B30401" />
                <strong style={{ fontSize: 13 }}>Recoger en Local</strong>
              </button>
            </div>

            {customer?.deliveryType === 'domicilio' ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 16 }}>
                <input
                  type="text"
                  placeholder="Dirección (Ej: Calle 16B #28-45)"
                  value={customer?.address || ''}
                  onChange={(e) => setCustomer?.((prev) => ({ ...prev, address: e.target.value }))}
                  onBlur={() => setCustomer?.((prev) => ({ ...prev, address: smartAddressCase(prev.address) }))}
                  style={{ width: '100%', padding: '11px 13px', borderRadius: 12, border: '1px solid #D1D5DB', fontSize: 13.5, boxSizing: 'border-box' }}
                />
                <input
                  type="text"
                  placeholder="Barrio (Ej: Los Cortijos)"
                  value={customer?.barrio || ''}
                  onChange={(e) => setCustomer?.((prev) => ({ ...prev, barrio: e.target.value }))}
                  onBlur={() => setCustomer?.((prev) => ({ ...prev, barrio: smartTitleCase(prev.barrio) }))}
                  style={{ width: '100%', padding: '11px 13px', borderRadius: 12, border: '1px solid #D1D5DB', fontSize: 13.5, boxSizing: 'border-box' }}
                />
              </div>
            ) : (
              <div style={{ padding: 12, borderRadius: 12, background: '#F9FAFB', border: '1px solid #E5E7EB', fontSize: 12.5, color: '#4B5563', marginBottom: 16 }}>
                📍 Punto de recogida: <strong>{settings?.kitchen_address || settings?.address || 'Distric House Valledupar'}</strong>
              </div>
            )}

            <button
              type="button"
              onClick={() => setAddressSheetOpen(false)}
              style={{
                width: '100%',
                height: 46,
                borderRadius: 14,
                border: 'none',
                background: '#B30401',
                color: '#FFFFFF',
                fontSize: 14,
                fontWeight: 900,
                cursor: 'pointer',
              }}
            >
              Confirmar
            </button>
          </div>
        </div>
      )}

      {/* HOJA INFERIOR: BANDEJA DE NOTIFICACIONES */}
      {notificationsOpen && (
        <div className="dm-pwa-sheet-backdrop" onClick={() => setNotificationsOpen(false)}>
          <div className="dm-pwa-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="dm-pwa-sheet-handle" />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
              <strong style={{ fontSize: 17, fontWeight: 900 }}>Notificaciones</strong>
              <div style={{ display: 'flex', gap: 10 }}>
                {unreadNotifsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))}
                    style={{ border: 'none', background: 'transparent', color: '#B30401', fontSize: 12, fontWeight: 800, cursor: 'pointer' }}
                  >
                    Marcar leídas
                  </button>
                )}
                <button type="button" onClick={() => setNotificationsOpen(false)} style={{ border: 'none', background: 'transparent', cursor: 'pointer' }}>
                  <X size={20} color="#6B7280" />
                </button>
              </div>
            </div>

            {notifications.length === 0 ? (
              <div style={{ padding: '24px 12px', textAlign: 'center', color: '#6B7280', fontSize: 13 }}>
                No tienes notificaciones pendientes.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: 13,
                      borderRadius: 16,
                      background: n.isRead ? '#F9FAFB' : '#FEF2F2',
                      border: `1px solid ${n.isRead ? '#E5E7EB' : '#FECACA'}`,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 4 }}>
                      <strong style={{ fontSize: 13.5, color: '#111827' }}>{n.title}</strong>
                      <span style={{ fontSize: 11, color: '#6B7280', flexShrink: 0 }}>{n.time}</span>
                    </div>
                    <p style={{ margin: 0, fontSize: 12, color: '#4B5563', lineHeight: 1.4 }}>{n.body}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* VISOR FULLSCREEN DE HISTORIAS DE LA COMUNIDAD (SOLO LECTURA SIN LOGIN EN PWA) */}
      {viewerState && activeStory && (
        <div className="mhs-story-modal-backdrop" role="dialog" aria-modal="true">
          <div className="mhs-viewer-top">
            <div className="mhs-progress-bars">
              {(activeViewerGroup?.stories || []).map((st, sIdx) => {
                let widthPct = 0;
                if (sIdx < viewerState.storyIndex) widthPct = 100;
                else if (sIdx === viewerState.storyIndex) widthPct = activeStory.media_type === 'video' ? 100 : storyProgress;
                return (
                  <div key={st.id} className="mhs-progress-seg">
                    <div className="mhs-progress-fill" style={{ width: `${widthPct}%` }} />
                  </div>
                );
              })}
            </div>

            <div className="mhs-viewer-author-bar">
              <div className="mhs-viewer-author-left">
                <div style={{ width: 34, height: 34, borderRadius: '50%', overflow: 'hidden', background: '#FEE2E2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {activeViewerGroup.author?.avatar_url ? (
                    <img src={activeViewerGroup.author.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <span style={{ color: '#B30401', fontWeight: 800, fontSize: 13 }}>
                      {getInitials(activeViewerGroup.author?.name)}
                    </span>
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {smartTitleCase(activeViewerGroup.author?.name) || 'Cliente Distric'}
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>
                    {formatTimeAgo(activeStory.created_at)}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setViewerState(null)}
                style={{ background: 'rgba(255,255,255,0.16)', border: 'none', color: '#fff', width: 34, height: 34, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                aria-label="Cerrar historia"
              >
                <X size={19} />
              </button>
            </div>
          </div>

          <div
            className="mhs-viewer-stage"
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const tapX = e.clientX - rect.left;
              if (tapX < rect.width * 0.32) advanceViewerStory(-1);
              else advanceViewerStory(1);
            }}
          >
            {activeStory.media_type === 'video' ? (
              <video
                key={activeStory.id}
                src={activeStory.media_url}
                className="mhs-viewer-media"
                autoPlay
                playsInline
                onEnded={() => advanceViewerStory(1)}
              />
            ) : (
              <img
                key={activeStory.id}
                src={activeStory.media_url}
                alt={activeStory.caption || 'Historia'}
                className="mhs-viewer-media"
              />
            )}
          </div>

          <div className="mhs-viewer-bottom">
            {activeStory.caption && <p className="mhs-viewer-caption">{activeStory.caption}</p>}
            <div className="mhs-reactions-bar">
              {ALLOWED_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  className="mhs-emoji-btn"
                  onClick={(e) => {
                    e.stopPropagation();
                    showInfoToast('Las reacciones con cuenta estarán disponibles próximamente en la Web App.');
                  }}
                >
                  {em}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MODAL FULLSCREEN: MODO CHEF 3D */}
      <ModoChefModal
        isOpen={chefModalOpen}
        onClose={() => setChefModalOpen(false)}
        chefConfig={chefConfig}
        chefItems={chefItems}
        formatter={formatter}
        customerName={customer?.name || ''}
        isRestaurantOpen={isOpen}
        onOpenSchedule={onOpenSchedule}
        onAddChefToCart={onAddChefToCart}
        onOpenCart={onOpenCart}
      />

      {toastMsg && <div className="dm-pwa-toast">{toastMsg}</div>}
    </div>
  );
}
