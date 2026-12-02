import React, { useState } from 'react';
import { useCustomerAuth } from '../context/CustomerAuthContext';

export default function CustomerAccountDrawer({ isOpen, onClose, onSelectAddress }) {
  const { customer, addresses, orders, logout, updateProfile, sendPhoneCode, verifyPhoneCode, addAddress, deleteAddress } = useCustomerAuth();
  const [tab, setTab] = useState('profile');
  const [name, setName] = useState(customer?.name || '');
  const [phone, setPhone] = useState(customer?.phone || '');
  const [otpSent, setOtpSent] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [addrLabel, setAddrLabel] = useState('Casa');
  const [addrText, setAddrText] = useState('');
  const [addrBarrio, setAddrBarrio] = useState('Valledupar');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  if (!isOpen || !customer) return null;

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const phoneChanged = phone.replace(/\D/g, '') !== String(customer.phone || '').replace(/\D/g, '');
    if (phoneChanged || !customer.phone_verified) {
      if (!otpSent) {
        const s = await sendPhoneCode(phone, 'verify_phone');
        if (s.success) {
          setOtpSent(true);
          setMsg('Código OTP enviado a tu celular. Ingrésalo para confirmar.');
        } else {
          setErr(s.error);
        }
        return;
      }
      const v = await verifyPhoneCode(phone, otpCode);
      if (!v.success) {
        setErr(v.error);
        return;
      }
      const u = await updateProfile({ name, phone, phone_verification_token: v.verificationToken });
      if (u.success) {
        setOtpSent(false);
        setOtpCode('');
        setMsg('Perfil y teléfono verificados correctamente.');
      } else {
        setErr(u.error);
      }
      return;
    }

    const u = await updateProfile({ name });
    if (u.success) setMsg('Perfil actualizado.');
    else setErr(u.error);
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    setErr('');
    const r = await addAddress({ label: addrLabel, address: addrText, barrio: addrBarrio, isDefault: addresses.length === 0 });
    if (r.success) {
      setAddrText('');
      setMsg('Dirección guardada.');
    } else {
      setErr(r.error);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', zIndex: 9999, display: 'flex', justifyContent: 'flex-end' }}>
      <div style={{ width: '100%', maxWidth: 420, background: '#fff', color: '#111', height: '100%', overflowY: 'auto', padding: 20, display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 18 }}>{customer.name}</div>
            <div style={{ fontSize: 12, color: '#6b7280' }}>{customer.email || customer.phone}</div>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer' }}>&times;</button>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {['profile', 'addresses', 'orders'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => { setTab(t); setMsg(''); setErr(''); }}
              style={{
                flex: 1,
                padding: '8px 10px',
                borderRadius: 8,
                border: '1px solid #e5e7eb',
                background: tab === t ? '#8b0000' : '#f9fafb',
                color: tab === t ? '#fff' : '#111',
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              {t === 'profile' ? 'Perfil' : t === 'addresses' ? `Direcciones (${addresses.length})` : `Pedidos (${orders.length})`}
            </button>
          ))}
        </div>

        {err && <div style={{ background: '#fee2e2', color: '#991b1b', padding: 10, borderRadius: 8, fontSize: 13 }}>{err}</div>}
        {msg && <div style={{ background: '#dcfce7', color: '#166534', padding: 10, borderRadius: 8, fontSize: 13 }}>{msg}</div>}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <label style={{ fontSize: 12, fontWeight: 700 }}>Nombre</label>
            <input value={name} onChange={(e) => setName(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <label style={{ fontSize: 12, fontWeight: 700 }}>
              Celular {customer.phone_verified ? '✅ Verificado' : '⚠️ Pendiente de OTP'}
            </label>
            <input value={phone} onChange={(e) => { setPhone(e.target.value); setOtpSent(false); }} style={{ padding: 10, borderRadius: 8, border: '1px solid #d1d5db' }} />
            {otpSent && (
              <input placeholder="Código OTP de 6 dígitos" value={otpCode} onChange={(e) => setOtpCode(e.target.value)} style={{ padding: 10, borderRadius: 8, border: '1px solid #8b0000' }} />
            )}
            <button type="submit" style={{ padding: 11, borderRadius: 8, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {otpSent ? 'Confirmar OTP y guardar' : 'Guardar cambios'}
            </button>
            <div style={{ display: 'flex', gap: 8, marginTop: 16 }}>
              <button type="button" onClick={() => logout(false).then(onClose)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #d1d5db', background: '#fff', cursor: 'pointer', fontWeight: 600 }}>Cerrar sesión</button>
              <button type="button" onClick={() => logout(true).then(onClose)} style={{ flex: 1, padding: 10, borderRadius: 8, border: '1px solid #fca5a5', background: '#fef2f2', color: '#991b1b', cursor: 'pointer', fontWeight: 600 }}>Cerrar en todos</button>
            </div>
          </form>
        )}

        {tab === 'addresses' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {addresses.map((a) => (
              <div key={a.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 14 }}>{a.label} {a.isDefault ? '★' : ''}</div>
                  <div style={{ fontSize: 13, color: '#4b5563' }}>{a.address} — {a.barrio}</div>
                </div>
                <div style={{ display: 'flex', gap: 6 }}>
                  {onSelectAddress && (
                    <button type="button" onClick={() => { onSelectAddress(a); onClose(); }} style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: 'none', background: '#111', color: '#fff', cursor: 'pointer' }}>Usar</button>
                  )}
                  <button type="button" onClick={() => deleteAddress(a.id)} style={{ padding: '5px 8px', fontSize: 12, borderRadius: 6, border: '1px solid #fca5a5', background: '#fff', color: '#991b1b', cursor: 'pointer' }}>Borrar</button>
                </div>
              </div>
            ))}
            {addresses.length < 6 && (
              <form onSubmit={handleAddAddress} style={{ display: 'flex', flexDirection: 'column', gap: 8, borderTop: '1px solid #e5e7eb', paddingTop: 12 }}>
                <div style={{ fontWeight: 700, fontSize: 13 }}>Agregar dirección (máx. 6)</div>
                <input placeholder="Etiqueta (Casa, Trabajo)" value={addrLabel} onChange={(e) => setAddrLabel(e.target.value)} style={{ padding: 9, borderRadius: 8, border: '1px solid #d1d5db' }} />
                <input placeholder="Dirección completa" value={addrText} onChange={(e) => setAddrText(e.target.value)} required style={{ padding: 9, borderRadius: 8, border: '1px solid #d1d5db' }} />
                <input placeholder="Barrio" value={addrBarrio} onChange={(e) => setAddrBarrio(e.target.value)} style={{ padding: 9, borderRadius: 8, border: '1px solid #d1d5db' }} />
                <button type="submit" style={{ padding: 10, borderRadius: 8, border: 'none', background: '#111', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Guardar dirección</button>
              </form>
            )}
          </div>
        )}

        {tab === 'orders' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {orders.length === 0 && <div style={{ color: '#6b7280', fontSize: 13 }}>Aún no tienes pedidos registrados.</div>}
            {orders.map((o) => (
              <div key={o.id} style={{ border: '1px solid #e5e7eb', borderRadius: 10, padding: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 14 }}>
                  <span>Pedido #{o.id}</span>
                  <span>${Number(o.total || 0).toLocaleString('es-CO')}</span>
                </div>
                <div style={{ fontSize: 12, color: '#4b5563', marginTop: 4 }}>
                  {o.status} • {o.deliveryType} • {new Date(o.createdAt).toLocaleDateString('es-CO')}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
