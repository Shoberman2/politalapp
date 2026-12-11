import { createClient } from '@supabase/supabase-js'
import { publicRecordPreviewOptions } from '../../shared/publicRecordPreview.js'
import { IS_PUBLIC_RECORD_PREVIEW } from '../config/features.js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn('[Supabase] Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables')
}

export const supabase = createClient(
  supabaseUrl || '',
  supabaseAnonKey || '',
  IS_PUBLIC_RECORD_PREVIEW ? publicRecordPreviewOptions(supabaseUrl, supabaseAnonKey) : {
    auth: {
      flowType: 'pkce',
      detectSessionInUrl: false,
      persistSession: true,
      autoRefreshToken: true,
    },
  }
)
