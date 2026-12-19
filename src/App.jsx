import React, { useState, useMemo, useEffect, useRef } from 'react';
import { Plus, Minus, Trash2, ShoppingBag, ShoppingCart, Copy, Check, X, ArrowLeft, Lock, CreditCard, Wallet, Smartphone, Banknote, Menu, Download, Share, Car, Store, MapPin, Clock, KeyRound, Search, Phone, Instagram, Facebook, MessageCircle, ExternalLink, User } from 'lucide-react';
import logoImg from './assets/logo-horizontal.png';
import heroLogo from './assets/logo-hero.png';
import districStar from './assets/distric-star.png';

import { API_URL } from './config/api';
import OrderTracker from './components/OrderTracker';
import ScheduleModal from './components/ScheduleModal';
import AnnouncementModal from './components/AnnouncementModal';
import CustomerAuthModal from './components/CustomerAuthModal';
import CustomerAccountDrawer from './components/CustomerAccountDrawer';
import MobilePwaExperience from './components/MobilePwaExperience';
import CartUpsellCarousel from './components/CartUpsellCarousel';
import { useCustomerAuth } from './context/CustomerAuthContext';
import { buildNewOrderWhatsAppMessage, createWhatsAppUrl } from '@distrito/shared-ui';
import { applyWebTheme } from './utils/theme';
import { smartTitleCase, smartAddressCase, smartSentenceCase } from './utils/textFormat';

function announcementStorageKey(announcement) {
  return `distrito_announcement_${announcement.id}_${announcement.updated_at || 'current'}`;
}

function colombiaDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota' }).format(new Date());
}

function shouldShowAnnouncement(announcement) {
  if (!announcement?.is_active || announcement.is_visible === false) return false;
  const key = announcementStorageKey(announcement);
  if (announcement.display_frequency === 'always') return true;
  if (announcement.display_frequency === 'daily') return localStorage.getItem(key) !== colombiaDay();
  return sessionStorage.getItem(key) !== 'seen';
}

function markAnnouncementSeen(announcement) {
  if (!announcement) return;
  const key = announcementStorageKey(announcement);
  if (announcement.display_frequency === 'daily') localStorage.setItem(key, colombiaDay());
  else if (announcement.display_frequency !== 'always') sessionStorage.setItem(key, 'seen');
}

function recordAnnouncement(id, action) {
  if (!id) return;
  fetch(`${API_URL}/announcements/${id}/${action}`, { method: 'POST', keepalive: true }).catch(() => {});
}

function safeExternalHttpsUrl(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^(javascript|data|vbscript|file):/i.test(val)) return '';
  if (/^https?:\/\//i.test(val)) return val.replace(/^http:\/\//i, 'https://');
  if (val.startsWith('/')) return val;
  return `https://${val}`;
}

function formatPrepTimeLabel(raw, fallback = '30 - 45 min') {
  const text = String(raw || '').trim();
  if (!text) return fallback;
  return /^\d+(\s*-\s*\d+)?$/.test(text) ? `${text} min` : text;
}

function resolveSocialLink(raw, platform) {
  const text = String(raw || '').trim();
  if (!text) return null;
  if (/^https?:\/\//i.test(text) || text.includes('.com')) {
    const url = safeExternalHttpsUrl(text);
    if (!url) return null;
    const handleMatch = text.replace(/\/+$/, '').split('/').pop() || '';
    return {
      url,
      label: handleMatch && !handleMatch.includes('.') ? (handleMatch.startsWith('@') ? handleMatch : `@${handleMatch}`) : 'Distric House',
    };
  }
  const cleanHandle = text.replace(/^@+/, '');
  if (!cleanHandle) return null;
  if (platform === 'instagram') {
    return { url: `https://instagram.com/${cleanHandle}`, label: `@${cleanHandle}` };
  }
  if (platform === 'tiktok') {
    return { url: `https://www.tiktok.com/@${cleanHandle}`, label: `@${cleanHandle}` };
  }
  return { url: `https://facebook.com/${cleanHandle}`, label: cleanHandle };
}

function trackingOrderFromUrl() {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const id = Number(params.get('pedido'));
  const token = params.get('seguimiento') || '';
  return Number.isInteger(id) && id > 0 && token ? { id, token, fromLink: true } : null;
}

