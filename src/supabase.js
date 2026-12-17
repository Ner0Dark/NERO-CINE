import { createClient } from '@supabase/supabase-js';
const url = import.meta.env.VITE_SUPABASE_URL || '';
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY;
let client = null;
try {
  if (/^https?:\/\//.test(url) && !url.includes('SEU-PROJETO') && anon) client = createClient(url, anon);
} catch (e) { console.warn('Supabase desativado:', e.message); }
export const supabase = client;
