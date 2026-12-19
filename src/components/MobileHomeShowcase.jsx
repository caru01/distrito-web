import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Eye, Flame, Image as ImageIcon, Loader2, Plus, RefreshCw, Star, Trash2, User, X, Zap } from 'lucide-react';
import { API_URL } from '../config/api';
import { smartTitleCase } from '../utils/textFormat';
import homeCardChefImg from '../assets/mobile/home_card_chef.png';
import homeCardJugarImg from '../assets/mobile/home_card_jugar.png';
import ModoChefModal from './ModoChefModal';
import TriviaGameModal from './TriviaGameModal';
import './MobileHomeShowcase.css';

const ALLOWED_EMOJIS = ['🔥', '❤️', '😍', '🍔', '👏', '😂'];

function useIsMobileViewport(maxWidth = 768) {
  const [isMobile, setIsMobile] = useState(() => (
    typeof window !== 'undefined' ? window.innerWidth <= maxWidth : false
  ));

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(`(max-width: ${maxWidth}px)`);
    const update = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    if (mq.addEventListener) {
      mq.addEventListener('change', update);
      return () => mq.removeEventListener('change', update);
    }
    mq.addListener(update);
    return () => mq.removeListener(update);
  }, [maxWidth]);

  return isMobile;
}

function getShortFirstName(fullName) {
  const trimmed = smartTitleCase(fullName);
  if (!trimmed) return 'Cliente';
  const first = trimmed.split(/\s+/)[0];
  return first.length > 11 ? `${first.slice(0, 10)}…` : first;
}