function App() {
  const [activeCategory, setActiveCategory] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [cart, setCart] = useState([]);
  
  // Data from Backend
  const [products, setProducts] = useState([]);
  const [categoriesData, setCategoriesData] = useState([]);
  const [settings, setSettings] = useState({ whatsapp_number: '', nequi_number: '', bancolombia_number: '' });
  const [loading, setLoading] = useState(true);

  // UI State
  const [isMobilePwa, setIsMobilePwa] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth <= 768 : false
  ));
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia('(max-width: 768px)');
    const onChange = (e) => setIsMobilePwa(e.matches);
    setIsMobilePwa(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', onChange);
      return () => mq.removeEventListener('change', onChange);
    }
    mq.addListener(onChange);
    return () => mq.removeListener(onChange);
  }, []);

  const [checkoutStep, setCheckoutStep] = useState(1); // 1 = Cart, 2 = Checkout Form
  const { customer: authCustomer, isLoggedIn: isCustomerLoggedIn, authFetch: customerAuthFetch } = useCustomerAuth() || {};
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isAccountDrawerOpen, setIsAccountDrawerOpen] = useState(false);

  useEffect(() => {
    if (isMobilePwa || !authCustomer) return;
    setCustomer((prev) => ({
      ...prev,
      name: authCustomer.name || prev.name,
      phone: authCustomer.phone ? String(authCustomer.phone).replace(/^57/, '') : prev.phone,
      address: authCustomer.address || prev.address,
      barrio: authCustomer.barrio || prev.barrio,
    }));
  }, [authCustomer]);
  const [isCartOpenMobile, setIsCartOpenMobile] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [announcement, setAnnouncement] = useState(null);
  const [bannerAnnouncement, setBannerAnnouncement] = useState(null);
  const [appBanners, setAppBanners] = useState([]);
  const [appBannerInterval, setAppBannerInterval] = useState(4);
  const [chefConfig, setChefConfig] = useState(null);
  const [chefItems, setChefItems] = useState([]);
  const [promoCard, setPromoCard] = useState(null);
  const [promoCards, setPromoCards] = useState([]);
  const [catalogRevision, setCatalogRevision] = useState(0);
  const [isAnnouncementOpen, setIsAnnouncementOpen] = useState(false);
  const [horariosStatus, setHorariosStatus] = useState({ isOpen: false, statusText: 'Consultando horario…' });
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [selectedProductDetail, setSelectedProductDetail] = useState(null);
  const [detailModalQty, setDetailModalQty] = useState(1);
  const [sauceModalProduct, setSauceModalProduct] = useState(null);
  const [selectedSauces, setSelectedSauces] = useState({});
  const [productNotes, setProductNotes] = useState('');
  const [isTrackingOpen, setIsTrackingOpen] = useState(() => Boolean(trackingOrderFromUrl()));
  const [latestOrder, setLatestOrder] = useState(() => {
    try {
      const fromUrl = trackingOrderFromUrl();
      if (fromUrl) return fromUrl;
      const raw = localStorage.getItem('distrito_latest_order');
      if (!raw) return null;
      const stored = JSON.parse(raw);
      if (!stored?.timestamp || (Date.now() - stored.timestamp > 12 * 60 * 60 * 1000)) {
        localStorage.removeItem('distrito_latest_order');
        return null;
      }
      return stored;
    } catch {
      return null;
    }
  });
  
  // Install Prompt State
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [showInstallBanner, setShowInstallBanner] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  // Categories drag-to-scroll refs
  const categoriesRef = useRef(null);
  const isDraggingCategories = useRef(false);
  const startCategoriesX = useRef(0);
  const scrollLeftCategories = useRef(0);
  const draggedCategories = useRef(false);

  const handleCategoriesMouseDown = (e) => {
    isDraggingCategories.current = true;
    draggedCategories.current = false;
    startCategoriesX.current = e.pageX - (categoriesRef.current?.offsetLeft || 0);
    scrollLeftCategories.current = categoriesRef.current?.scrollLeft || 0;
  };

  const handleCategoriesMouseMove = (e) => {
    if (!isDraggingCategories.current || !categoriesRef.current) return;
    const x = e.pageX - (categoriesRef.current?.offsetLeft || 0);
    const walk = x - startCategoriesX.current;
    if (Math.abs(walk) > 5) {
      draggedCategories.current = true;
      categoriesRef.current.scrollLeft = scrollLeftCategories.current - walk;
    }
  };

  const handleCategoriesMouseUp = () => {
    isDraggingCategories.current = false;
  };

  useEffect(() => {
    // Detect iOS and Android
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice = /iphone|ipad|ipod/.test(userAgent);
    const isAndroidDevice = /android/.test(userAgent);
    const isStandalone = ('standalone' in window.navigator) && window.navigator.standalone || window.matchMedia('(display-mode: standalone)').matches;

    if (isIosDevice && !isStandalone) {
      setIsIOS(true);
      setShowInstallBanner(true);
    }

    if (isAndroidDevice && !isStandalone) {
      setIsAndroid(true);
      setShowInstallBanner(true); // Force show on Android even if beforeinstallprompt fails (HTTP network)
    }

    const handleBeforeInstallPrompt = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setShowInstallBanner(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    };
  }, []);

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowInstallBanner(false);
      }
      setDeferredPrompt(null);
    } else {
      // Fallback para Android en red local HTTP (no permite prompt nativo)
      alert('Para instalar la App: Abre el menú de Chrome (los 3 puntitos arriba a la derecha) y toca "Agregar a la pantalla principal".');
    }
  };

  const [ratedProducts, setRatedProducts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('distrito_rated_products') || '[]');
    } catch {
      return [];
    }
  });

  const handleRateProduct = async (productId, rating) => {
    if (ratedProducts.includes(productId)) return;

    try {
      // Optimistic UI update
      setProducts(prev => prev.map(p => {
        if (p.id === productId) {
          return {
            ...p,
            rating_sum: (p.rating_sum || 0) + rating,
            rating_count: (p.rating_count || 0) + 1
          };
        }
        return p;
      }));

      const newRated = [...ratedProducts, productId];
      setRatedProducts(newRated);
      localStorage.setItem('distrito_rated_products', JSON.stringify(newRated));

      await fetch(`${API_URL}/rate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ product_id: productId, rating })
      });
    } catch (err) {
      console.error('Error rating product', err);
    }
  };

  // Form State
  const [customer, setCustomer] = useState({ 
    name: '', 
    phone: '', 
    address: '',
    barrio: '',
    reference: '',
    apartment: '',
    tower: '',
    floor: '',
    latitude: null,
    longitude: null,
    placeId: '',
    locationAdjusted: false,
    locationConfirmed: false,
    comment: '',
    deliveryType: 'domicilio',
    paymentMethod: 'efectivo',
    cashAmount: '',
    transferBank: 'banco' // 'banco' = Llave Bre-B
  });

  const [copiedNequi, setCopiedNequi] = useState(false);
  const [copiedBanco, setCopiedBanco] = useState(false);

  const hasAutoShownClosedModal = useRef(false);
  const cashInputRef = useRef(null);
  const isMountedRef = useRef(true);
  const hasCompletedInitialLoadRef = useRef(false);
  const lastInitEtagRef = useRef('');
  const inFlightInitRef = useRef(false);
  const pendingFreshInitRef = useRef(false);
  const seenAnnouncementViewsRef = useRef(new Set());

  const sanitizeCopDigits = (raw) => String(raw ?? '').replace(/\D/g, '').replace(/^0+/, '');
  const parseCopCashValue = (raw) => {
    const digits = sanitizeCopDigits(raw);
    return digits ? parseInt(digits, 10) : 0;
  };

  useEffect(() => {
    isMountedRef.current = true;
    let sseDebounceTimer = null;

    const refreshSchedule = () => fetch(`${API_URL}/horarios/status`)
      .then(res => res.json()).then(data => {
        if (!isMountedRef.current) return;
        setHorariosStatus(data);
        if (data && data.isOpen === false && !hasAutoShownClosedModal.current) {
          hasAutoShownClosedModal.current = true;
          setIsScheduleModalOpen(true);
        }
      })
      .catch(() => {
        if (isMountedRef.current) {
          setHorariosStatus({ isOpen: false, statusText: 'No fue posible validar el horario' });
        }
      });

    const syncAnnouncementLive = () => {
      const returning = localStorage.getItem('distrito_latest_order') ? '1' : '0';
      fetch(`${API_URL}/announcement?returning=${returning}`, { cache: 'no-store' })
        .then((response) => response.json())
        .then((campaign) => {
          if (!isMountedRef.current) return;
          if (Array.isArray(campaign.promoCards)) {
            setPromoCards(campaign.promoCards);
            setPromoCard(campaign.promoCards.length > 0 ? campaign.promoCards[0] : null);
          } else if (campaign.promoCard !== undefined) {
            setPromoCard(campaign.promoCard);
            setPromoCards(campaign.promoCard ? [campaign.promoCard] : []);
          }

          const nextAnn = campaign.announcement || null;
          if (!nextAnn || !nextAnn.is_active || nextAnn.is_visible === false) {
            setAnnouncement(null);
            setIsAnnouncementOpen(false);
            return;
          }

          const viewKey = announcementStorageKey(nextAnn);
          setAnnouncement((prevAnn) => {
            if (shouldShowAnnouncement(nextAnn)) {
              setIsAnnouncementOpen(true);
              if (!seenAnnouncementViewsRef.current.has(viewKey)) {
                seenAnnouncementViewsRef.current.add(viewKey);
                recordAnnouncement(nextAnn.id, 'view');
              }
              return nextAnn;
            }
            if (prevAnn && String(prevAnn.id) === String(nextAnn.id)) {
              return nextAnn;
            }
            return prevAnn;
          });
        })
        .catch(() => {});
    };

    const applyInitPayload = (data) => {
      if (!isMountedRef.current || data?.status !== 'ok') return;
      const nextProducts = Array.isArray(data.products) ? data.products : [];
      const nextProductsMap = new Map(nextProducts.map((p) => [String(p.id), p]));

      setProducts(nextProducts);
      setSelectedProductDetail((cur) => {
        if (!cur) return null;
        const fresh = nextProductsMap.get(String(cur.id));
        if (!fresh || String(fresh.status || '').toLowerCase() === 'inactivo') return null;
        return fresh;
      });
      setSauceModalProduct((cur) => {
        if (!cur?.product) return cur;
        const fresh = nextProductsMap.get(String(cur.product.id));
        if (!fresh || String(fresh.status || '').toLowerCase() === 'inactivo') return null;
        return { ...cur, product: fresh };
      });
      setCart((prevCart) => {
        if (!Array.isArray(prevCart) || prevCart.length === 0) return prevCart;
        if (nextProducts.length === 0) return prevCart;
        return prevCart
          .map((item) => {
            if (item.is_custom) {
              const safeCustomQty = Math.min(50, Math.max(1, Math.round(Number(item.qty || item.quantity || 1))));
              return { ...item, qty: safeCustomQty };
            }
            const fresh = nextProductsMap.get(String(item.id));
            if (!fresh) return null;
            const freshStatus = String(fresh.status || 'Activo').toLowerCase();
            if (freshStatus === 'inactivo' || freshStatus === 'agotado') return null;
            if (fresh.track_stock && Number(fresh.stock || 0) <= 0) return null;
            const maxAllowed = fresh.track_stock
              ? Math.min(50, Math.max(1, Math.floor(Number(fresh.stock || 1))))
              : 50;
            const safeQty = Math.min(maxAllowed, Math.max(1, Math.round(Number(item.qty || item.quantity || 1))));
            return {
              ...item,
              qty: safeQty,
              title: fresh.title,
              price: fresh.price,
              original_price: fresh.original_price,
              discount_percent: fresh.discount_percent,
              has_discount: fresh.has_discount,
              image: fresh.image,
              stock: fresh.stock,
              track_stock: fresh.track_stock,
              status: fresh.status,
            };
          })
          .filter(Boolean);
      });

      setCategoriesData(Array.isArray(data.categories) ? data.categories : []);
      setAppBanners(Array.isArray(data.appBanners) ? data.appBanners : []);
      if (Number(data.appBannerInterval) > 0) {
        setAppBannerInterval(Number(data.appBannerInterval));
      }
      setBannerAnnouncement(data.announcement || null);
      setChefConfig(data.chefConfig || null);
      setChefItems(Array.isArray(data.chefItems) ? data.chefItems : []);

      if (Array.isArray(data.promoCards)) {
        setPromoCards(data.promoCards);
        setPromoCard(data.promoCards.length > 0 ? data.promoCards[0] : null);
      } else if (data.promoCard !== undefined) {
        setPromoCard(data.promoCard);
        setPromoCards(data.promoCard ? [data.promoCard] : []);
      }

      if (data.scheduleStatus) {
        setHorariosStatus(data.scheduleStatus);
        if (data.scheduleStatus.isOpen === false && !hasAutoShownClosedModal.current) {
          hasAutoShownClosedModal.current = true;
          setIsScheduleModalOpen(true);
        }
      }

      const nextSettings = data.settings || {};
      setSettings(nextSettings);
      applyWebTheme(nextSettings);
      setCustomer((current) => {
        const allowCash = nextSettings?.payment_efectivo !== false;
        const allowBreB = nextSettings?.payment_transferencia !== false;
        let nextMethod = current.paymentMethod;
        if (nextMethod === 'efectivo' && !allowCash && allowBreB) nextMethod = 'transferencia';
        else if (nextMethod === 'transferencia' && !allowBreB && allowCash) nextMethod = 'efectivo';
        return {
          ...current,
          paymentMethod: nextMethod,
          transferBank: 'banco',
        };
      });
      setCatalogRevision(Number(data.revision) || Date.now());
      syncAnnouncementLive();
    };

    const fetchCatalogInit = async ({ isInitial = false, forceFresh = false } = {}) => {
      if (inFlightInitRef.current) {
        if (forceFresh) {
          pendingFreshInitRef.current = true;
        }
        return;
      }
      inFlightInitRef.current = true;
      try {
        const headers = {};
        if (!isInitial && !forceFresh && lastInitEtagRef.current) {
          headers['If-None-Match'] = lastInitEtagRef.current;
        }
        const res = await fetch(`${API_URL}/init`, {
          cache: 'no-cache',
          headers,
        });
        if (res.status === 304) {
          return;
        }
        if (!res.ok) return;
        const etag = res.headers.get('ETag') || '';
        if (etag) {
          lastInitEtagRef.current = etag;
        }
        const data = await res.json();
        applyInitPayload(data);
      } catch (err) {
        if (isInitial) {
          console.error('Error fetching data:', err);
        }
      } finally {
        inFlightInitRef.current = false;
        if (!hasCompletedInitialLoadRef.current && isMountedRef.current) {
          hasCompletedInitialLoadRef.current = true;
          setLoading(false);
        }
        if (pendingFreshInitRef.current && isMountedRef.current) {
          pendingFreshInitRef.current = false;
          fetchCatalogInit({ forceFresh: true });
        }
      }
    };

    refreshSchedule();
    fetchCatalogInit({ isInitial: true });

    const scheduleTimer = setInterval(refreshSchedule, 60_000);
    const catalogFallbackTimer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        fetchCatalogInit();
      }
    }, 15_000);

    const scheduleImmediateRefresh = (forceFresh = false) => {
      if (sseDebounceTimer) clearTimeout(sseDebounceTimer);
      sseDebounceTimer = setTimeout(() => {
        fetchCatalogInit({ forceFresh });
      }, 220);
    };

    let catalogStream = null;
    if (typeof window !== 'undefined' && 'EventSource' in window) {
      try {
        catalogStream = new EventSource(`${API_URL}/catalog/stream`);
        catalogStream.addEventListener('catalog_updated', () => {
          scheduleImmediateRefresh(true);
        });
      } catch (_) {
        catalogStream = null;
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        fetchCatalogInit();
      }
    };
    const handleWindowFocus = () => {
      fetchCatalogInit();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleWindowFocus);

    return () => {
      isMountedRef.current = false;
      clearInterval(scheduleTimer);
      clearInterval(catalogFallbackTimer);
      if (sseDebounceTimer) clearTimeout(sseDebounceTimer);
      if (catalogStream) {
        try { catalogStream.close(); } catch (_) {}
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleWindowFocus);
    };
  }, []);

  useEffect(() => {
    if (latestOrder && sessionStorage.getItem('distrito_open_tracking_after_whatsapp') === 'true') {
      sessionStorage.removeItem('distrito_open_tracking_after_whatsapp');
      setIsTrackingOpen(true);
    }
  }, [latestOrder]);

  useEffect(() => {
    const registerPush = async () => {
      // Solo en entornos HTTPS o localhost que soporten ServiceWorker y Push
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) return;
      if (!window.isSecureContext && window.location.hostname !== 'localhost') return;

      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        // Si no hay permiso concedido previamente, no forzar prompt intrusivo al cargar
        if (Notification.permission !== 'granted') return;

        let subscription = await registration.pushManager.getSubscription();
        if (!subscription) {
          const rawKey = 'BBCJtzBn22IJcujyWlCCwtSAyWLfsiELTqWAjQcEiOuPX0yiad9P5LIpMJv5T8VwkHJU0vxLHTqFYImzLYWBQyU';
          const padding = '='.repeat((4 - (rawKey.length % 4)) % 4);
          const base64 = (rawKey + padding).replace(/-/g, '+').replace(/_/g, '/');
          const rawData = window.atob(base64);
          const applicationServerKey = new Uint8Array(rawData.length);
          for (let i = 0; i < rawData.length; ++i) {
            applicationServerKey[i] = rawData.charCodeAt(i);
          }

          subscription = await registration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey
          });
        }

        if (subscription) {
          await fetch(`${API_URL}/push/subscribe`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subscription })
          });
        }
      } catch (error) {
        // En desarrollo local por IP o cuando los servidores de Google FCM / Mozilla no están accesibles
        console.warn('Suscripción Push no disponible en este entorno:', error?.message || error);
      }
    };

    registerPush();
  }, []);

  const categories = useMemo(() => {
    let baseCategories = [];
    
    // Categoría "Destacados"
    const hasFeatured = products.some(p => p.is_featured);
    const featuredCategory = hasFeatured ? { id: 'featured', name: 'Destacados', iconStr: '⭐' } : null;

    if (categoriesData.length > 0) {
      baseCategories = categoriesData.map(c => ({ id: c.name, name: c.name, iconStr: c.image }));
    } else {
      const cats = new Set(products.map(p => p.category));
      baseCategories = Array.from(cats).map(c => ({ id: c, name: c, iconStr: '🏷️' }));
    }

    if (featuredCategory) {
      return [featuredCategory, ...baseCategories];
    }
    return baseCategories;
  }, [products, categoriesData]);

  // Sincronizar categoría activa por defecto si no está seleccionada o ya no existe
  useEffect(() => {
    if (categories.length > 0) {
      const exists = categories.some(c => c.id === activeCategory);
      if (!exists) {
        setActiveCategory(categories[0].id);
      }
    }
  }, [categories, activeCategory]);

  const filteredProducts = useMemo(() => {
    let list = products;
    if (activeCategory === 'featured') {
      list = list.filter(p => p.is_featured);
    } else if (activeCategory) {
      list = list.filter(p => p.category === activeCategory);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(p => 
        (p.title && p.title.toLowerCase().includes(q)) || 
        (p.description && p.description.toLowerCase().includes(q))
      );
    }
    return list;
  }, [activeCategory, products, searchQuery]);

  const parsedPromoCards = useMemo(() => {
    return (promoCards || [])
      .filter(card => card && card.is_active !== false)
      .map(card => {
        let parsed = {};
        try {
          parsed = typeof card.body === 'string' ? JSON.parse(card.body) : (card.body || {});
        } catch {}
        return {
          id: card.id,
          title: card.title,
          day: parsed.day || 'MARTES',
          date: parsed.date || '13 DE OCTUBRE',
          headline: parsed.headline || 'DOMICILIO',
          highlight: parsed.highlight || 'GRATIS',
          condition: parsed.condition || 'En compras superiores a',
          price: parsed.price || card.cta_label || '$ 30.000 COP',
          terms: parsed.terms || '* Términos y condiciones aplican.'
        };
      });
  }, [promoCards]);

  const promoFields = parsedPromoCards[0] || null;

  const addToCart = (product, quantity = 1, notes = '') => {
    if (!product) return;
    if (!product.is_custom) {
      const prodStatus = String(product.status || 'Activo').toLowerCase();
      if (prodStatus === 'inactivo' || prodStatus === 'agotado') return;
    }
    if (product.track_stock && Number(product.stock) <= 0) return;
    const maxAllowed = (!product.is_custom && product.track_stock)
      ? Math.min(50, Math.max(1, Math.floor(Number(product.stock || 1))))
      : 50;
    const qtyToAdd = Math.min(maxAllowed, Math.max(1, Math.round(Number(quantity) || 1)));
    const cleanNotes = typeof notes === 'string' ? notes.trim() : '';
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id && (item.notes || '') === cleanNotes);
      if (existing) {
        return prev.map(item => (item.id === product.id && (item.notes || '') === cleanNotes)
          ? { ...item, qty: Math.min(maxAllowed, Math.round(Number(item.qty || 1)) + qtyToAdd) }
          : item);
      }
      return [...prev, { ...product, qty: qtyToAdd, notes: cleanNotes }];
    });
  };

  const updateQty = (id, delta, notes = undefined) => {
    setCart(prev => prev.map(item => {
      const matches = notes !== undefined
        ? (item.id === id && (item.notes || '') === notes)
        : (item.id === id);
      if (matches) {
        const newQty = Math.round(Number(item.qty || 1)) + Math.round(Number(delta) || 0);
        if (newQty > 50) return item;
        if (item.track_stock && newQty > Number(item.stock || 0)) return item;
        return newQty > 0 ? { ...item, qty: newQty } : { ...item, qty: 0 };
      }
      return item;
    }).filter(item => item.qty > 0));
  };

  const removeItem = (id, notes = undefined) => setCart(prev => prev.filter(item => {
    if (notes !== undefined) {
      return !(item.id === id && (item.notes || '') === (notes || ''));
    }
    return item.id !== id;
  }));

  useEffect(() => {
    if (cart.length === 0 && checkoutStep > 1) {
      setCheckoutStep(1);
    }
  }, [cart.length, checkoutStep]);

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const deliveryFee = customer.deliveryType === 'domicilio' ? Math.max(0, Number(settings.delivery_cost || 0)) : 0;
  const orderTotal = subtotal + deliveryFee;
  const cartTotalItems = cart.reduce((sum, item) => sum + item.qty, 0);
  const handleInputFocus = (e) => {
    const target = e.target;
    setTimeout(() => {
      if (target && typeof target.scrollIntoView === 'function') {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }, 150);
  };
  const formatter = useMemo(() => ({
    format: (value) => {
      const num = Math.round(Number(value) || 0);
      return num < 0 ? `-$${Math.abs(num).toLocaleString('es-CO')}` : `$${num.toLocaleString('es-CO')}`;
    },
  }), []);

  const getAdicionEmoji = (title) => {
    const t = (title || '').toLowerCase();
    if (t.includes('carne')) return '🥩';
    if (t.includes('papa')) return '🍟';
    if (t.includes('queso') || t.includes('cheddar')) return '🧀';
    if (t.includes('tocineta') || t.includes('bacon')) return '🥓';
    if (t.includes('piña')) return '🍍';
    if (t.includes('maíz') || t.includes('maiz')) return '🌽';
    if (t.includes('tártara') || t.includes('tartara')) return '🥣';
    if (t.includes('bbq')) return '🍖';
    if (t.includes('leña') || t.includes('leña')) return '🔥';
    if (t.includes('rosada')) return '🌸';
    return '🥫';
  };

  const currentProductAdicionales = useMemo(() => {
    if (!sauceModalProduct?.product) return [];
    const prod = sauceModalProduct.product;
    const allDbAdicionales = (products || []).filter(p => {
      const statusLower = String(p.status || 'Activo').toLowerCase();
      const isActive = statusLower !== 'inactivo' && statusLower !== 'agotado';
      const inStock = !p.track_stock || Number(p.stock || 0) > 0;
      const catLower = String(p.category || '').trim().toLowerCase();
      return isActive && inStock && (catLower === 'adicionales' || (p.title && p.title.toLowerCase().includes('salsa')));
    });

    let filtered = [];
    if (Array.isArray(prod.adicionales_ids) && prod.adicionales_ids.length > 0) {
      const allowedIds = new Set(prod.adicionales_ids.map((id) => String(id)));
      filtered = allDbAdicionales.filter(a => allowedIds.has(String(a.id)));
    } else {
      filtered = allDbAdicionales;
    }

    return filtered.map(item => ({
      ...item,
      emoji: getAdicionEmoji(item.title),
      price: Math.max(0, Number(item.price) || 0)
    }));
  }, [sauceModalProduct, products]);

  const isBeverageOrSauce = (product) => {
    if (!product) return false;
    const cat = (product.category || '').toLowerCase();
    const title = (product.title || '').toLowerCase();
    if (cat.includes('bebida') || cat.includes('gaseosa') || cat.includes('adicional') || cat.includes('salsa')) return true;
    if (['coca', 'cola', 'pepsi', 'sprite', 'quatro', 'agua', 'jugo', 'hit', 'manzana', 'cerveza', 'salsa', 'crema leña'].some(w => title.includes(w))) return true;
    return false;
  };

  const handleSauceQtyChange = (adicionId, delta) => {
    setSelectedSauces(prev => {
      const current = prev[adicionId] || 0;
      const next = Math.max(0, current + delta);
      if (next === 0) {
        const copy = { ...prev };
        delete copy[adicionId];
        return copy;
      }
      return { ...prev, [adicionId]: next };
    });
  };

  const totalSauceItems = Object.values(selectedSauces).reduce((a, b) => a + b, 0);
  const totalSaucesExtraPrice = Object.entries(selectedSauces).reduce((sum, [id, qty]) => {
    const item = currentProductAdicionales.find(s => s.id === id);
    return sum + (item ? (Number(item.price) || 0) * qty : 0);
  }, 0);

  const closeSauceModal = () => {
    setSauceModalProduct(null);
    setSelectedSauces({});
    setProductNotes('');
  };

  const confirmAddWithSauces = () => {
    if (!sauceModalProduct) return;
    addToCart(sauceModalProduct.product, sauceModalProduct.quantity, productNotes);
    Object.entries(selectedSauces).forEach(([adicionId, qty]) => {
      if (qty > 0) {
        const itemObj = currentProductAdicionales.find(s => s.id === adicionId);
        if (itemObj) {
          addToCart(itemObj, qty);
        }
      }
    });
    setSauceModalProduct(null);
    setSelectedSauces({});
    setProductNotes('');
  };

  const skipSaucesAndAdd = () => {
    if (!sauceModalProduct) return;
    addToCart(sauceModalProduct.product, sauceModalProduct.quantity, productNotes);
    setSauceModalProduct(null);
    setSelectedSauces({});
    setProductNotes('');
  };


  const copyToClipboard = (text, type) => {
    navigator.clipboard.writeText(text);
    if (type === 'nequi') { setCopiedNequi(true); setTimeout(() => setCopiedNequi(false), 2000); }
    if (type === 'banco') { setCopiedBanco(true); setTimeout(() => setCopiedBanco(false), 2000); }
  };

  const handlePhoneChange = (e) => {
    let val = e.target.value.replace(/\D/g, '');
    if (val.startsWith('57') && val.length > 10) {
      val = val.slice(2);
    }
    val = val.slice(0, 10);
    setCustomer(prev => ({ ...prev, phone: val }));
  };

  const handlePhoneKeyDown = (e) => {
    if (
      ['Backspace', 'Delete', 'Tab', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Enter'].includes(e.key) ||
      e.ctrlKey || e.metaKey
    ) {
      return;
    }
    if (!/^\d$/.test(e.key)) {
      e.preventDefault();
    }
  };

  const handlePhonePaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData.getData('text') || '';
    let digits = text.replace(/\D/g, '');
    if (digits.startsWith('57') && digits.length > 10) {
      digits = digits.slice(2);
    }
    setCustomer(prev => ({ ...prev, phone: digits.slice(0, 10) }));
  };

  const handleCheckout = async (e) => {
    if (e) e.preventDefault();
    if (loading) return;
    if (cart.length === 0) {
      alert("Tu carrito está vacío.");
      return;
    }
    if (products.length > 0) {
      const activeById = new Map(products.map((p) => [String(p.id), p]));
      const unavailableItems = cart.filter((item) => {
        if (item.is_custom) return false;
        const fresh = activeById.get(String(item.id));
        if (!fresh) return true;
        const st = String(fresh.status || 'Activo').toLowerCase();
        if (st === 'inactivo' || st === 'agotado') return true;
        if (fresh.track_stock && Number(fresh.stock || 0) <= 0) return true;
        return false;
      });
      if (unavailableItems.length > 0) {
        const unavailableIds = new Set(unavailableItems.map((i) => String(i.id)));
        const names = [...new Set(unavailableItems.map((i) => smartTitleCase(i.title || 'Producto')))].join(', ');
        setCart((prev) => prev.filter((i) => i.is_custom || !unavailableIds.has(String(i.id))));
        setCheckoutStep(1);
        alert(`"${names}" ya no está disponible en este momento y fue retirado de tu carrito. Por favor revisa tu pedido para continuar.`);
        return;
      }
    }
    if (!horariosStatus?.isOpen) {
      alert(`No podemos recibir el pedido: ${horariosStatus?.statusText || 'restaurante cerrado'}.`);
      return;
    }
    if (!customer.name || !customer.name.trim()) {
      alert("Por favor ingresa tu nombre y apellido.");
      return;
    }
    const cleanPhone = String(customer.phone || '').replace(/\D/g, '');
    if (!cleanPhone) {
      alert("Por favor ingresa tu número de teléfono (WhatsApp).");
      return;
    }
    if (!cleanPhone.startsWith('3') && !cleanPhone.startsWith('60')) {
      alert("El número de teléfono debe ser un celular válido de Colombia (debe iniciar con 3, ej: 300 123 4567).");
      return;
    }
    if (cleanPhone.length < 9 || cleanPhone.length > 10) {
      alert("El número de teléfono debe tener 10 dígitos (ej: 300 123 4567).");
      return;
    }
    if (customer.deliveryType === 'domicilio' && (!customer.address || !customer.barrio)) {
      alert("Por favor ingresa la dirección y el barrio para el domicilio.");
      return;
    }
    const minOrderNum = Math.max(0, Number(settings.min_order || 0));
    if (customer.deliveryType === 'domicilio' && minOrderNum > 0 && subtotal < minOrderNum) {
      alert(`El pedido mínimo para domicilio es de ${formatter.format(minOrderNum)}. Te faltan ${formatter.format(minOrderNum - subtotal)}.`);
      return;
    }
    const parsedCashAmount = customer.paymentMethod === 'efectivo'
      ? parseCopCashValue(customer.cashAmount || cashInputRef.current?.value)
      : 0;
    if (customer.paymentMethod === 'efectivo' && !parsedCashAmount) {
      alert("Por favor ingresa con cuánto vas a pagar.");
      return;
    }
    if (customer.paymentMethod === 'efectivo' && parsedCashAmount < orderTotal) {
      alert(`El valor con el que pagas (${formatter.format(parsedCashAmount)}) debe cubrir el total de ${formatter.format(orderTotal)}.`);
      return;
    }

    const isMobile = typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    let whatsappWindow = null;
    if (!isMobile) {
      try {
        whatsappWindow = window.open('about:blank', 'distrito-order-whatsapp');
        if (whatsappWindow) whatsappWindow.opener = null;
      } catch {
        whatsappWindow = null;
      }
    }
    
    setLoading(true);
    const phoneNumber = settings.whatsapp_number || "573000000000";
    const normalizedCustomer = {
      ...customer,
      name: smartTitleCase(customer.name),
      address: smartAddressCase(customer.address),
      barrio: smartTitleCase(customer.barrio),
      reference: smartSentenceCase(customer.reference),
      comment: smartSentenceCase(customer.comment),
    };
    setCustomer(normalizedCustomer);
    
    let dbOrderId = null;
    let trackingToken = '';
    let confirmedSubtotal = subtotal;
    let confirmedDeliveryFee = deliveryFee;
    let confirmedTotal = orderTotal;
    let confirmedChange = normalizedCustomer.paymentMethod === 'efectivo' ? Math.max(0, parsedCashAmount - orderTotal) : 0;

    try {
      // 1. Enviar la orden al backend (Dashboard CRM/Ventas) y obtener el ID
      // Si el cliente está autenticado en web, usar authFetch (incluye cookie HttpOnly, X-CSRF-Token y auto-refresh en 401).
      // Si es invitado explícito, enviar petición pública sin credenciales de sesión ficticias.
      const checkoutPayload = JSON.stringify({
        source: 'Web',
        customer: {
          ...normalizedCustomer,
          cashAmount: normalizedCustomer.paymentMethod === 'efectivo' ? parsedCashAmount : '',
          source: 'Web'
        },
        cart: cart.map((item) => (item.is_custom ? {
          id: item.id,
          quantity: Math.min(50, Math.max(1, Math.round(Number(item.quantity || item.qty || 1)))),
          notes: smartSentenceCase(item.chef_user_note || ''),
          is_custom: true,
          title: smartTitleCase(item.title),
          category: item.category || 'Modo Chef',
          base_id: item.base_id,
          adiciones: item.adiciones || [],
          modifiers: item.modifiers || [],
        } : {
          id: item.id,
          title: item.title || '',
          quantity: Math.min(50, Math.max(1, Math.round(Number(item.quantity || item.qty || 1)))),
          notes: smartSentenceCase(item.notes || ''),
        }))
      });
      const res = !isMobilePwa && isCustomerLoggedIn && customerAuthFetch
        ? await customerAuthFetch('/checkout', {
            method: 'POST',
            body: checkoutPayload,
          })
        : await fetch(`${API_URL}/checkout`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Client-Platform': 'web'
            },
            body: checkoutPayload,
          });
      const data = await res.json();
      if (!res.ok || data.status !== 'ok' || !data.order_id) {
        if (data.schedule) setHorariosStatus(data.schedule);
        throw new Error(data.error || data.message || 'El pedido no pudo ser confirmado');
      }
      dbOrderId = data.order_id;
      trackingToken = data.tracking_token || '';
      confirmedSubtotal = Number(data.subtotal ?? subtotal);
      confirmedDeliveryFee = Number(data.delivery_fee ?? deliveryFee);
      confirmedTotal = Number(data.total ?? orderTotal);
      confirmedChange = Number(data.change_required ?? (customer.paymentMethod === 'efectivo' ? Math.max(0, parsedCashAmount - confirmedTotal) : 0));
      if (!trackingToken) throw new Error('No fue posible generar el seguimiento temporal del pedido');
    } catch (error) {
      whatsappWindow?.close();
      setLoading(false);
      alert(error.message || 'No fue posible confirmar el pedido. No se realizó ningún cobro ni reserva.');
      return;
    }

    // URL corta de rastreo: /rastrear/ID?c=últimos4dígitosTel
    const phoneCode = customer.phone.replace(/\D/g, '').slice(-4);
    const trackingUrl = `https://www.distritobg.app/rastrear/${dbOrderId}?c=${phoneCode}`;

    const message = buildNewOrderWhatsAppMessage({
      orderId: dbOrderId,
      customer: {
        ...normalizedCustomer,
        cashAmount: normalizedCustomer.paymentMethod === 'efectivo' ? parsedCashAmount : '',
      },
      items: cart.map((item) => ({
        ...item,
        title: smartTitleCase(item.title),
        notes: smartSentenceCase(item.notes || ''),
        chef_user_note: smartSentenceCase(item.chef_user_note || ''),
      })),
      trackingUrl,
      subtotal: confirmedSubtotal,
      deliveryFee: confirmedDeliveryFee,
      total: confirmedTotal,
      change: confirmedChange,
      restaurantName: settings.restaurant_name || 'Distric House',
    });
    const whatsappUrl = createWhatsAppUrl(phoneNumber, message);


    const tracking = { id: dbOrderId, phone: customer.phone, token: trackingToken, timestamp: Date.now() };
    localStorage.setItem('distrito_latest_order', JSON.stringify(tracking));
    setLatestOrder({ ...tracking, whatsappUrl });
    setCart([]);
    setCustomer((prev) => ({ ...prev, comment: '', cashAmount: '' }));
    setCheckoutStep(1);
    setIsCartOpenMobile(false);
    setIsTrackingOpen(true);
    setLoading(false);
    if (whatsappWindow) {
      whatsappWindow.location.replace(whatsappUrl);
      whatsappWindow.focus();
    } else {
      sessionStorage.setItem('distrito_open_tracking_after_whatsapp', 'true');
      window.location.assign(whatsappUrl);
    }
  };
  const isOpen = Boolean(horariosStatus?.isOpen);
  const scheduleText = horariosStatus?.currentSchedule
    ? `${String(horariosStatus.currentSchedule.open_time || '').slice(0, 5)}–${String(horariosStatus.currentSchedule.close_time || '').slice(0, 5)}`
    : horariosStatus?.statusText;

  if (loading) {
    return (
      <div 
        className="global-loader-container" 
        role="status" 
        aria-live="polite" 
        aria-label="Cargando menú. Preparando tu experiencia"
      >
        <div className="distric-loader-spinner-wrapper" aria-hidden="true">
          <svg 
            className="distric-loader-svg" 
            viewBox="0 0 100 100" 
            fill="none" 
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Anillo circular gris claro de fondo */}
            <circle 
              className="distric-loader-bg-ring" 
              cx="50" 
              cy="50" 
              r="44" 
              stroke="#E5E5E5" 
              strokeWidth="5.5" 
            />
            {/* Segmento de progreso rojo con rotación continua */}
            <circle 
              className="distric-loader-progress-ring" 
              cx="50" 
              cy="50" 
              r="44" 
              stroke="#B30401" 
              strokeWidth="5.5" 
              strokeLinecap="round" 
              strokeDasharray="80 200" 
            />
          </svg>
          {/* Estrella de ocho puntas oficial de la marca en el centro */}
          <div className="distric-loader-star-center">
            <img 
              src={districStar} 
              alt="" 
              className="distric-loader-star-img" 
              loading="eager" 
              decoding="sync"
            />
          </div>
        </div>

        <div className="distric-loader-text-block">
          <h1 className="distric-loader-title">Cargando Menú...</h1>
          <p className="distric-loader-subtitle">
            <span>Preparando</span>
            <span>tu experiencia</span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Main Area */}
      <main className="main-content">
        {isMobilePwa ? (
          <MobilePwaExperience
            products={products}
            categories={categories}
            activeCategory={activeCategory}
            setActiveCategory={setActiveCategory}
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            appBanners={appBanners}
            appBannerInterval={appBannerInterval}
            catalogRevision={catalogRevision}
            announcement={bannerAnnouncement || announcement}
            chefConfig={chefConfig}
            chefItems={chefItems}
            settings={settings}
            logoImg={logoImg}
            isOpen={isOpen}
            formatter={formatter}
            cart={cart}
            cartTotalItems={cartTotalItems}
            isCartOpen={isCartOpenMobile}
            isOverlayOpen={Boolean(isCartOpenMobile || isTrackingOpen || selectedProductDetail || sauceModalProduct || isScheduleModalOpen || isAnnouncementOpen)}
            customer={customer}
            setCustomer={setCustomer}
            latestOrder={latestOrder}
            onSelectProduct={(prod) => {
              setSelectedProductDetail(prod);
              setDetailModalQty(1);
            }}
            onQuickAddProduct={(prod) => {
              if (!isOpen) {
                setIsScheduleModalOpen(true);
                return;
              }
              if ((prod.track_stock && Number(prod.stock) <= 0) || prod.status === 'Agotado') return;
              if (isBeverageOrSauce(prod)) {
                addToCart(prod, 1);
              } else {
                setSauceModalProduct({ product: prod, quantity: 1 });
                setSelectedSauces({});
              }
            }}
            onOpenCart={() => {
              setCheckoutStep(1);
              setIsCartOpenMobile(true);
            }}
            onOpenSchedule={() => setIsScheduleModalOpen(true)}
            onOpenTracking={() => setIsTrackingOpen(true)}
            onTrackCustomOrder={(customOrd) => {
              setLatestOrder((prev) => ({ ...(prev || {}), ...customOrd, token: '' }));
              setIsTrackingOpen(true);
            }}
            onAddChefToCart={(prod, qty, notes) => addToCart(prod, qty, notes)}
          />
        ) : (
        <>
        {/* Top Navbar Minimalista Premium */}
        <header className="top-navbar">
          <div className="nav-left">
            <button 
              className="mobile-menu-btn" 
              onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
              aria-label="Menú de navegación"
            >
              <Menu size={22} color="#111111" />
            </button>
            <div className="nav-logo">
              <a href="#" onClick={(e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
                <img src={settings.web_logo || logoImg} alt={settings.restaurant_name || 'Distric House'} />
              </a>
            </div>
          </div>
          
          <nav className={`nav-links ${isMobileMenuOpen ? 'open' : ''}`}>
            <a 
              href="#menu" 
              className="active" 
              onClick={(e) => { 
                e.preventDefault(); 
                setIsMobileMenuOpen(false); 
                categoriesRef.current?.scrollIntoView({ behavior: 'smooth' }); 
              }}
            >
              Menú
            </a>
            <a 
              href="#promociones" 
              onClick={(e) => { 
                e.preventDefault(); 
                setIsMobileMenuOpen(false); 
                const promoCategory = categories.find(c => c.name.toLowerCase().includes('promo') || c.name.toLowerCase().includes('combo') || c.id === 'featured');
                if (promoCategory) setActiveCategory(promoCategory.id);
                categoriesRef.current?.scrollIntoView({ behavior: 'smooth' }); 
              }}
            >
              Promociones
            </a>
            <a 
              href="#nosotros" 
              onClick={(e) => { 
                e.preventDefault(); 
                setIsMobileMenuOpen(false); 
                document.getElementById('nosotros')?.scrollIntoView({ behavior: 'smooth' }); 
              }}
            >
              Nosotros
            </a>
            <a 
              href="#ubicaciones" 
              onClick={(e) => { 
                e.preventDefault(); 
                setIsMobileMenuOpen(false); 
                document.getElementById('ubicaciones')?.scrollIntoView({ behavior: 'smooth' }); 
              }}
            >
              Ubicaciones
            </a>
            <a 
              href="#contacto" 
              onClick={(e) => { 
                e.preventDefault(); 
                setIsMobileMenuOpen(false); 
                document.getElementById('contacto')?.scrollIntoView({ behavior: 'smooth' }); 
              }}
            >
              Contacto
            </a>
            <button 
              className="tracking-nav-button" 
              onClick={() => { setIsMobileMenuOpen(false); setIsTrackingOpen(true); }}
            >
              Rastrear Pedido
            </button>
          </nav>
          
          <div className="nav-actions">
            {/* Buscador de escritorio integrado */}
            <div className="nav-search-bar">
              <Search size={16} className="nav-search-icon" />
              <input
                type="text"
                placeholder="Buscar en el menú..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="nav-search-input"
              />
              {searchQuery && (
                <button 
                  className="nav-search-clear" 
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div 
              className={`status-indicator ${isOpen ? 'is-open' : 'is-closed'}`}
              role={!isOpen ? 'button' : undefined}
              tabIndex={!isOpen ? 0 : undefined}
              title={!isOpen ? 'Restaurante cerrado. Toca para ver horarios' : undefined}
              onClick={() => {
                if (!isOpen) setIsScheduleModalOpen(true);
              }}
              onKeyDown={(e) => {
                if (!isOpen && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault();
                  setIsScheduleModalOpen(true);
                }
              }}
            >
              <span className="dot" style={{ backgroundColor: isOpen ? '#16A34A' : '#EF4444' }}></span>
              <div className="status-text-row">
                <strong>{isOpen ? 'Abierto' : 'Cerrado'}</strong>
                <span>{scheduleText}</span>
              </div>
            </div>

            {/* Botón lupa para móviles al lado del carrito */}
            <button 
              className="mobile-search-toggle-btn"
              onClick={() => setIsMobileSearchOpen(!isMobileSearchOpen)}
              aria-label={isMobileSearchOpen ? "Cerrar búsqueda" : "Abrir buscador"}
            >
              <Search size={20} color="#111111" />
            </button>

            <button
              type="button"
              onClick={() => (isCustomerLoggedIn ? setIsAccountDrawerOpen(true) : setIsAuthModalOpen(true))}
              aria-label={isCustomerLoggedIn ? 'Mi cuenta' : 'Iniciar sesión'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 11px',
                borderRadius: 999,
                border: '1px solid #e5e7eb',
                background: isCustomerLoggedIn ? '#8b0000' : '#ffffff',
                color: isCustomerLoggedIn ? '#ffffff' : '#111111',
                fontSize: 12,
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              <User size={15} />
              <span>{isCustomerLoggedIn ? (authCustomer?.name?.split(' ')[0] || 'Mi Cuenta') : 'Ingresar'}</span>
            </button>

            <button 
              className="desktop-cart-icon" 
              onClick={() => setIsCartOpenMobile(true)}
              aria-label="Ver carrito"
            >
              <ShoppingCart size={20} color="#111111" />
              {cartTotalItems > 0 && <span className="badge">{cartTotalItems}</span>}
            </button>
          </div>
        </header>

        <CustomerAuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />
        <CustomerAccountDrawer
          isOpen={isAccountDrawerOpen}
          onClose={() => setIsAccountDrawerOpen(false)}
          onSelectAddress={(addr) => {
            setCustomer((prev) => ({
              ...prev,
              name: authCustomer?.name || prev.name,
              phone: authCustomer?.phone || prev.phone,
              address: addr.address || prev.address,
              barrio: addr.barrio || prev.barrio,
            }));
          }}
        />

        {/* Buscador desplegable para móviles al pulsar la lupa */}
        {isMobileSearchOpen && (
          <div className="mobile-search-bar-container is-open">
            <div className="mobile-search-bar">
              <Search size={18} className="nav-search-icon" />
              <input
                type="text"
                placeholder="¿Qué se te antoja hoy? Buscar..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="mobile-search-input"
                autoFocus
              />
              {searchQuery && (
                <button 
                  className="nav-search-clear" 
                  onClick={() => setSearchQuery('')}
                  aria-label="Limpiar búsqueda"
                >
                  <X size={16} />
                </button>
              )}
            </div>
          </div>
        )}

        {/* Banner Principal Minimalista Premium */}
        <section className="hero-banner-minimal">
          <div className="hero-banner-container">
            <div className="hero-logo-wrapper">
              <img 
                src={heroLogo || settings.logo || logoImg} 
                alt={settings.restaurant_name || 'Distric House'} 
                className="hero-logo-img"
              />
            </div>
          </div>
        </section>

        {/* Sección: Información Clave (Minimalista Premium) */}
        <section className="key-info-section" aria-label="Información clave">
          <div className="key-info-container">
            {/* Bloque 1: Horario de atención */}
            <div 
              className="key-info-card key-info-clickable" 
              onClick={() => setIsScheduleModalOpen(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsScheduleModalOpen(true); } }}
              title="Toca para ver el horario completo"
            >
              <div className="key-info-icon-wrapper">
                <Clock size={22} className="key-info-icon" />
              </div>
              <div className="key-info-content">
                <h3 className="key-info-title">Horario de Atención</h3>
                <p className="key-info-text">
                  {scheduleText || (horariosStatus?.schedule ? 'Consulta nuestro horario' : 'Consulta nuestro horario')}
                </p>
                <span className="key-info-action">
                  Ver Horarios Detallados
                </span>
              </div>
            </div>

            {/* Bloque 2: Nuestra ubicación */}
            <div className="key-info-card">
              <div className="key-info-icon-wrapper">
                <MapPin size={22} className="key-info-icon" />
              </div>
              <div className="key-info-content">
                <h3 className="key-info-title">Nuestra Ubicación</h3>
                <p className="key-info-text">
                  {settings.kitchen_address || settings.address || 'Ubicación disponible en tienda'}
                </p>
                <a 
                  href={settings.google_maps_url || settings.maps_url || 'https://maps.app.goo.gl/UZruoBZWSpVQcaND8'}
                  target="_blank" 
                  rel="noopener noreferrer" 
                  className="key-info-action key-info-link"
                >
                  Ver en el Mapa <ExternalLink size={13} className="inline-action-icon" />
                </a>
              </div>
            </div>

            {/* Bloque 3: ¿Dudas o pedidos? */}
            <div className="key-info-card">
              <div className="key-info-icon-wrapper">
                <MessageCircle size={22} className="key-info-icon" />
              </div>
              <div className="key-info-content">
                <h3 className="key-info-title">¿Dudas o Pedidos?</h3>
                <p className="key-info-text">Escríbenos por WhatsApp</p>
                {settings.whatsapp_number ? (
                  <a 
                    href={`https://wa.me/${settings.whatsapp_number.replace(/\D/g, '')}?text=${encodeURIComponent('Hola Distric House, me gustaría hacer una consulta sobre su menú y pedidos.')}`}
                    target="_blank" 
                    rel="noopener noreferrer" 
                    className="key-info-action key-info-link"
                  >
                    Enviar Mensaje <ExternalLink size={13} className="inline-action-icon" />
                  </a>
                ) : (
                  <span className="key-info-text-muted">Canal oficial activo</span>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* Selector de Modo de Entrega (Únicamente 2 opciones: Recoger en local y Domicilio) */}
        <section className="delivery-mode-section">
          <div className="delivery-mode-container">
            <div className="delivery-mode-grid">
              <button
                type="button"
                className={`delivery-mode-card ${customer.deliveryType === 'recoger' ? 'active' : ''}`}
                onClick={() => setCustomer(prev => ({ ...prev, deliveryType: 'recoger' }))}
              >
                <div className="delivery-mode-icon-circle">
                  <ShoppingBag size={24} strokeWidth={2.2} />
                </div>
                <div className="delivery-mode-info">
                  <span className="delivery-mode-title">Recoger en Local</span>
                  <span className="delivery-mode-subtitle">Listo para recoger</span>
                </div>
              </button>

              <button
                type="button"
                className={`delivery-mode-card ${customer.deliveryType === 'domicilio' ? 'active' : ''}`}
                onClick={() => setCustomer(prev => ({ ...prev, deliveryType: 'domicilio' }))}
              >
                <div className="delivery-mode-icon-circle">
                  <Car size={24} strokeWidth={2.2} />
                </div>
                <div className="delivery-mode-info">
                  <span className="delivery-mode-title">Domicilio</span>
                  <span className="delivery-mode-subtitle">Te llevamos tu pedido</span>
                </div>
              </button>
            </div>
          </div>
        </section>

        <div className="menu-header-bar" id="menu">
          <h2 className="section-title">Nuestro Menú</h2>
          {searchQuery && (
            <p className="search-active-indicator">
              Mostrando resultados para: <strong>"{searchQuery}"</strong> (
              <button className="search-reset-btn" onClick={() => setSearchQuery('')}>Borrar filtro</button>)
            </p>
          )}
        </div>

        <div className="shop-layout">
          <div className="shop-products">
            {/* Categories */}
            <div
              className="categories"
              ref={categoriesRef}
              onMouseDown={handleCategoriesMouseDown}
              onMouseMove={handleCategoriesMouseMove}
              onMouseUp={handleCategoriesMouseUp}
              onMouseLeave={handleCategoriesMouseUp}
            >
              {categories.map(cat => {
                return (
                  <button 
                    key={cat.id} 
                    className={`category-btn ${activeCategory === cat.id ? 'active' : ''}`}
                    onClick={() => {
                      if (draggedCategories.current) return;
                      setActiveCategory(cat.id);
                    }}
                  >
                    <span className="cat-icon">{cat.iconStr || '🍔'}</span>
                    {smartTitleCase(cat.name)}
                  </button>
                )
              })}
            </div>

            {/* TARJETAS DE ANUNCIO EN MÓVILES (aparecen abajo de cada uno) */}
            {parsedPromoCards.length > 0 && (
              <div className="promo-delivery-mobile-stack">
                {parsedPromoCards.map(promo => (
                  <aside 
                    key={promo.id}
                    className="promo-delivery-banner-mobile"
                    aria-label={`Tarjeta de Anuncio ${promo.day} ${promo.date}`}
                  >
                    <div className="promo-mobile-badge-col">
                      <span className="promo-mobile-day">{promo.day}</span>
                      <span className="promo-mobile-date">{promo.date}</span>
                    </div>
                    <div className="promo-mobile-center-col">
                      <div className="promo-mobile-title-row">
                        <span className="promo-mobile-icon-wrap" aria-hidden="true">
                          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <circle cx="5.5" cy="17.5" r="3.5" />
                            <circle cx="18.5" cy="17.5" r="3.5" />
                            <path d="M15 6h-3l-2.5 5H18l-1.5-5z" />
                            <path d="M9.5 11l-3 6.5" />
                            <path d="M14 17.5h-4.5" />
                            <path d="M18.5 14a3.5 3.5 0 0 0-3.5-3.5h-1" />
                          </svg>
                        </span>
                        <strong className="promo-mobile-headline">{promo.headline} <span className="text-red">{promo.highlight}</span></strong>
                        <img src={districStar} alt="" className="promo-mobile-star" aria-hidden="true" />
                      </div>
                      <div className="promo-mobile-condition">
                        {promo.condition} <strong className="promo-mobile-price">{promo.price}</strong>
                      </div>
                      <span className="promo-mobile-terms">{promo.terms}</span>
                    </div>
                  </aside>
                ))}
              </div>
            )}

        {/* Product Grid */}
        <div className="product-grid">
          {filteredProducts.map((product, pIdx) => {
            const cartItem = cart.find(i => i.id === product.id);
            const soldOut = product.track_stock && Number(product.stock) <= 0;
            return (
              <div
                key={product.id}
                className={`product-card ${soldOut ? 'sold-out' : ''}`}
                role="button"
                tabIndex={soldOut || !isOpen ? -1 : 0}
                aria-disabled={soldOut || !isOpen}
                aria-label={`Agregar ${product.title} al pedido`}
                onClick={(event) => {
                  if (event.target.closest('button, a, input, .interactive-star, .product-qty-controls')) return;
                  setSelectedProductDetail(product);
                  setDetailModalQty(1);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    setSelectedProductDetail(product);
                    setDetailModalQty(1);
                  }
                }}
              >
                <div className="product-image-container">
                  {product.image ? (
                    <img 
                      src={product.image} 
                      alt={product.title} 
                      className="product-image" 
                      loading={pIdx < 6 ? "eager" : "lazy"} 
                      fetchPriority={pIdx < 4 ? "high" : "auto"}
                      decoding="async"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                        const placeholder = e.currentTarget.parentElement.querySelector('.product-placeholder');
                        if (placeholder) placeholder.style.display = 'flex';
                      }}
                    />
                  ) : null}
                  <div className="product-placeholder" style={{ display: product.image ? 'none' : 'flex' }}>
                    Sin Imagen
                  </div>
                  {soldOut && <span className="sold-out-label">Agotado</span>}
                  {!soldOut && product.has_discount && Number(product.original_price) > Number(product.price) && (
                    <span style={{
                      position: 'absolute',
                      top: '10px',
                      left: '10px',
                      background: 'linear-gradient(135deg, #DC2626, #B30401)',
                      color: '#FFFFFF',
                      fontWeight: 900,
                      fontSize: '0.78rem',
                      padding: '4px 9px',
                      borderRadius: '999px',
                      boxShadow: '0 3px 10px rgba(0, 0, 0, 0.35)',
                      letterSpacing: '0.3px',
                      zIndex: 2
                    }}>
                      -{product.discount_percent || Math.round(((Number(product.original_price) - Number(product.price)) / Number(product.original_price)) * 100)}% OFF
                    </span>
                  )}
                </div>
                <div className="product-info">
                  <h3 className="product-title">{smartTitleCase(product.title)}</h3>
                  <div className="product-rating">
                    <span className="stars">
                      {[1, 2, 3, 4, 5].map(star => {
                        const avg = product.rating_count ? (product.rating_sum / product.rating_count) : 0;
                        const isFilled = star <= Math.round(avg);
                        const canRate = !ratedProducts.includes(product.id);
                        return (
                          <span 
                            key={star} 
                            onClick={() => canRate && handleRateProduct(product.id, star)}
                            className={canRate ? "interactive-star" : ""}
                            style={{ 
                              color: isFilled ? '#D4A017' : '#555', 
                              cursor: canRate ? 'pointer' : 'default',
                              fontSize: '18px',
                              display: 'inline-block'
                            }}
                          >
                            ★
                          </span>
                        );
                      })}
                    </span>
                    <span className="rating-count">({product.rating_count || 0})</span>
                  </div>
                  <p className="product-desc">{product.description}</p>
                  <div className="product-footer">
                    {product.has_discount && Number(product.original_price) > Number(product.price) ? (
                      <div style={{ display: 'flex', flexDirection: 'column', lineHeight: 1.15 }}>
                        <span style={{ fontSize: '0.76rem', color: '#9CA3AF', textDecoration: 'line-through', fontWeight: 600 }}>
                          {formatter.format(product.original_price)}
                        </span>
                        <span className="product-price">{formatter.format(product.price)}</span>
                      </div>
                    ) : (
                      <span className="product-price">{formatter.format(product.price)}</span>
                    )}
                    {cartItem ? (
                      <div className="product-qty-controls">
                        <button className="qty-btn-sm" onClick={() => updateQty(product.id, -1)}><Minus size={16}/></button>
                        <span className="qty-text">{cartItem.qty}</span>
                        <button className="qty-btn-sm" onClick={() => updateQty(product.id, 1)}><Plus size={16}/></button>
                      </div>
                    ) : (
                      <button 
                        className="add-btn" 
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedProductDetail(product);
                          setDetailModalQty(1);
                        }} 
                        disabled={soldOut}
                      >
                        {soldOut ? 'Agotado' : !isOpen ? 'Fuera de Horario' : '+ Agregar'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {filteredProducts.length === 0 && (
            <div className="no-products">No hay productos en esta categoría.</div>
          )}
        </div>
      </div>

      {/* TARJETAS DE ANUNCIO LATERALES EN ESCRITORIO (A la derecha del catálogo, aparecen abajo de cada uno) */}
      {parsedPromoCards.length > 0 && (
        <aside 
          className="promo-delivery-sidebar-desktop"
          aria-label="Tarjetas de Anuncio"
        >
          {parsedPromoCards.map(promo => (
            <div key={promo.id} className="promo-card-inner">
              <div className="promo-card-top-icon-row">
                <span className="promo-motorcycle-icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="38" height="38" fill="none" stroke="#B30401" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="5.5" cy="17.5" r="3.5" />
                    <circle cx="18.5" cy="17.5" r="3.5" />
                    <path d="M15 6h-3l-2.5 5H18l-1.5-5z" />
                    <path d="M9.5 11l-3 6.5" />
                    <path d="M14 17.5h-4.5" />
                    <path d="M18.5 14a3.5 3.5 0 0 0-3.5-3.5h-1" />
                  </svg>
                </span>
                <img src={districStar} alt="" className="promo-card-star-decor" aria-hidden="true" />
              </div>

              <div className="promo-card-dates-box">
                <span className="promo-card-day">{promo.day}</span>
                <span className="promo-card-date">{promo.date}</span>
              </div>

              <div className="promo-card-headline">
                {promo.headline}
                <span className="promo-card-headline-highlight">{promo.highlight}</span>
              </div>

              <div className="promo-card-divider"></div>

              <div className="promo-card-condition-box">
                <p className="promo-card-condition-label">{promo.condition}</p>
                <p className="promo-card-condition-price">{promo.price}</p>
              </div>

              <div className="promo-card-footer">
                <span className="promo-card-terms">{promo.terms}</span>
              </div>
            </div>
          ))}
        </aside>
      )}
    </div>
        </>
        )}

      {/* Cart Drawer & Overlay (Disponible cuando se toca "Ver pedido" o el icono del carrito) */}
      <div className={`cart-overlay ${isCartOpenMobile ? 'open' : ''}`} onClick={() => setIsCartOpenMobile(false)}></div>

      <aside className={`cart-sidebar ${isCartOpenMobile ? 'open' : ''}`}>
          <div className="cart-header">
          <div style={{display: 'flex', alignItems: 'center', gap: '10px'}}>
            {checkoutStep > 1 && (
              <button className="back-btn" onClick={() => setCheckoutStep(prev => prev - 1)} aria-label="Volver">
                <ArrowLeft size={20} />
              </button>
            )}
            <h2>
              {checkoutStep === 1 && '🛒 Tu Pedido'}
              {checkoutStep === 2 && 'Forma de Entrega'}
              {checkoutStep === 3 && (customer.deliveryType === 'domicilio' ? 'Datos de Domicilio' : 'Datos para Recoger')}
            </h2>
            {checkoutStep === 1 && <span className="cart-count">{cartTotalItems}</span>}
          </div>
          <button className="close-cart-btn" onClick={() => setIsCartOpenMobile(false)} aria-label="Cerrar">
            <X size={24} />
          </button>
        </div>

        <div className="cart-content-scroll">
          {checkoutStep === 1 && (
            <div className="cart-items">
              {cart.length === 0 ? (
                <div className="empty-cart">
                  <ShoppingCart size={48} opacity={0.3} />
                  <p>Tu carrito está vacío. ¡Agrega algunos productos!</p>
                </div>
              ) : (
                <>
                  {cart.map(item => (
                    <div key={`${item.id}-${item.notes || ''}`} className="cart-item">
                      {item.image ? (
                        <img src={item.image} alt={item.title} className="cart-item-img" loading="lazy" decoding="async" />
                      ) : (
                        <div className="cart-item-img placeholder"></div>
                      )}
                      <div className="cart-item-details">
                        <h4 className="cart-item-title">{smartTitleCase(item.title)}</h4>
                        {item.notes && <div className="cart-item-notes">📝 {item.notes}</div>}
                        <p className="cart-item-price">{formatter.format(item.price)}</p>
                        <div className="cart-item-actions">
                          <div className="cart-qty-pill">
                            <button className="qty-btn" onClick={() => updateQty(item.id, -1, item.notes)}><Minus size={14} /></button>
                            <span className="qty">{item.qty}</span>
                            <button className="qty-btn" onClick={() => updateQty(item.id, 1, item.notes)}><Plus size={14} /></button>
                          </div>
                          <button className="delete-btn" onClick={() => removeItem(item.id, item.notes)}><Trash2 size={16} /></button>
                        </div>
                      </div>
                    </div>
                  ))}
                  {isMobilePwa && (
                    <CartUpsellCarousel
                      products={products}
                      cart={cart}
                      isOpen={Boolean(isCartOpenMobile && checkoutStep === 1)}
                      formatter={formatter}
                      onAddProduct={(item) => addToCart(item, 1)}
                    />
                  )}
                </>
              )}
            </div>
          )}

          {checkoutStep === 2 && (
            <div className="delivery-step-wrapper">
              <div className="delivery-step-header">
                <h3 className="delivery-step-title">Selecciona Forma de Entrega</h3>
              </div>

              <div className="delivery-options-grid">
                <button
                  type="button"
                  className={`delivery-option-card ${customer.deliveryType === 'recoger' ? 'active' : ''}`}
                  onClick={() => setCustomer(prev => ({ ...prev, deliveryType: 'recoger' }))}
                >
                  <div className="delivery-option-icon">
                    <ShoppingBag size={30} strokeWidth={2} />
                  </div>
                  <span className="delivery-option-title">Recoger en Local</span>
                  <span className="delivery-option-subtitle">Listo para recoger</span>
                </button>

                <button
                  type="button"
                  className={`delivery-option-card ${customer.deliveryType === 'domicilio' ? 'active' : ''}`}
                  onClick={() => setCustomer(prev => ({ ...prev, deliveryType: 'domicilio' }))}
                >
                  <div className="delivery-option-icon">
                    <Car size={30} strokeWidth={2} />
                  </div>
                  <span className="delivery-option-title">Domicilio</span>
                  <span className="delivery-option-subtitle">Te llevamos tu pedido</span>
                </button>
              </div>

              {customer.deliveryType === 'recoger' ? (
                <div className="delivery-info-banner">
                  <div className="delivery-info-icon-wrapper">
                    <Store size={22} />
                  </div>
                  <div className="delivery-info-text">
                    <strong>Retiras en el Local</strong>
                    <p>{settings.kitchen_address || settings.address || 'Punto de venta principal'}</p>
                    <span className="delivery-info-badge">⏱️ Tiempo estimado: {formatPrepTimeLabel(settings.prep_time)}</span>
                  </div>
                </div>
              ) : (
                <div className="delivery-info-banner">
                  <div className="delivery-info-icon-wrapper">
                    <Car size={22} />
                  </div>
                  <div className="delivery-info-text">
                    <strong>Entrega a Domicilio</strong>
                    <p>Llevamos tu pedido caliente y seguro hasta tu dirección.</p>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '4px' }}>
                      {Number(settings.delivery_cost) > 0 ? (
                        <span className="delivery-info-badge">🛵 Domicilio: {formatter.format(Number(settings.delivery_cost))}</span>
                      ) : (
                        <span className="delivery-info-badge">🛵 Domicilio disponible</span>
                      )}
                      {Number(settings.min_order) > 0 && (
                        <span className="delivery-info-badge">🛒 Mínimo: {formatter.format(Number(settings.min_order))}</span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {checkoutStep === 3 && (
            <div className="customer-form">
              <h3 className="form-section-title">Datos del Cliente</h3>
              <div className="form-group">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Nombre y Apellido"
                  onFocus={handleInputFocus}
                  value={customer.name}
                  onChange={e => setCustomer({...customer, name: e.target.value})}
                  onBlur={() => setCustomer(prev => ({ ...prev, name: smartTitleCase(prev.name) }))}
                />
              </div>
              <div className="form-group">
                <input
                  type="tel"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={10}
                  className="form-input"
                  placeholder="Teléfono móvil (WhatsApp, ej: 300 123 4567)"
                  onFocus={handleInputFocus}
                  value={customer.phone}
                  onChange={handlePhoneChange}
                  onKeyDown={handlePhoneKeyDown}
                  onPaste={handlePhonePaste}
                />
                {customer.phone && (
                  <div style={{ fontSize: '12px', marginTop: '6px', fontWeight: 600 }}>
                    {!customer.phone.startsWith('3') && !customer.phone.startsWith('60') ? (
                      <span style={{ color: '#EF4444' }}>⚠️ Los celulares en Colombia inician con 3 (ej: 300, 310, 320...)</span>
                    ) : customer.phone.length < 9 ? (
                      <span style={{ color: '#D97706' }}>Ingresando número ({customer.phone.length}/10 dígitos)</span>
                    ) : customer.phone.length === 9 ? (
                      <span style={{ color: '#2563EB' }}>✓ 9 dígitos ingresados (o 10 dígitos)</span>
                    ) : (
                      <span style={{ color: '#16A34A' }}>✓ Celular colombiano válido (10 dígitos)</span>
                    )}
                  </div>
                )}
              </div>

              {!horariosStatus?.isOpen && (
                <div 
                  onClick={() => setIsScheduleModalOpen(true)}
                  style={{ backgroundColor: '#EF4444', color: '#FFF', padding: '16px', borderRadius: '12px', marginBottom: '24px', textAlign: 'center', fontWeight: '600', cursor: 'pointer' }}
                  role="button"
                  tabIndex={0}
                >
                  Actualmente estamos cerrados. {horariosStatus?.currentSchedule ? `Nuestro horario hoy es de ${horariosStatus.currentSchedule.open_time} a ${horariosStatus.currentSchedule.close_time}.` : 'No hay atención el día de hoy.'}
                  <div style={{ marginTop: '8px', fontSize: '0.85rem', textDecoration: 'underline', opacity: 0.95 }}>
                    📅 Toca aquí para ver todos los horarios de atención
                  </div>
                </div>
              )}

              {customer.deliveryType === 'domicilio' ? (
                <>
                  <h3 className="form-section-title">Dirección de Entrega</h3>
                  <div className="form-group">
                    <label htmlFor="delivery-address">Dirección</label>
                    <input 
                      id="delivery-address" 
                      type="text" 
                      className="form-input" 
                      placeholder="Ej: Calle 15 #12-34"
                      onFocus={handleInputFocus} 
                      value={customer.address} 
                      onChange={e => setCustomer({...customer, address: e.target.value})}
                      onBlur={() => setCustomer(prev => ({ ...prev, address: smartAddressCase(prev.address) }))}
                      autoComplete="street-address"
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="delivery-barrio">Barrio</label>
                    <input
                      id="delivery-barrio"
                      type="text"
                      className="form-input"
                      placeholder="Ej: Los Cortijos, San Joaquín..."
                      onFocus={handleInputFocus}
                      value={customer.barrio}
                      onChange={e => setCustomer({...customer, barrio: e.target.value})}
                      onBlur={() => setCustomer(prev => ({ ...prev, barrio: smartTitleCase(prev.barrio) }))}
                    />
                  </div>
                  <div className="form-group">
                    <label htmlFor="delivery-reference">Referencia</label>
                    <textarea
                      id="delivery-reference"
                      className="form-input delivery-reference-input"
                      placeholder="Ej: Portón negro, casa azul, frente al parque"
                      onFocus={handleInputFocus}
                      value={customer.reference}
                      onChange={e => setCustomer({...customer, reference: e.target.value})}
                      onBlur={() => setCustomer(prev => ({ ...prev, reference: smartSentenceCase(prev.reference) }))}
                    />
                  </div>
                </>
              ) : (
                <div className="pickup-summary-card">
                  <div className="pickup-summary-header">
                    <Store size={22} color="var(--primary-color, #B30401)" />
                    <h4>Información de Retiro</h4>
                  </div>
                  <p className="pickup-address"><strong>Punto de recogida:</strong> {settings.kitchen_address || settings.address || 'Punto de venta principal'}</p>
                  <p className="pickup-time"><strong>Tiempo aprox. de preparación:</strong> {formatPrepTimeLabel(settings.prep_time)}</p>
                  <div className="pickup-note">
                    ℹ️ Te contactaremos a tu WhatsApp cuando tu pedido esté listo para retirar en el local.
                  </div>
                </div>
              )}

              <div className="form-group">
                <input
                  type="text"
                  className="form-input"
                  placeholder="Notas u observaciones del pedido (opcional)"
                  onFocus={handleInputFocus}
                  value={customer.comment}
                  onChange={e => setCustomer({...customer, comment: e.target.value})}
                  onBlur={() => setCustomer(prev => ({ ...prev, comment: smartSentenceCase(prev.comment) }))}
                />
              </div>

              <h3 className="form-section-title">Método de Pago</h3>
              <div className="payment-options-grid">
                {settings.payment_efectivo !== false && (
                  <button
                    type="button"
                    className={`payment-option-card ${customer.paymentMethod === 'efectivo' ? 'active' : ''}`}
                    onClick={() => setCustomer(prev => ({ ...prev, paymentMethod: 'efectivo' }))}
                  >
                    <div className="payment-option-icon">
                      <Banknote size={26} strokeWidth={2.2} />
                    </div>
                    <span className="payment-option-title">Efectivo</span>
                  </button>
                )}

                {settings.payment_transferencia !== false && (
                  <button
                    type="button"
                    className={`payment-option-card ${customer.paymentMethod === 'transferencia' ? 'active' : ''}`}
                    onClick={() => setCustomer(prev => ({ ...prev, paymentMethod: 'transferencia', transferBank: 'banco' }))}
                  >
                    <div className="payment-option-icon">
                      <KeyRound size={26} strokeWidth={2.2} />
                    </div>
                    <span className="payment-option-title">Llave Bre-B</span>
                  </button>
                )}
              </div>

              {customer.paymentMethod === 'efectivo' && (() => {
                const currentCashVal = parseCopCashValue(customer.cashAmount);
                const nextTenK = orderTotal > 0 ? Math.ceil(orderTotal / 10000) * 10000 : 0;
                const quickOptions = Array.from(
                  new Set([orderTotal, nextTenK, 50000, 100000].filter((v) => v >= orderTotal && v > 0))
                ).slice(0, 4);

                return (
                  <div className="payment-details-box animate-in fade-in">
                    <div className="form-group">
                      <label htmlFor="cash-amount">¿Con cuánto vas a pagar?</label>
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            left: '14px',
                            fontWeight: 900,
                            fontSize: '1rem',
                            color: currentCashVal > 0 ? '#111111' : '#9CA3AF',
                            pointerEvents: 'none',
                            userSelect: 'none',
                          }}
                        >
                          $
                        </span>
                        <input
                          ref={cashInputRef}
                          id="cash-amount"
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9.]*"
                          autoComplete="off"
                          className="form-input"
                          style={{ paddingLeft: '30px', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}
                          placeholder={`Ej: ${Math.round(Number(orderTotal || 0)).toLocaleString('es-CO')}`}
                          value={currentCashVal > 0 ? currentCashVal.toLocaleString('es-CO') : ''}
                          onChange={(e) => {
                            const digits = sanitizeCopDigits(e.target.value);
                            setCustomer((prev) => ({ ...prev, cashAmount: digits }));
                          }}
                        />
                      </div>
                    </div>
                    {quickOptions.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                        {quickOptions.map((amt) => {
                          const isExact = amt === orderTotal;
                          const isSelected = currentCashVal === amt;
                          return (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setCustomer((prev) => ({ ...prev, cashAmount: String(amt) }))}
                              style={{
                                padding: '5px 10px',
                                borderRadius: '999px',
                                fontSize: '0.78rem',
                                fontWeight: '700',
                                cursor: 'pointer',
                                border: isSelected ? '1.5px solid var(--primary-color, #B30401)' : '1px solid #d1d5db',
                                background: isSelected ? 'rgba(179, 4, 1, 0.08)' : '#ffffff',
                                color: isSelected ? 'var(--primary-color, #B30401)' : '#374151'
                              }}
                            >
                              {isExact ? `Exacto (${formatter.format(amt)})` : formatter.format(amt)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    {currentCashVal === orderTotal && orderTotal > 0 && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.84rem', color: '#16a34a', fontWeight: '700' }}>
                        ✓ Pago exacto (sin cambio)
                      </div>
                    )}
                    {currentCashVal > orderTotal && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.85rem', color: 'var(--primary-color, #B30401)', fontWeight: '700' }}>
                        💵 Cambio: {formatter.format(currentCashVal - orderTotal)}
                      </div>
                    )}
                    {currentCashVal > 0 && currentCashVal < orderTotal && (
                      <div style={{ marginTop: '0.5rem', fontSize: '0.82rem', color: '#dc2626', fontWeight: '600' }}>
                        ⚠️ El monto debe ser igual o mayor a {formatter.format(orderTotal)}
                      </div>
                    )}
                  </div>
                );
              })()}

              {customer.paymentMethod === 'transferencia' && settings.payment_transferencia !== false && (
                <div className="transfer-info animate-in fade-in">
                  <p className="transfer-desc" style={{ marginBottom: '8px', fontWeight: '800', color: '#111111', fontSize: '0.95rem' }}>
                    Transfiere mediante Llave Bre-B:
                  </p>
                  <button
                    type="button"
                    className="copy-btn"
                    onClick={() => {
                      const llave = String(settings.bancolombia_number || '0093342926').trim();
                      if (llave) copyToClipboard(llave, 'banco');
                    }}
                  >
                    <span className="copy-text" style={{ color: '#111111', fontWeight: '800', fontSize: '1rem' }}>
                      Llave Bre-B: {String(settings.bancolombia_number || '0093342926').trim()}
                    </span>
                    {copiedBanco ? <Check size={18} color="#16a34a" /> : <Copy size={18} color="var(--primary-color, #B30401)" />}
                  </button>
                  <p style={{ marginTop: '8px', fontSize: '0.8rem', color: '#666666', lineHeight: '1.4' }}>
                    💡 Toca para copiar la llave. Envía el comprobante por WhatsApp al confirmar.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

            <div className="cart-footer">
              <div className="cart-summary">
                <span>Subtotal</span>
                <span>{formatter.format(subtotal)}</span>
              </div>
              {checkoutStep > 1 && customer.deliveryType === 'domicilio' && (
                <div className="cart-summary">
                  <span>Domicilio</span>
                  <span>{deliveryFee > 0 ? formatter.format(deliveryFee) : 'Gratis'}</span>
                </div>
              )}
              <div className="checkout-total">
                <span>Total a Pagar</span>
                <span>{formatter.format(checkoutStep === 1 ? subtotal : orderTotal)}</span>
              </div>
              
              {checkoutStep === 1 && (
                <>
                  <button 
                    className="checkout-btn" 
                    onClick={() => setCheckoutStep(2)}
                    disabled={cart.length === 0}
                  >
                    Continuar Pedido
                  </button>
                  {cart.length > 0 && (
                    <button 
                      className="empty-cart-btn" 
                      onClick={() => {
                        setCart([]);
                        setIsCartOpenMobile(false);
                        setCheckoutStep(1);
                      }}
                      style={{ marginTop: '0.75rem' }}
                    >
                      Vaciar Carrito
                    </button>
                  )}
                </>
              )}

              {checkoutStep === 2 && (
                <>
                  <button 
                    className="checkout-btn" 
                    onClick={() => setCheckoutStep(3)}
                    disabled={cart.length === 0}
                  >
                    Continuar
                  </button>
                  <button 
                    className="empty-cart-btn" 
                    onClick={() => setCheckoutStep(1)}
                    style={{ marginTop: '0.75rem' }}
                  >
                    Volver
                  </button>
                </>
              )}

              {checkoutStep === 3 && (
                <>
                  <button 
                    className="checkout-btn" 
                    onClick={handleCheckout}
                    disabled={loading || cart.length === 0 || !horariosStatus?.isOpen}
                  >
                    {loading ? 'Confirmando pedido…' : (horariosStatus?.isOpen ? 'Confirmar por WhatsApp' : 'Restaurante Cerrado')}
                  </button>
                  <button 
                    className="empty-cart-btn" 
                    onClick={() => setCheckoutStep(2)}
                    style={{ marginTop: '0.75rem' }}
                  >
                    Volver
                  </button>
                </>
              )}
            </div>
            
        </aside>

        {/* PIE DE PÁGINA (FOOTER) MINIMALISTA PREMIUM (SOLO ESCRITORIO PC) */}
        {!isMobilePwa && (
        <footer className="site-footer">
          <div className="footer-container">
            <div className="footer-grid">
              {/* Columna 1: Marca y descripción */}
              <div className="footer-col footer-col-brand" id="nosotros">
                <img 
                  src={settings.web_logo || logoImg} 
                  alt={settings.restaurant_name || 'Distric House'} 
                  className="footer-logo"
                />
                <p className="footer-desc">
                  {settings.description || 'Hamburguesas y comida rápida artesanal preparadas al momento con ingredientes frescos y 100% res de primera calidad.'}
                </p>
                <div className="footer-badges">
                  <span className="footer-pill">🍔 Hecho al instante</span>
                  <span className="footer-pill">⚡ Domicilio rápido</span>
                </div>
              </div>

              {/* Columna 2: Enlaces Rápidos */}
              <div className="footer-col">
                <h4 className="footer-title">Navegación</h4>
                <ul className="footer-links">
                  <li><a href="#menu" onClick={(e) => { e.preventDefault(); categoriesRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Nuestro Menú</a></li>
                  <li><a href="#promociones" onClick={(e) => { e.preventDefault(); const promo = categories.find(c => c.name.toLowerCase().includes('promo') || c.id === 'featured'); if (promo) setActiveCategory(promo.id); categoriesRef.current?.scrollIntoView({ behavior: 'smooth' }); }}>Promociones y Combos</a></li>
                  <li><button className="footer-link-btn" onClick={() => setIsTrackingOpen(true)}>Rastrear Mi Pedido</button></li>
                  <li><button className="footer-link-btn" onClick={() => setIsScheduleModalOpen(true)}>Ver Horarios de Atención</button></li>
                </ul>
              </div>

              {/* Columna 3: Horarios y Ubicación */}
              <div className="footer-col" id="ubicaciones">
                <h4 className="footer-title">Horarios y Ubicación</h4>
                <div className="footer-info-item">
                  <Clock size={16} className="footer-info-icon" />
                  <div>
                    <strong>Horario de atención:</strong>
                    <p>{scheduleText || 'Martes a Domingo'}</p>
                  </div>
                </div>
                <div className="footer-info-item">
                  <MapPin size={16} className="footer-info-icon" />
                  <div>
                    <strong>Punto de venta:</strong>
                    <p>{settings.kitchen_address || settings.address || 'Valledupar, Colombia'}</p>
                  </div>
                </div>
              </div>

              {/* Columna 4: Contacto */}
              <div className="footer-col" id="contacto">
                <h4 className="footer-title">Contacto</h4>
                <div className="footer-info-item">
                  <Phone size={16} className="footer-info-icon" />
                  <div>
                    <strong>WhatsApp Pedidos:</strong>
                    <p>
                      <a href={`https://wa.me/${settings.whatsapp_number?.replace(/\D/g, '') || '573000000000'}`} target="_blank" rel="noreferrer" className="footer-phone-link">
                        +{settings.whatsapp_number || '57 300 000 0000'}
                      </a>
                    </p>
                  </div>
                </div>
                {(() => {
                  const ig = resolveSocialLink(settings.instagram || settings.instagram_user, 'instagram');
                  if (!ig) return null;
                  return (
                    <div className="footer-info-item">
                      <Instagram size={16} className="footer-info-icon" />
                      <div>
                        <strong>Instagram:</strong>
                        <p>
                          <a href={ig.url} target="_blank" rel="noopener noreferrer" className="footer-phone-link">
                            {ig.label}
                          </a>
                        </p>
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const fb = resolveSocialLink(settings.facebook || settings.facebook_url, 'facebook');
                  if (!fb) return null;
                  return (
                    <div className="footer-info-item">
                      <Facebook size={16} className="footer-info-icon" />
                      <div>
                        <strong>Facebook:</strong>
                        <p>
                          <a href={fb.url} target="_blank" rel="noopener noreferrer" className="footer-phone-link">
                            {fb.label}
                          </a>
                        </p>
                      </div>
                    </div>
                  );
                })()}
                {(() => {
                  const tk = resolveSocialLink(settings.tiktok, 'tiktok');
                  if (!tk) return null;
                  return (
                    <div className="footer-info-item">
                      <MessageCircle size={16} className="footer-info-icon" />
                      <div>
                        <strong>TikTok:</strong>
                        <p>
                          <a href={tk.url} target="_blank" rel="noopener noreferrer" className="footer-phone-link">
                            {tk.label}
                          </a>
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Sub-footer con copyright y términos */}
            <div className="footer-bottom">
              <p className="footer-copy">
                &copy; {new Date().getFullYear()} {settings.restaurant_name || 'Distric House'}. Todos los derechos reservados.
              </p>
              <div className="footer-legal">
                <span>Términos y Condiciones</span>
                <span className="dot-sep">•</span>
                <span>Política de Privacidad</span>
              </div>
            </div>
          </div>
        </footer>
        )}
      </main>

      {/* MODAL DE ANUNCIO MODERNO Y PROFESIONAL */}
      <AnnouncementModal
        isOpen={isAnnouncementOpen}
        announcement={announcement}
        onClose={() => {
          markAnnouncementSeen(announcement);
          setIsAnnouncementOpen(false);
        }}
        onAction={(item) => {
          markAnnouncementSeen(item);
          recordAnnouncement(item.id, 'click');
          setIsAnnouncementOpen(false);
          const rawUrl = String(item.cta_url || '').trim();
          if (!rawUrl || rawUrl === '/') return;
          const prodMatch = rawUrl.match(/^\/producto\/([^/?#]+)/i);
          if (prodMatch?.[1]) {
            const targetProd = products.find((p) => String(p.id) === decodeURIComponent(prodMatch[1]));
            if (targetProd) {
              setSelectedProductDetail(targetProd);
              setDetailModalQty(1);
            }
            return;
          }
          const catMatch = rawUrl.match(/^\/categoria\/([^/?#]+)/i);
          if (catMatch?.[1]) {
            const slug = decodeURIComponent(catMatch[1]).replace(/[-_]+/g, ' ').toLowerCase().trim();
            const targetCat = categories.find((c) => c.name.toLowerCase().includes(slug));
            if (targetCat) {
              setActiveCategory(targetCat.id);
              categoriesRef.current?.scrollIntoView({ behavior: 'smooth' });
            }
            return;
          }
          if (rawUrl.startsWith('/') && !rawUrl.startsWith('//') && rawUrl !== window.location.pathname) {
            window.location.assign(rawUrl);
          } else if (/^https:\/\//i.test(rawUrl)) {
            window.open(rawUrl, '_blank', 'noopener,noreferrer');
          }
        }}
      />

      {/* MODAL DE INSTALACIÓN PWA */}
      {showInstallBanner && (
        <div className="install-banner" style={{ position: 'fixed', bottom: '20px', left: '50%', transform: 'translateX(-50%)', width: 'calc(100% - 40px)', maxWidth: '400px', backgroundColor: '#111', borderRadius: '16px', padding: '20px', boxShadow: '0 10px 30px rgba(0,0,0,0.8)', border: '1px solid #B30401', zIndex: 10000, display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="install-banner-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div className="install-banner-brand" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
              <img src="/icon-192.png" alt="Distric House" style={{ width: '48px', height: '48px', objectFit: 'contain', backgroundColor: '#FFF', borderRadius: '12px', padding: '2px', border: '1px solid #E5E7EB' }} />
              <div>
                <h3 style={{ margin: 0, color: '#FFF', fontSize: '18px', fontWeight: '800' }}>Instala Distric House</h3>
                <p style={{ margin: '4px 0 0 0', color: '#BDBDBD', fontSize: '14px' }}>Pide más rápido y directo</p>
              </div>
            </div>
            <button className="install-banner-close" aria-label="Cerrar instalación" onClick={() => setShowInstallBanner(false)} style={{ background: 'transparent', border: 'none', color: '#BDBDBD', cursor: 'pointer', padding: '0' }}>
              <X size={24} />
            </button>
          </div>
          {isIOS ? (
            <div className="install-banner-hint" style={{ backgroundColor: '#1A1A1A', padding: '12px', borderRadius: '8px', fontSize: '13px', color: '#FFF', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Share size={16} color="#B30401" style={{flexShrink: 0}} />
              <span>Toca <b>Compartir</b> y luego <b>"Agregar a inicio"</b></span>
            </div>
          ) : (
            <button className="install-banner-action" onClick={handleInstallClick} style={{ backgroundColor: '#B30401', color: '#FFF', border: 'none', padding: '14px', borderRadius: '12px', fontWeight: '800', fontSize: '16px', cursor: 'pointer', display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '8px' }}>
              <Download size={20} />
              Instalar App
            </button>
          )}
        </div>
      )}

      {/* MODAL VENTANA DE DETALLE DE PRODUCTO */}
      {selectedProductDetail && (
        <div 
          className="product-detail-overlay" 
          onClick={() => setSelectedProductDetail(null)}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="product-detail-modal" 
            onClick={(e) => e.stopPropagation()}
          >
            {/* Botón cerrar */}
            <button 
              className="product-detail-close-btn" 
              onClick={() => setSelectedProductDetail(null)}
              aria-label="Cerrar detalle de producto"
            >
              <X size={20} />
            </button>

            {/* Cabecera / Imagen del producto */}
            <div className="product-detail-image-wrap">
              {selectedProductDetail.image ? (
                <img 
                  src={selectedProductDetail.image} 
                  alt={selectedProductDetail.title} 
                  className="product-detail-image" 
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                    const placeholder = e.currentTarget.parentElement.querySelector('.product-detail-placeholder');
                    if (placeholder) placeholder.style.display = 'flex';
                  }}
                />
              ) : null}
              <div className="product-detail-placeholder" style={{ display: selectedProductDetail.image ? 'none' : 'flex' }}>
                <span>Sin Imagen</span>
              </div>
              {((selectedProductDetail.track_stock && Number(selectedProductDetail.stock) <= 0) || selectedProductDetail.status === 'Agotado') && (
                <span className="product-detail-soldout-badge">Agotado</span>
              )}
            </div>

            {/* Cuerpo del Modal */}
            <div className="product-detail-body">
              <div className="product-detail-meta">
                <span className="product-detail-category-badge">
                  {smartTitleCase(selectedProductDetail.category || categoriesData.find(c => c.id === selectedProductDetail.category_id)?.name || 'Especialidad')}
                </span>
                {selectedProductDetail.rating_count > 0 && (
                  <div className="product-detail-rating">
                    <span className="star-icon">★</span>
                    <strong>{((selectedProductDetail.rating_sum || 0) / (selectedProductDetail.rating_count || 1)).toFixed(1)}</strong>
                    <span className="rating-count-sub">({selectedProductDetail.rating_count})</span>
                  </div>
                )}
              </div>

              <h2 className="product-detail-title">{smartTitleCase(selectedProductDetail.title)}</h2>
              <div className="product-detail-price-main" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span>{formatter.format(selectedProductDetail.price)}</span>
                {selectedProductDetail.has_discount && Number(selectedProductDetail.original_price) > Number(selectedProductDetail.price) && (
                  <>
                    <span style={{ fontSize: '0.95rem', color: '#9CA3AF', textDecoration: 'line-through', fontWeight: 600 }}>
                      {formatter.format(selectedProductDetail.original_price)}
                    </span>
                    <span style={{
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: '999px',
                      background: 'rgba(220, 38, 38, 0.14)',
                      color: '#EF4444'
                    }}>
                      -{selectedProductDetail.discount_percent || Math.round(((Number(selectedProductDetail.original_price) - Number(selectedProductDetail.price)) / Number(selectedProductDetail.original_price)) * 100)}% OFF
                    </span>
                  </>
                )}
              </div>

              {/* Caja de Descripción Completa y Detallada (solo si el producto tiene descripción) */}
              {String(selectedProductDetail.description || '').trim() && (
                <div className="product-detail-desc-box">
                  <h4 className="product-detail-desc-label">Descripción</h4>
                  <p className="product-detail-desc-text">
                    {selectedProductDetail.description}
                  </p>
                </div>
              )}

              {/* Barra de acción: Selector de cantidad + Botón Agregar */}
              <div className="product-detail-footer">
                <div className="product-detail-qty-picker">
                  <button 
                    type="button" 
                    className="detail-qty-btn" 
                    onClick={() => setDetailModalQty(q => Math.max(1, q - 1))}
                    disabled={detailModalQty <= 1}
                    aria-label="Disminuir cantidad"
                  >
                    <Minus size={18} />
                  </button>
                  <span className="detail-qty-number">{detailModalQty}</span>
                  <button 
                    type="button" 
                    className="detail-qty-btn" 
                    onClick={() => {
                      if (selectedProductDetail.track_stock && detailModalQty >= Number(selectedProductDetail.stock || 0)) return;
                      setDetailModalQty(q => q + 1);
                    }}
                    aria-label="Aumentar cantidad"
                  >
                    <Plus size={18} />
                  </button>
                </div>

                <button 
                  type="button"
                  className="product-detail-add-btn"
                  onClick={() => {
                    if (!horariosStatus?.isOpen) {
                      setIsScheduleModalOpen(true);
                      return;
                    }
                    if ((selectedProductDetail.track_stock && Number(selectedProductDetail.stock) <= 0) || selectedProductDetail.status === 'Agotado') {
                      return;
                    }
                    if (isBeverageOrSauce(selectedProductDetail)) {
                      addToCart(selectedProductDetail, detailModalQty);
                      setSelectedProductDetail(null);
                    } else {
                      setSauceModalProduct({ product: selectedProductDetail, quantity: detailModalQty });
                      setSelectedSauces({});
                      setSelectedProductDetail(null);
                    }
                  }}
                  disabled={(selectedProductDetail.track_stock && Number(selectedProductDetail.stock) <= 0) || selectedProductDetail.status === 'Agotado'}
                >
                  <ShoppingBag size={20} />
                  <span>
                    {(selectedProductDetail.track_stock && Number(selectedProductDetail.stock) <= 0) || selectedProductDetail.status === 'Agotado'
                      ? 'Agotado'
                      : !horariosStatus?.isOpen
                        ? 'Horario Cerrado'
                        : `Agregar • ${formatter.format(selectedProductDetail.price * detailModalQty)}`
                    }
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADICIONALES Y OBSERVACIONES */}
      {sauceModalProduct && (
        <div 
          className="sauce-modal-overlay" 
          onClick={closeSauceModal}
          role="dialog"
          aria-modal="true"
        >
          <div 
            className="sauce-modal-container" 
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              className="sauce-modal-close-btn" 
              onClick={closeSauceModal}
              aria-label="Cerrar modal"
            >
              <X size={18} />
            </button>

            <div className="sauce-modal-header">
              <span className="sauce-modal-badge">
                {currentProductAdicionales.length > 0 ? '✨ Adicionales y Personalización' : '📝 Personalización'}
              </span>
              <h3 className="sauce-modal-title">
                {currentProductAdicionales.length > 0 ? '¿Deseas adicionales o salsas?' : '¿Alguna observación para tu pedido?'}
              </h3>
              <div className="sauce-modal-subtitle-row">
                <p className="sauce-modal-subtitle">
                  {currentProductAdicionales.length > 0 ? (
                    <>Acompaña tu <strong>{smartTitleCase(sauceModalProduct.product.title)}</strong>:</>
                  ) : (
                    <>Personaliza tu <strong>{smartTitleCase(sauceModalProduct.product.title)}</strong> para cocina:</>
                  )}
                </p>
                <span className="sauce-modal-optional-tag">Opcional</span>
              </div>
            </div>

            <div className="sauce-modal-list">
              {currentProductAdicionales.map(adicion => {
                const qty = selectedSauces[adicion.id] || 0;
                return (
                  <div key={adicion.id} className={`sauce-item-card ${qty > 0 ? 'is-selected' : ''}`}>
                    <div className="sauce-item-info">
                      <div className="sauce-item-text">
                        <span className="sauce-item-name">{smartTitleCase(adicion.title)}</span>
                        <span className="sauce-item-price">+{formatter.format(adicion.price)}</span>
                      </div>
                    </div>
                    <div className="sauce-item-controls">
                      <button 
                        type="button" 
                        className="sauce-qty-btn" 
                        onClick={() => handleSauceQtyChange(adicion.id, -1)}
                        disabled={qty <= 0}
                        aria-label="Disminuir"
                      >
                        <Minus size={14} />
                      </button>
                      <span className={`sauce-qty-number ${qty > 0 ? 'has-qty' : ''}`}>{qty}</span>
                      <button 
                        type="button" 
                        className="sauce-qty-btn" 
                        onClick={() => handleSauceQtyChange(adicion.id, 1)}
                        aria-label="Aumentar"
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}

              {/* CUADRO DE OBSERVACIONES PARA COCINA */}
              <div className="product-observations-card">
                <label htmlFor="product-notes" className="product-observations-label">
                  <span className="product-observations-label-text">
                    📝 <strong>Observaciones o preferencias:</strong>
                  </span>
                  <span className="sauce-modal-optional-tag">Opcional</span>
                </label>
                <textarea
                  id="product-notes"
                  className="form-input product-observations-textarea"
                  rows={2}
                  placeholder="Ej: Sin cebolla, sin verduras, carne bien asada..."
                  value={productNotes}
                  onChange={(e) => setProductNotes(e.target.value)}
                  onBlur={() => setProductNotes((prev) => smartSentenceCase(prev))}
                  onFocus={handleInputFocus}
                />
              </div>
            </div>

            <div className="sauce-modal-footer">
              {totalSaucesExtraPrice > 0 && (
                <div className="sauce-modal-total-summary">
                  <span>Adicionales ({totalSauceItems}):</span>
                  <span className="sauce-modal-total-value">+{formatter.format(totalSaucesExtraPrice)}</span>
                </div>
              )}
              <div className="sauce-modal-actions">
                <button 
                  type="button" 
                  className="sauce-modal-submit-btn" 
                  onClick={confirmAddWithSauces}
                >
                  <ShoppingBag size={18} />
                  <span>
                    {totalSauceItems > 0 
                      ? `Agregar • ${formatter.format((sauceModalProduct.product.price * sauceModalProduct.quantity) + totalSaucesExtraPrice)}`
                      : `Agregar • ${formatter.format(sauceModalProduct.product.price * sauceModalProduct.quantity)}`
                    }
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <OrderTracker open={isTrackingOpen} onClose={() => setIsTrackingOpen(false)} initialOrder={latestOrder} />

      <ScheduleModal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        horariosStatus={horariosStatus}
        settings={settings}
        defaultLogo={logoImg}
      />

      {/* BARRA INFERIOR FLOTANTE ("VER PEDIDO") - Solo fuera de la experiencia MobilePwa que usa su propia pestaña lateral y barra inferior */}
      {!isMobilePwa && cartTotalItems > 0 && !isCartOpenMobile && !selectedProductDetail && !sauceModalProduct && (
        <aside 
          className="mobile-cart-bar floating-order-bar" 
          onClick={() => setIsCartOpenMobile(true)}
          role="button"
          tabIndex={0}
          aria-label="Ver pedido"
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setIsCartOpenMobile(true); } }}
        >
          <div className="mobile-cart-bar-items">
            <span className="badge-count">{cartTotalItems}</span>
          </div>
          <div className="mobile-cart-bar-center">
            <ShoppingBag size={20} className="order-bar-icon" />
            <span className="mobile-cart-bar-text">Ver Pedido</span>
          </div>
          <span className="mobile-cart-bar-total">{formatter.format(orderTotal)}</span>
        </aside>
      )}

    </div>
  );
}

export default App;
