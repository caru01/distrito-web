import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Plus, ChevronLeft, ChevronRight } from 'lucide-react';
import './CartUpsellCarousel.css';

const BEVERAGE_RE = /bebida|gaseosa|jugo|agua|kola|postob[oó]n|pepsi|coca|cola|sprite|quatro|hit|manzana|uva|cerveza|malta|limonada|t[eé]\b/i;
const ADICIONAL_RE = /adicional|acompa[ñn]ante|salsa|porci[oó]n/i;

function isBeverageProduct(product) {
  if (!product) return false;
  const cat = String(product.category || '');
  const title = String(product.title || '');
  return BEVERAGE_RE.test(cat) || BEVERAGE_RE.test(title);
}

function isAddonProduct(product) {
  if (!product) return false;
  const cat = String(product.category || '');
  const title = String(product.title || '');
  return ADICIONAL_RE.test(cat) || ADICIONAL_RE.test(title);
}

function getFallbackEmoji(product) {
  if (isBeverageProduct(product)) return '🥤';
  const t = String(product?.title || '').toLowerCase();
  if (t.includes('papa')) return '🍟';
  if (t.includes('carne')) return '🥩';
  if (t.includes('queso') || t.includes('cheddar')) return '🧀';
  if (t.includes('piña')) return '🍍';
  return '🥣';
}

