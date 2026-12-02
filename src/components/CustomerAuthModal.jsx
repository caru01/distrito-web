import React, { useEffect, useRef, useState } from 'react';
import { useCustomerAuth } from '../context/CustomerAuthContext';

const GOOGLE_CLIENT_ID = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

export default function CustomerAuthModal({ isOpen, onClose }) {
  const { login, register, googleLogin, linkGoogle, forgotPassword, resetPassword } = useCustomerAuth();
  const [mode, setMode] = useState('login'); // login | register | forgot | reset | linkGoogle
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [pendingGoogleToken, setPendingGoogleToken] = useState('');
  const [pendingGoogleEmail, setPendingGoogleEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const googleBtnRef = useRef(null);

  useEffect(() => {
    if (!isOpen || mode !== 'login' || !GOOGLE_CLIENT_ID) return;

    const initGoogle = () => {
      if (!window.google?.accounts?.id || !googleBtnRef.current) return;
      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: async (response) => {
          if (!response?.credential) return;
          setBusy(true);
          setError('');
          const res = await googleLogin(response.credential);
          setBusy(false);
          if (res.success) {
            onClose();
          } else if (res.code === 'ACCOUNT_LINK_REQUIRED') {
            setPendingGoogleToken(response.credential);
            setPendingGoogleEmail(res.email || '');
            setPassword('');
            setMode('linkGoogle');
          } else {
            setError(res.error || 'Error iniciando con Google');
          }
        },
      });
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        width: 320,
        text: 'continue_with',
        shape: 'rectangular',
      });
    };

    if (window.google?.accounts?.id) {
      initGoogle();
    } else {
      const existing = document.getElementById('gsi-client-script');
      if (!existing) {
        const script = document.createElement('script');
        script.id = 'gsi-client-script';
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = initGoogle;
        document.head.appendChild(script);
      } else {
        existing.addEventListener('load', initGoogle, { once: true });
      }
    }
  }, [isOpen, mode, googleLogin, onClose]);

  if (!isOpen) return null;

  const handleLogin = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await login({ identifier, password });
    setBusy(false);
    if (res.success) onClose();
    else setError(res.error);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    const digits = phone.replace(/\D/g, '');
    if (digits.length !== 10) {
      setError('Ingresa los 10 dígitos de tu celular.');
      return;
    }
    setBusy(true);
    setError('');
    const res = await register({ name, phone: `57${digits}`, email, password });
    setBusy(false);
    if (res.success) {
      setInfo('¡Tu registro ha sido exitoso! Bienvenido a Distric House.');
      setTimeout(() => {
        setInfo('');
        onClose();
      }, 1400);
    } else {
      setError(res.error);
    }
  };

  const handleLinkGoogle = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await linkGoogle({ idToken: pendingGoogleToken, password });
    setBusy(false);
    if (res.success) onClose();
    else setError(res.error);
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const channel = identifier.includes('@') ? 'email' : 'phone';
    const res = await forgotPassword({ identifier, channel });
    setBusy(false);
    if (res.success) {
      setInfo(res.message);
      setMode('reset');
    } else {
      setError(res.error);
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await resetPassword({ identifier, code, newPassword });
    setBusy(false);
    if (res.success) {
      setInfo('Contraseña actualizada. Inicia sesión.');
      setMode('login');
    } else {
      setError(res.error);
    }
  };

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.65)', zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
      <div style={{ background: '#fff', color: '#111', borderRadius: 16, maxWidth: 400, width: '100%', padding: 24, boxShadow: '0 20px 50px rgba(0,0,0,0.35)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h3 style={{ margin: 0, fontSize: 19, fontWeight: 800 }}>
            {mode === 'login' && 'Iniciar sesión'}
            {mode === 'register' && 'Crear cuenta'}
            {mode === 'forgot' && 'Recuperar contraseña'}
            {mode === 'reset' && 'Nueva contraseña'}
            {mode === 'linkGoogle' && 'Vincular Google'}
          </h3>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#555' }}>&times;</button>
        </div>

        {error && <div style={{ background: '#fee2e2', color: '#991b1b', padding: '10px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>{error}</div>}
        {info && <div style={{ background: '#dcfce7', color: '#166534', padding: '10px 12px', borderRadius: 8, fontSize: 13, marginBottom: 12 }}>{info}</div>}

        {mode === 'login' && (
          <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input placeholder="Correo o celular" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <input type="password" placeholder="Contraseña" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 10, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {busy ? 'Ingresando...' : 'Iniciar sesión'}
            </button>
            {GOOGLE_CLIENT_ID && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 6 }}>
                <div style={{ fontSize: 12, color: '#6b7280', marginBottom: 8 }}>o continúa con</div>
                <div ref={googleBtnRef} />
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginTop: 8 }}>
              <button type="button" onClick={() => { setError(''); setMode('forgot'); }} style={{ background: 'none', border: 'none', color: '#8b0000', cursor: 'pointer' }}>¿Olvidaste tu clave?</button>
              <button type="button" onClick={() => { setError(''); setMode('register'); }} style={{ background: 'none', border: 'none', color: '#111', fontWeight: 700, cursor: 'pointer' }}>Crear cuenta</button>
            </div>
          </form>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <input placeholder="Nombre completo" value={name} onChange={(e) => setName(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <div style={{ padding: '11px 12px', borderRadius: 8, border: '1px solid #d1d5db', background: '#f9fafb', fontWeight: 800, fontSize: 13 }}>+57</div>
              <input placeholder="Número de celular (10 dígitos)" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} required style={{ flex: 1, padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            </div>
            <input type="email" placeholder="Correo electrónico" value={email} onChange={(e) => setEmail(e.target.value)} style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <input type="password" placeholder="Contraseña (mín. 6 caracteres)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 10, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {busy ? 'Creando cuenta...' : 'Registrarme'}
            </button>
            <button type="button" onClick={() => { setError(''); setMode('login'); }} style={{ background: 'none', border: 'none', color: '#4b5563', fontSize: 13, cursor: 'pointer' }}>Ya tengo cuenta</button>
          </form>
        )}

        {mode === 'linkGoogle' && (
          <form onSubmit={handleLinkGoogle} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <p style={{ fontSize: 13, color: '#374151', margin: 0 }}>
              Ya existe una cuenta registrada con <strong>{pendingGoogleEmail}</strong>. Ingresa tu contraseña actual para vincular Google de forma segura:
            </p>
            <input type="password" placeholder="Contraseña actual" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 10, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {busy ? 'Vinculando...' : 'Confirmar y vincular'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <form onSubmit={handleForgot} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input placeholder="Correo o celular registrado" value={identifier} onChange={(e) => setIdentifier(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 10, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {busy ? 'Enviando...' : 'Enviar código'}
            </button>
            <button type="button" onClick={() => setMode('login')} style={{ background: 'none', border: 'none', color: '#4b5563', fontSize: 13, cursor: 'pointer' }}>Volver</button>
          </form>
        )}

        {mode === 'reset' && (
          <form onSubmit={handleReset} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input placeholder="Código de 6 dígitos" value={code} onChange={(e) => setCode(e.target.value)} required style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <input type="password" placeholder="Nueva contraseña" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required minLength={6} style={{ padding: 11, borderRadius: 8, border: '1px solid #d1d5db' }} />
            <button type="submit" disabled={busy} style={{ padding: 12, borderRadius: 10, border: 'none', background: '#8b0000', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {busy ? 'Actualizando...' : 'Actualizar contraseña'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
