import { createClient } from '@supabase/supabase-js'

const url = 'https://azgivmaglwxgwgzarxcn.supabase.co'
const key = 'sb_publishable_8iKZJwrWhVYzSnx1suSrqg_gtJObOR2'

export const supabase = createClient(url, key)

// v2