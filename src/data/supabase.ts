import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const clave = import.meta.env.VITE_SUPABASE_ANON_KEY

/** Cliente de Supabase, o null si faltan las variables de entorno (modo local). */
export const supabase: SupabaseClient | null = url && clave ? createClient(url, clave) : null
