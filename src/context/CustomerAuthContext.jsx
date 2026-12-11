import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { API_URL } from '../config/api';

const CustomerAuthContext = createContext(null);

function readCookie(name) {
  if (typeof document === 'undefined') return '';
  const match = document.cookie.match(new RegExp(`(?:^|; )${name}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : '';
}

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [addresses, setAddresses] = useState([]);
  const [orders, setOrders] = useState([]);
  const csrfRef = useRef('');
  const refreshPromiseRef = useRef(null);

  const getCsrfToken = useCallback(() => {
    return readCookie('dh_customer_csrf') || csrfRef.current || '';
  }, []);

  const refreshSession = useCallback(async () => {
    if (refreshPromiseRef.current) return refreshPromiseRef.current;
    refreshPromiseRef.current = (async () => {
      try {
        const res = await fetch(`${API_URL}/customer/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            'X-Client-Platform': 'web',
          },
          body: JSON.stringify({ platform: 'web' }),
        });
        if (!res.ok) {
          setCustomer(null);
          setAddresses([]);
          setOrders([]);
          return false;
        }
        const data = await res.json();
        if (data.csrf_token) csrfRef.current = data.csrf_token;
        if (data.customer) setCustomer(data.customer);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromiseRef.current = null;
      }
    })();
    return refreshPromiseRef.current;
  }, []);

  const authFetch = useCallback(
    async (path, options = {}) => {
      const method = (options.method || 'GET').toUpperCase();
      const buildHeaders = () => {
        const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData;
        const headers = {
          ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
          'X-Client-Platform': 'web',
          ...(options.headers || {}),
        };
        if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) {
          const csrf = getCsrfToken();
          if (csrf) headers['X-CSRF-Token'] = csrf;
        }
        return headers;
      };

      let res = await fetch(`${API_URL}${path}`, {
        ...options,
        method,
        credentials: 'include',
        headers: buildHeaders(),
      });

      if (res.status === 401) {
        const refreshed = await refreshSession();
        if (refreshed) {
          res = await fetch(`${API_URL}${path}`, {
            ...options,
            method,
            credentials: 'include',
            headers: buildHeaders(),
          });
        } else {
          setCustomer(null);
          setAddresses([]);
          setOrders([]);
        }
      } else if (res.status === 403) {
        const cloned = res.clone();
        try {
          const errBody = await cloned.json();
          if (errBody?.code === 'ACCOUNT_BLOCKED') {
            setCustomer(null);
            setAddresses([]);
            setOrders([]);
          }
        } catch {}
      }

      return res;
    },
    [getCsrfToken, refreshSession]
  );

  const loadAddresses = useCallback(async () => {
    try {
      const res = await authFetch('/customer/addresses');
      if (res.ok) {
        const data = await res.json();
        setAddresses(Array.isArray(data.addresses) ? data.addresses : []);
      }
    } catch {}
  }, [authFetch]);

  const loadOrders = useCallback(async () => {
    try {
      const res = await authFetch('/customer/orders');
      if (res.ok) {
        const data = await res.json();
        setOrders(Array.isArray(data.orders) ? data.orders : []);
      }
    } catch {}
  }, [authFetch]);

  const bootstrapSession = useCallback(async () => {
    setLoading(true);
    try {
      const res = await authFetch('/customer/me');
      if (res.ok) {
        const data = await res.json();
        if (data.customer) {
          setCustomer(data.customer);
          await Promise.all([loadAddresses(), loadOrders()]);
        } else {
          setCustomer(null);
        }
      } else {
        setCustomer(null);
      }
    } catch {
      setCustomer(null);
    } finally {
      setLoading(false);
    }
  }, [authFetch, loadAddresses, loadOrders]);

  useEffect(() => {
    bootstrapSession();
  }, [bootstrapSession]);

  const login = async ({ identifier, password }) => {
    const res = await fetch(`${API_URL}/customer/login`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ identifier, password, platform: 'web' }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'ok') {
      if (data.csrf_token) csrfRef.current = data.csrf_token;
      setCustomer(data.customer);
      await Promise.all([loadAddresses(), loadOrders()]);
      return { success: true, customer: data.customer };
    }
    return { success: false, error: data.error || 'Credenciales inválidas', code: data.code };
  };

  const register = async ({ name, phone, email, password, verificationToken }) => {
    const res = await fetch(`${API_URL}/customer/register`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({
        name,
        phone,
        email,
        password,
        platform: 'web',
        verification_token: verificationToken || undefined,
      }),
    });
    const data = await res.json();
    if (res.status === 201 && data.status === 'ok') {
      if (data.csrf_token) csrfRef.current = data.csrf_token;
      setCustomer(data.customer);
      await Promise.all([loadAddresses(), loadOrders()]);
      return { success: true, customer: data.customer };
    }
    return { success: false, error: data.error || 'No se pudo crear la cuenta', code: data.code };
  };

  const googleLogin = async (idToken) => {
    const res = await fetch(`${API_URL}/customer/google-auth`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ id_token: idToken, platform: 'web' }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'ok') {
      if (data.csrf_token) csrfRef.current = data.csrf_token;
      setCustomer(data.customer);
      await Promise.all([loadAddresses(), loadOrders()]);
      return { success: true, customer: data.customer, isNewUser: data.is_new_user };
    }
    return {
      success: false,
      error: data.error || 'Error autenticando con Google',
      code: data.code,
      email: data.email,
    };
  };

  const linkGoogle = async ({ idToken, password }) => {
    const res = await fetch(`${API_URL}/customer/identities/link-google`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ id_token: idToken, password, platform: 'web' }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'ok') {
      if (data.csrf_token) csrfRef.current = data.csrf_token;
      setCustomer(data.customer);
      await Promise.all([loadAddresses(), loadOrders()]);
      return { success: true, customer: data.customer };
    }
    return { success: false, error: data.error || 'No se pudo vincular Google', code: data.code };
  };

  const logout = async (allDevices = false) => {
    try {
      await authFetch(allDevices ? '/customer/logout-all' : '/customer/logout', { method: 'POST' });
    } catch {}
    csrfRef.current = '';
    setCustomer(null);
    setAddresses([]);
    setOrders([]);
  };

  const sendPhoneCode = async (phone, purpose = 'register') => {
    const res = await authFetch('/customer/send-phone-code', {
      method: 'POST',
      body: JSON.stringify({ phone, purpose }),
    });
    const data = await res.json();
    return res.ok ? { success: true, message: data.message } : { success: false, error: data.error || 'Error enviando código' };
  };

  const verifyPhoneCode = async (phone, code) => {
    const res = await fetch(`${API_URL}/customer/verify-phone-code`, {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ phone, code }),
    });
    const data = await res.json();
    return res.ok
      ? { success: true, verificationToken: data.verification_token }
      : { success: false, error: data.error || 'Código incorrecto' };
  };

  const updateProfile = async (payload) => {
    const res = await authFetch('/customer/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (res.ok && data.customer) {
      setCustomer(data.customer);
      return { success: true, customer: data.customer };
    }
    return { success: false, error: data.error || 'Error actualizando perfil', code: data.code };
  };

  const addAddress = async (addr) => {
    const res = await authFetch('/customer/addresses', {
      method: 'POST',
      body: JSON.stringify(addr),
    });
    const data = await res.json();
    if (res.ok) {
      await loadAddresses();
      return { success: true, address: data.address };
    }
    return { success: false, error: data.error || 'Error guardando dirección' };
  };

  const deleteAddress = async (id) => {
    const res = await authFetch(`/customer/addresses/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadAddresses();
      return { success: true };
    }
    return { success: false };
  };

  const forgotPassword = async ({ identifier, channel }) => {
    const res = await fetch(`${API_URL}/customer/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ identifier, channel }),
    });
    const data = await res.json();
    return res.ok ? { success: true, message: data.message } : { success: false, error: data.error };
  };

  const resetPassword = async ({ identifier, code, newPassword }) => {
    const res = await fetch(`${API_URL}/customer/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Client-Platform': 'web' },
      body: JSON.stringify({ identifier, code, new_password: newPassword }),
    });
    const data = await res.json();
    return res.ok ? { success: true, message: data.message } : { success: false, error: data.error };
  };

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        loading,
        isLoggedIn: Boolean(customer),
        addresses,
        orders,
        login,
        register,
        googleLogin,
        linkGoogle,
        logout,
        sendPhoneCode,
        verifyPhoneCode,
        updateProfile,
        loadAddresses,
        addAddress,
        deleteAddress,
        loadOrders,
        forgotPassword,
        resetPassword,
        authFetch,
        getCsrfToken,
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  return useContext(CustomerAuthContext);
}
