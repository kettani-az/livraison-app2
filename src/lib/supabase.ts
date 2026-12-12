import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL || 'https://azgivmaglwxgwgzarxcn.supabase.co'
const key = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_8iKZJwrWhVYzSnx1suSrqg_gtJObOR2'

export const supabase = createClient(url, key)