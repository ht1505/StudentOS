import axios from 'axios';
import { useEffect, useState } from 'react';

const tokenKey = 'studentos.session';
export const getToken = () => sessionStorage.getItem(tokenKey);
export function setToken(token) {
  if (token) sessionStorage.setItem(tokenKey, token);
  else sessionStorage.removeItem(tokenKey);
}

export const api = axios.create({ baseURL: '/api' });
api.interceptors.request.use(config => {
  const token = getToken();
  if (token) config.headers.Authorization = 'Bearer ' + token;
  return config;
});
api.interceptors.response.use(response => response, error => {
  if (error.response?.status === 401 && !error.config.url.startsWith('/core/auth/')) {
    setToken(null);
    window.dispatchEvent(new Event('studentos:session-ended'));
  }
  return Promise.reject(error);
});
export const errorMessage = error => error.response?.data?.message || error.response?.data?.detail ||
  (error.response ? 'The request could not be completed (HTTP ' + error.response.status + ').' : 'Unable to reach StudentOS. Check your connection.');

export function useLoad(url) {
  const [result, setResult] = useState({ data: null, error: '', loading: true });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get(url, { signal: controller.signal })
      .then(response => setResult({ data: response.data, error: '', loading: false }))
      .catch(error => {
        if (!controller.signal.aborted) setResult({ data: null, error: errorMessage(error), loading: false });
      });
    return () => controller.abort();
  }, [url, version]);
  const reload = () => setVersion(value => value + 1);
  return { ...result, reload };
}

export const coreRecords = table => '/core/records/' + table;
export const money = value => value == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(value);
export const today = timeZone => new Intl.DateTimeFormat('en-CA', { timeZone: timeZone || 'Asia/Kolkata', dateStyle: 'short' }).format(new Date());
export const asDate = value => new Date(value + 'T12:00:00');
export const isoDate = value => new Intl.DateTimeFormat('en-CA').format(value);
export const formatDate = (value, options = { month: 'short', day: 'numeric', year: 'numeric' }) =>
  value ? asDate(value).toLocaleDateString('en-IN', options) : '—';
export const grade = value => value == null ? '—' : Number(value).toFixed(2);