function getInitials(fullName) {
  const trimmed = String(fullName || '').trim();
  if (!trimmed) return '';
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

export default function MobileHomeShowcase({
  products = [],
  appBanners = [],
  appBannerInterval = 4,
  announcement = null,
  parsedPromoCards = [],
  chefConfig = null,
  chefItems = [],
  formatter,
  isCustomerLoggedIn = false,
  authCustomer = null,
  customerAuthFetch = null,
  isRestaurantOpen = true,
  customerName = '',
  customerPhone = '',
  onRequireAuth,
  onSelectProduct,
  onOpenSchedule,
  onAddChefToCart,
  onOpenCart,
}) {
  const isMobile = useIsMobileViewport(768);
  const [chefModalOpen, setChefModalOpen] = useState(false);
  const [triviaModalOpen, setTriviaModalOpen] = useState(false);

  // ---------------- HISTORIAS DE LA COMUNIDAD ----------------
  const [myStories, setMyStories] = useState([]);
  const [storyGroups, setStoryGroups] = useState([]);
  const [loadingStories, setLoadingStories] = useState(false);

  const [viewerState, setViewerState] = useState(null); // { groups, groupIndex, storyIndex }
  const [storyProgress, setStoryProgress] = useState(0);
  const [creatorOpen, setCreatorOpen] = useState(false);
  const [creatorFile, setCreatorFile] = useState(null);
  const [creatorPreviewUrl, setCreatorPreviewUrl] = useState('');
  const [creatorCaption, setCreatorCaption] = useState('');
  const [publishingStory, setPublishingStory] = useState(false);
  const [creatorError, setCreatorError] = useState('');

  const loadStories = useCallback(async () => {
    if (!isMobile) return;
    setLoadingStories(true);
    try {
      const res = isCustomerLoggedIn && customerAuthFetch
        ? await customerAuthFetch('/stories?limit=30&offset=0')
        : await fetch(`${API_URL}/stories?limit=30&offset=0`, {
            headers: { 'X-Client-Platform': 'web' },
          });
      if (!res.ok) return;
      const data = await res.json();
      setMyStories(Array.isArray(data.my_stories) ? data.my_stories : []);
      setStoryGroups(Array.isArray(data.groups) ? data.groups : []);
    } catch {
      // Silencioso en caso de red intermitente
    } finally {
      setLoadingStories(false);
    }
  }, [isMobile, isCustomerLoggedIn, customerAuthFetch]);

  useEffect(() => {
    if (isMobile) {
      loadStories();
    }
  }, [isMobile, isCustomerLoggedIn, loadStories]);

  const handleOpenCreator = () => {
    if (!isCustomerLoggedIn) {
      onRequireAuth?.();
      return;
    }
    setCreatorFile(null);
    setCreatorPreviewUrl('');
    setCreatorCaption('');
    setCreatorError('');
    setCreatorOpen(true);
  };

  const handleTapMyStory = () => {
    if (myStories.length === 0) {
      handleOpenCreator();
      return;
    }
    const myGroup = {
      author: {
        id: authCustomer?.id || myStories[0]?.author?.id,
        name: authCustomer?.name || 'Tu historia',
        avatar_url: authCustomer?.avatar_url || myStories[0]?.author?.avatar_url || null,
      },
      is_mine: true,
      has_unseen: false,
      stories: myStories,
    };
    setStoryProgress(0);
    setViewerState({
      groups: [myGroup, ...storyGroups],
      groupIndex: 0,
      storyIndex: 0,
    });
  };

  const handleTapCommunityGroup = (idx) => {
    if (idx < 0 || idx >= storyGroups.length) return;
    const group = storyGroups[idx];
    const firstUnseenIdx = (group.stories || []).findIndex((s) => !s.seen_by_me);
    setStoryProgress(0);
    setViewerState({
      groups: storyGroups,
      groupIndex: idx,
      storyIndex: firstUnseenIdx >= 0 ? firstUnseenIdx : 0,
    });
  };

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

  // Registrar vista cuando se abre una historia ajena
  useEffect(() => {
    if (!activeStory || activeStory.is_mine || !isCustomerLoggedIn || !customerAuthFetch) return;
    customerAuthFetch(`/stories/${activeStory.id}/view`, { method: 'POST' }).catch(() => {});
    setStoryGroups((prev) => prev.map((g) => ({
      ...g,
      stories: (g.stories || []).map((s) => (s.id === activeStory.id ? { ...s, seen_by_me: true } : s)),
      has_unseen: (g.stories || []).some((s) => s.id !== activeStory.id && !s.seen_by_me),
    })));
  }, [activeStory?.id, activeStory?.is_mine, isCustomerLoggedIn, customerAuthFetch]);

  // Temporizador automático de 6s para historias de imagen
  useEffect(() => {
    if (!activeStory) return undefined;
    setStoryProgress(0);
    if (activeStory.media_type === 'video') return undefined;
    const durationMs = 6000;
    const stepMs = 100;
    let elapsed = 0;
    const timer = setInterval(() => {
      elapsed += stepMs;
      const pct = Math.min(100, (elapsed / durationMs) * 100);
      setStoryProgress(pct);
      if (elapsed >= durationMs) {
        clearInterval(timer);
        advanceViewerStory(1);
      }
    }, stepMs);
    return () => clearInterval(timer);
  }, [activeStory?.id, activeStory?.media_type, advanceViewerStory]);

  const handleReactToStory = async (emoji) => {
    if (!activeStory) return;
    if (!isCustomerLoggedIn || !customerAuthFetch) {
      setViewerState(null);
      onRequireAuth?.();
      return;
    }
    const isRemoving = activeStory.my_reaction === emoji;
    try {
      const res = await customerAuthFetch(`/stories/${activeStory.id}/reaction`, {
        method: isRemoving ? 'DELETE' : 'PUT',
        body: isRemoving ? undefined : JSON.stringify({ emoji }),
      });
      if (!res.ok) return;
      const data = await res.json();
      const updateItem = (s) => (s.id === activeStory.id
        ? {
            ...s,
            my_reaction: isRemoving ? null : (data.my_reaction || emoji),
            reactions_count: Number(data.reactions_count ?? s.reactions_count ?? 0),
          }
        : s);
      setViewerState((prev) => (prev ? {
        ...prev,
        groups: prev.groups.map((g) => ({ ...g, stories: (g.stories || []).map(updateItem) })),
      } : null));
      setStoryGroups((prev) => prev.map((g) => ({ ...g, stories: (g.stories || []).map(updateItem) })));
    } catch {}
  };

  const handleDeleteOwnStory = async () => {
    if (!activeStory || !customerAuthFetch) return;
    if (!window.confirm('¿Eliminar esta historia?')) return;
    try {
      const res = await customerAuthFetch(`/stories/${activeStory.id}`, { method: 'DELETE' });
      if (res.ok) {
        setViewerState(null);
        loadStories();
      }
    } catch {}
  };

  const handleCreatorFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCreatorError('');
    if (creatorPreviewUrl) URL.revokeObjectURL(creatorPreviewUrl);
    setCreatorFile(file);
    setCreatorPreviewUrl(URL.createObjectURL(file));
  };

  const handlePublishStory = async (e) => {
    e.preventDefault();
    if (!creatorFile || !customerAuthFetch) return;
    setPublishingStory(true);
    setCreatorError('');
    try {
      const formData = new FormData();
      formData.append('file', creatorFile);
      if (creatorCaption.trim()) formData.append('caption', creatorCaption.trim());
      formData.append('idempotency_key', `web_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`);

      const res = await customerAuthFetch('/stories', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No fue posible publicar la historia.');
      }
      if (creatorPreviewUrl) URL.revokeObjectURL(creatorPreviewUrl);
      setCreatorOpen(false);
      setCreatorFile(null);
      setCreatorPreviewUrl('');
      setCreatorCaption('');
      loadStories();
    } catch (err) {
      setCreatorError(err.message || 'Error al subir la historia.');
    } finally {
      setPublishingStory(false);
    }
  };

  // ---------------- BANNERS DE PROMO APP ----------------
  const effectiveBanners = useMemo(() => {
    if (Array.isArray(appBanners) && appBanners.length > 0) {
      return appBanners.map((b, idx) => {
        const imageUrl = b.image_url || b.image || '';
        return {
          id: b.id || `app_banner_${idx}`,
          imageUrl,
          tag: b.tag !== undefined ? String(b.tag) : 'PROMO APP',
          title: imageUrl ? (b.title || '') : (b.title || b.body || 'Promoción Especial Distric House'),
          subtitle: '',
          ctaUrl: b.cta_url || '',
        };
      });
    }
    if (announcement && (announcement.is_active || announcement.is_visible)) {
      return [{
        id: announcement.id || 'ann_fallback',
        imageUrl: announcement.image_url || '',
        tag: 'PROMO APP',
        title: announcement.title || announcement.body || 'Especial Distric House',
        subtitle: announcement.title && announcement.body ? announcement.body : '',
        ctaUrl: announcement.cta_url || '',
      }];
    }
    return [];
  }, [appBanners, announcement]);

  const [promoIdx, setPromoIdx] = useState(0);
  const promoTouchStartX = useRef(0);

  useEffect(() => {
    if (!isMobile || effectiveBanners.length <= 1) return undefined;
    const sec = Math.max(3, Number(appBannerInterval) || 4);
    const timer = setInterval(() => {
      setPromoIdx((cur) => (cur + 1) % effectiveBanners.length);
    }, sec * 1000);
    return () => clearInterval(timer);
  }, [isMobile, effectiveBanners.length, appBannerInterval]);

  // ---------------- CARRUSEL LO MÁS VENDIDO (TOP 5) ----------------
  const bestSellers = useMemo(() => {
    const activeList = (products || []).filter((p) => {
      if (String(p.status || 'Activo').toLowerCase() === 'inactivo') return false;
      if (String(p.category || '').toLowerCase() === 'adicionales') return false;
      if (p.track_stock && Number(p.stock) <= 0) return false;
      return true;
    });
    return [...activeList]
      .sort((a, b) => {
        const diff = (Number(b.sales_count) || 0) - (Number(a.sales_count) || 0);
        if (diff !== 0) return diff;
        if (Boolean(b.is_featured) !== Boolean(a.is_featured)) return b.is_featured ? 1 : -1;
        return String(a.title || '').localeCompare(String(b.title || ''), 'es');
      })
      .slice(0, 5);
  }, [products]);

  const [bestIdx, setBestIdx] = useState(0);
  const bestTouchStartX = useRef(0);

  useEffect(() => {
    if (!isMobile || bestSellers.length <= 1) return undefined;
    const timer = setInterval(() => {
      setBestIdx((cur) => (cur + 1) % bestSellers.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [isMobile, bestSellers.length]);

  if (!isMobile) return null;

  const currentBanner = effectiveBanners[promoIdx % Math.max(1, effectiveBanners.length)] || null;
  const currentBestSeller = bestSellers[bestIdx % Math.max(1, bestSellers.length)] || null;
  const customerInitials = getInitials(authCustomer?.name);

  return (
    <>
      <div className="mhs-mobile-only-root">
        {/* 1. HISTORIAS DE LA COMUNIDAD (24H) */}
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
            {/* Tile 0: Tu Historia */}
            <div className="mhs-story-tile">
              <div className="mhs-story-ring-wrap">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={handleTapMyStory}
                  onKeyDown={(e) => { if (e.key === 'Enter') handleTapMyStory(); }}
                  className={`mhs-story-ring ${myStories.length > 0 ? 'is-active-mine' : ''}`}
                >
                  <div className="mhs-story-ring-inner">
                    {authCustomer?.avatar_url ? (
                      <img src={authCustomer.avatar_url} alt="Tu historia" className="mhs-story-avatar-img" />
                    ) : (
                      <div className="mhs-story-avatar-fallback">
                        {customerInitials || <User size={22} color="#B30401" />}
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="mhs-story-add-badge"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenCreator();
                  }}
                  aria-label="Subir historia"
                >
                  <Plus size={14} strokeWidth={3} />
                </button>
              </div>
              <span className="mhs-story-label" onClick={handleTapMyStory}>Tu historia</span>
            </div>

            {/* Tiles de la comunidad */}
            {storyGroups.map((group, idx) => {
              const authorName = group.author?.name || 'Cliente';
              const initials = getInitials(authorName) || 'DH';
              return (
                <button
                  key={group.author?.id || idx}
                  type="button"
                  className="mhs-story-tile"
                  onClick={() => handleTapCommunityGroup(idx)}
                >
                  <div className="mhs-story-ring-wrap">
                    <div className={`mhs-story-ring ${group.has_unseen ? 'is-unseen' : ''}`}>
                      <div className="mhs-story-ring-inner">
                        {group.author?.avatar_url ? (
                          <img src={group.author.avatar_url} alt={authorName} className="mhs-story-avatar-img" />
                        ) : (
                          <div className="mhs-story-avatar-fallback">{initials}</div>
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

        {/* 1.5 TARJETAS GRANDES: MODO CHEF Y JUGAR (Paridad 1:1 con distric_mobile) */}
        <section className="mhs-quick-cards-row" aria-label="Modo Chef y Jugar">
          <button
            type="button"
            className="mhs-quick-card is-chef"
            onClick={() => setChefModalOpen(true)}
          >
            <div className="mhs-quick-card-img-wrap">
              <img src={homeCardChefImg} alt="Modo Chef" className="mhs-quick-card-img" />
            </div>
            <span className="mhs-quick-card-label">Modo Chef</span>
          </button>

          <button
            type="button"
            className="mhs-quick-card is-play"
            onClick={() => setTriviaModalOpen(true)}
          >
            <div className="mhs-quick-card-img-wrap">
              <img src={homeCardJugarImg} alt="Jugar" className="mhs-quick-card-img" />
            </div>
            <span className="mhs-quick-card-label">Jugar</span>
          </button>
        </section>

        {/* 2. BANNER DE PROMO APP */}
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
              onClick={() => {
                if (currentBanner.ctaUrl) {
                  if (currentBanner.ctaUrl.startsWith('#')) {
                    const el = document.querySelector(currentBanner.ctaUrl);
                    el?.scrollIntoView({ behavior: 'smooth' });
                  } else {
                    window.open(currentBanner.ctaUrl, '_blank', 'noopener,noreferrer');
                  }
                } else {
                  document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
                }
              }}
            >
              {currentBanner.imageUrl ? (
                <img src={currentBanner.imageUrl} alt={currentBanner.title} className="mhs-promo-img" />
              ) : null}
              <div className="mhs-promo-overlay" />
              <div className="mhs-promo-content">
                {currentBanner.tag && <span className="mhs-promo-tag">{currentBanner.tag}</span>}
                {currentBanner.title && <h3 className="mhs-promo-title">{currentBanner.title}</h3>}
                {currentBanner.subtitle && <p className="mhs-promo-subtitle">{currentBanner.subtitle}</p>}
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
                    aria-label={`Ver banner ${idx + 1}`}
                  />
                ))}
              </div>
            )}
          </section>
        )}

        {/* 3. CARRUSEL "LO MÁS VENDIDO" */}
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
                  <img
                    src={currentBestSeller.image}
                    alt={currentBestSeller.title}
                    className="mhs-bestseller-img"
                  />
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
                    <h3 className="mhs-bestseller-name">{currentBestSeller.title}</h3>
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
      </div>

      {/* MODAL VISOR FULLSCREEN DE HISTORIAS */}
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
                      {getInitials(activeViewerGroup.author?.name) || 'DH'}
                    </span>
                  )}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 13.5, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {activeViewerGroup.author?.name || 'Cliente Distric'}
                  </div>
                  <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)' }}>
                    {formatTimeAgo(activeStory.created_at)}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {(activeViewerGroup.is_mine || activeStory.is_mine) && (
                  <>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, background: 'rgba(255,255,255,0.16)', padding: '4px 8px', borderRadius: 999 }}>
                      <Eye size={13} /> {activeStory.views_count || 0}
                    </span>
                    <button
                      type="button"
                      onClick={handleDeleteOwnStory}
                      style={{ background: 'rgba(220,38,38,0.8)', border: 'none', color: '#fff', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
                      aria-label="Eliminar historia"
                    >
                      <Trash2 size={15} />
                    </button>
                  </>
                )}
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
            {activeStory.caption && (
              <p className="mhs-viewer-caption">{activeStory.caption}</p>
            )}

            {!(activeViewerGroup.is_mine || activeStory.is_mine) && (
              <div className="mhs-reactions-bar">
                {ALLOWED_EMOJIS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    className={`mhs-emoji-btn ${activeStory.my_reaction === em ? 'is-selected' : ''}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      handleReactToStory(em);
                    }}
                  >
                    {em}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* HOJA INFERIOR PARA SUBIR HISTORIA (24H) */}
      {creatorOpen && (
        <div
          className="mhs-story-modal-backdrop"
          style={{ background: 'rgba(0,0,0,0.65)' }}
          onClick={() => !publishingStory && setCreatorOpen(false)}
        >
          <form
            className="mhs-creator-sheet"
            onClick={(e) => e.stopPropagation()}
            onSubmit={handlePublishStory}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <strong style={{ fontSize: 16.5, fontWeight: 900, color: '#111827' }}>
                  Crear historia (24h)
                </strong>
                <div style={{ fontSize: 12, color: '#6B7280' }}>
                  Comparte tu experiencia con la comunidad Distric House
                </div>
              </div>
              <button
                type="button"
                disabled={publishingStory}
                onClick={() => setCreatorOpen(false)}
                style={{ background: '#F3F4F6', border: 'none', width: 32, height: 32, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}
              >
                <X size={18} color="#374151" />
              </button>
            </div>

            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
                minHeight: creatorPreviewUrl ? 220 : 145,
                borderRadius: 16,
                border: '1.5px dashed #B30401',
                background: '#FEF2F2',
                overflow: 'hidden',
                cursor: 'pointer',
                position: 'relative',
              }}
            >
              {creatorPreviewUrl ? (
                creatorFile?.type?.startsWith('video/') ? (
                  <video src={creatorPreviewUrl} style={{ width: '100%', maxHeight: 260, objectFit: 'contain', background: '#000' }} controls playsInline />
                ) : (
                  <img src={creatorPreviewUrl} alt="Vista previa" style={{ width: '100%', maxHeight: 260, objectFit: 'contain' }} />
                )
              ) : (
                <>
                  <ImageIcon size={32} color="#B30401" />
                  <strong style={{ fontSize: 13.5, color: '#B30401' }}>Toca para elegir foto o video corto</strong>
                  <span style={{ fontSize: 11.5, color: '#6B7280' }}>Visible durante 24 horas</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime"
                onChange={handleCreatorFileChange}
                style={{ display: 'none' }}
              />
            </label>

            <input
              type="text"
              maxLength={280}
              placeholder="Escribe un comentario corto (opcional)…"
              value={creatorCaption}
              onChange={(e) => setCreatorCaption(e.target.value)}
              style={{
                width: '100%',
                padding: '11px 13px',
                borderRadius: 12,
                border: '1px solid #D1D5DB',
                fontSize: 13.5,
                boxSizing: 'border-box',
              }}
            />

            {creatorError && (
              <div style={{ fontSize: 12.5, color: '#DC2626', fontWeight: 600 }}>
                ⚠️ {creatorError}
              </div>
            )}

            <button
              type="submit"
              disabled={!creatorFile || publishingStory}
              style={{
                width: '100%',
                height: 46,
                borderRadius: 14,
                border: 'none',
                background: !creatorFile || publishingStory ? '#9CA3AF' : '#B30401',
                color: '#FFFFFF',
                fontWeight: 800,
                fontSize: 14.5,
                cursor: !creatorFile || publishingStory ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {publishingStory ? (
                <>
                  <Loader2 size={17} className="animate-spin" /> Publicando…
                </>
              ) : (
                'Publicar historia'
              )}
            </button>
          </form>
        </div>
      )}

      {/* MODAL FULLSCREEN: MODO CHEF 3D */}
      <ModoChefModal
        isOpen={chefModalOpen}
        onClose={() => setChefModalOpen(false)}
        chefConfig={chefConfig}
        chefItems={chefItems}
        formatter={formatter}
        customerName={customerName || authCustomer?.name || ''}
        isRestaurantOpen={isRestaurantOpen}
        onOpenSchedule={onOpenSchedule}
        onAddChefToCart={onAddChefToCart}
        onOpenCart={onOpenCart}
      />

      {/* MODAL FULLSCREEN: JUGAR (TRIVIA DISTRIC HOUSE) */}
      <TriviaGameModal
        isOpen={triviaModalOpen}
        onClose={() => setTriviaModalOpen(false)}
        formatter={formatter}
        customerPhone={customerPhone || authCustomer?.phone || ''}
      />
    </>
  );
}
