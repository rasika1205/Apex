import { createClient } from '@supabase/supabase-js';

const { VITE_SUPABASE_URL, VITE_SUPABASE_KEY } = import.meta.env;
if (!VITE_SUPABASE_URL || !VITE_SUPABASE_KEY) throw new Error('VITE_SUPABASE_URL and VITE_SUPABASE_KEY are missing, see README.md');

/** The key is meant for browsers. What a visitor may read and write is decided by the rules in supabase/schema.sql. */
export const supabase = createClient(VITE_SUPABASE_URL, VITE_SUPABASE_KEY);