export default function CartUpsellCarousel({
  products = [],
  cart = [],
  isOpen = false,
  formatter,
  onAddProduct,
}) {
  const trackRef = useRef(null);
  const posRef = useRef(0);
  const dirRef = useRef(1); // 1 = derecha, -1 = izquierda
  const pausedUntilRef = useRef(0);
  const isInteractingRef = useRef(false);

  // Estado y referencias para arrastrar también con mouse (PC / simulador) además del dedo táctil
  const [isMouseDragging, setIsMouseDragging] = useState(false);
  const mouseDragRef = useRef({
    active: false,
    startX: 0,
    startScrollLeft: 0,
    moved: false,
  });

  const { upsellItems, hasBeverages } = useMemo(() => {
    const available = (Array.isArray(products) ? products : []).filter((p) => {
      const status = String(p.status || 'Activo').toLowerCase();
      if (status === 'inactivo' || status === 'agotado') return false;
      if (p.track_stock && Number(p.stock || 0) <= 0) return false;
      return true;
    });

    const beverages = [];
    const addons = [];

    for (const item of available) {
      if (isBeverageProduct(item)) {
        beverages.push(item);
      } else if (isAddonProduct(item)) {
        addons.push(item);
      }
    }

    const sortStable = (list) =>
      [...list].sort((a, b) => {
        const diff = Number(b.price || 0) - Number(a.price || 0);
        if (diff !== 0) return diff;
        return String(a.title || '').localeCompare(String(b.title || ''), 'es');
      });

    const ordered = [...sortStable(beverages), ...sortStable(addons)];
    return {
      upsellItems: ordered,
      hasBeverages: beverages.length > 0,
    };
  }, [products]);

  const cartQtyMap = useMemo(() => {
    const map = new Map();
    for (const item of Array.isArray(cart) ? cart : []) {
      const key = String(item.id);
      map.set(key, (map.get(key) || 0) + Number(item.qty || 1));
    }
    return map;
  }, [cart]);

  const pauseAutoSlide = (ms = 3200) => {
    if (trackRef.current) {
      posRef.current = trackRef.current.scrollLeft;
    }
    pausedUntilRef.current = Date.now() + ms;
  };

  // Auto-deslizamiento suave de lado a lado (respeta deslizamiento táctil, arrastre con mouse, rueda e inercia)
  useEffect(() => {
    if (!isOpen || upsellItems.length <= 1) return undefined;
    const el = trackRef.current;
    if (!el) return undefined;

    posRef.current = el.scrollLeft || 0;
    let rafId = null;
    let lastTs = 0;
    const SPEED_PX_PER_SEC = 28;

    const step = (ts) => {
      if (!lastTs) lastTs = ts;
      const dt = Math.min(0.064, (ts - lastTs) / 1000);
      lastTs = ts;

      const track = trackRef.current;
      if (track && !isInteractingRef.current && Date.now() >= pausedUntilRef.current) {
        const maxScroll = track.scrollWidth - track.clientWidth;
        if (maxScroll > 8) {
          posRef.current += dirRef.current * SPEED_PX_PER_SEC * dt;

          if (posRef.current >= maxScroll) {
            posRef.current = maxScroll;
            dirRef.current = -1;
            pausedUntilRef.current = Date.now() + 900;
          } else if (posRef.current <= 0) {
            posRef.current = 0;
            dirRef.current = 1;
            pausedUntilRef.current = Date.now() + 900;
          }

          track.scrollLeft = Math.round(posRef.current);
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    pausedUntilRef.current = Date.now() + 700;
    rafId = window.requestAnimationFrame(step);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isOpen, upsellItems.length]);

  // Listeners globales para terminar el arrastre con mouse incluso si suelta fuera del carrusel
  useEffect(() => {
    if (!isMouseDragging) return undefined;

    const handleWindowMouseMove = (e) => {
      if (!mouseDragRef.current.active || !trackRef.current) return;
      const dx = e.clientX - mouseDragRef.current.startX;
      if (Math.abs(dx) > 4) {
        mouseDragRef.current.moved = true;
      }
      const nextScroll = mouseDragRef.current.startScrollLeft - dx;
      trackRef.current.scrollLeft = nextScroll;
      posRef.current = trackRef.current.scrollLeft;
      pausedUntilRef.current = Date.now() + 3400;
    };

    const handleWindowMouseUp = () => {
      mouseDragRef.current.active = false;
      isInteractingRef.current = false;
      setIsMouseDragging(false);
      pauseAutoSlide(3200);
      setTimeout(() => {
        mouseDragRef.current.moved = false;
      }, 60);
    };

    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', handleWindowMouseUp);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', handleWindowMouseUp);
    };
  }, [isMouseDragging]);

  if (upsellItems.length === 0) return null;

  const handleNudge = (direction) => {
    const track = trackRef.current;
    if (!track) return;
    const stepPx = 155 * direction;
    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const target = Math.max(0, Math.min(maxScroll, track.scrollLeft + stepPx));
    dirRef.current = direction > 0 ? 1 : -1;
    pausedUntilRef.current = Date.now() + 3600;
    track.scrollTo({ left: target, behavior: 'smooth' });
    posRef.current = target;
  };

  return (
    <section className="pwa-cart-upsell" aria-label="Sugerencias para acompañar tu pedido">
      <div className="pwa-cart-upsell-header">
        <div className="pwa-cart-upsell-titles">
          <h3 className="pwa-cart-upsell-title">¿Se te olvidó adicionar algo?</h3>
          <p className="pwa-cart-upsell-subtitle">
            {hasBeverages ? 'Agrega una bebida fría o acompañante' : 'Desliza o toca + para agregarlo'}
          </p>
        </div>
        <div className="pwa-cart-upsell-controls">
          {upsellItems.length > 2 && (
            <>
              <button
                type="button"
                className="pwa-cart-upsell-nav-btn"
                onClick={() => handleNudge(-1)}
                aria-label="Deslizar a la izquierda"
              >
                <ChevronLeft size={15} strokeWidth={2.5} />
              </button>
              <button
                type="button"
                className="pwa-cart-upsell-nav-btn"
                onClick={() => handleNudge(1)}
                aria-label="Deslizar a la derecha"
              >
                <ChevronRight size={15} strokeWidth={2.5} />
              </button>
            </>
          )}
        </div>
      </div>

      <div
        ref={trackRef}
        className={`pwa-cart-upsell-track ${isMouseDragging ? 'is-dragging' : ''}`}
        onTouchStart={() => {
          isInteractingRef.current = true;
          pauseAutoSlide(3400);
        }}
        onTouchMove={() => {
          pauseAutoSlide(3400);
        }}
        onTouchEnd={() => {
          isInteractingRef.current = false;
          pauseAutoSlide(3200);
        }}
        onTouchCancel={() => {
          isInteractingRef.current = false;
          pauseAutoSlide(3200);
        }}
        onMouseDown={(e) => {
          if (e.button !== 0 || !trackRef.current) return;
          // No iniciar arrastre si hizo clic directo en el botón "+"
          if (e.target.closest('button')) return;
          isInteractingRef.current = true;
          mouseDragRef.current = {
            active: true,
            startX: e.clientX,
            startScrollLeft: trackRef.current.scrollLeft,
            moved: false,
          };
          setIsMouseDragging(true);
          pauseAutoSlide(3400);
        }}
        onWheel={(e) => {
          const track = trackRef.current;
          if (!track) return;
          const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
          if (delta !== 0) {
            track.scrollLeft += delta;
            posRef.current = track.scrollLeft;
            pausedUntilRef.current = Date.now() + 3200;
          }
        }}
        onScroll={() => {
          const track = trackRef.current;
          if (!track) return;
          // Si la posición cambió por dedo, inercia táctil, rueda o arrastre manual, sincronizar y pausar auto-avance
          if (isInteractingRef.current || Math.abs(track.scrollLeft - Math.round(posRef.current)) > 1) {
            posRef.current = track.scrollLeft;
            pausedUntilRef.current = Math.max(pausedUntilRef.current, Date.now() + 2800);
          }
        }}
      >
        {upsellItems.map((item) => {
          const qtyInCart = cartQtyMap.get(String(item.id)) || 0;
          const discountPct = Number(item.discount_percent || 0);
          return (
            <div
              key={item.id}
              className={`pwa-cart-upsell-card ${qtyInCart > 0 ? 'in-cart' : ''}`}
            >
              <div>
                <div className="pwa-cart-upsell-media">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.title}
                      className="pwa-cart-upsell-img"
                      loading="lazy"
                      decoding="async"
                      draggable={false}
                    />
                  ) : (
                    <span className="pwa-cart-upsell-emoji" aria-hidden="true">
                      {getFallbackEmoji(item)}
                    </span>
                  )}
                  {discountPct > 0 && (
                    <span className="pwa-cart-upsell-discount-badge">-{discountPct}%</span>
                  )}
                  {qtyInCart > 0 && (
                    <span className="pwa-cart-upsell-qty-badge">{qtyInCart}</span>
                  )}
                </div>
                <h4 className="pwa-cart-upsell-name">{item.title}</h4>
              </div>

              <div className="pwa-cart-upsell-footer">
                <span className="pwa-cart-upsell-price">
                  {formatter ? formatter.format(Number(item.price || 0)) : `$${Number(item.price || 0).toLocaleString('es-CO')}`}
                </span>
                <button
                  type="button"
                  className="pwa-cart-upsell-add-btn"
                  aria-label={`Adicionar ${item.title}`}
                  onClick={() => {
                    if (mouseDragRef.current.moved) return;
                    pauseAutoSlide(2800);
                    if (onAddProduct) onAddProduct(item);
                  }}
                >
                  <Plus size={16} strokeWidth={2.75} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
