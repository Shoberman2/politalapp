import { createClient } from '@supabase/supabase-js'
import { isPublicRecordPreview, publicRecordPreviewOptions } from '../../shared/publicRecordPreview.js'

const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const preview = isPublicRecordPreview(process.env)
const anonKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY
const supabaseKey = preview ? anonKey : process.env.SUPABASE_SERVICE_ROLE_KEY

if (!supabaseUrl || !supabaseKey) {
  console.error('[API] Missing Supabase URL or key for this environment')
}

// The production admin client uses the service-role key, which stays server-side.
// In the protected QA preview the same loaders can only read with the anon key.
export const supabaseAdmin = createClient(
  supabaseUrl || '',
  supabaseKey || '',
  preview ? publicRecordPreviewOptions(supabaseUrl, anonKey) : { auth: { persistSession: false } }
)
