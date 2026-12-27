// Project Settings > API no Supabase. Use SOMENTE a chave anon/publishable.
const db = supabase.createClient('https://mhbwrxetkffdbjipfoat.supabase.co', 'sb_publishable_3XQqRLybSusaxs2ppV8wtQ_ip2K2UMq', { auth: { persistSession: false } });
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
