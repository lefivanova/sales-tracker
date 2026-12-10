import { createClient } from '@supabase/supabase-js'

const RU_SERVER_URL = 'https://5-63-159-86.sslip.io'
const RU_ANON_KEY =
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJyb2xlIjoiYW5vbiIsImlzcyI6InN1cGFiYXNlIiwiaWF0IjoxNzk2MTM3NjUxLCJleHAiOjIxMTE3MTM2NTF9.Zzg3uJwtPpuEcsdhLVQx5tkP9vL90RJeGnlNaqnzcX0'

const envUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const useRuServer = !envUrl || envUrl.includes('zqdicqhfkkhvcmaxwfow.supabase.co')

const supabaseUrl = useRuServer ? RU_SERVER_URL : envUrl
const supabaseAnonKey = useRuServer
  ? RU_ANON_KEY
  : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || RU_ANON_KEY

export const supabase = createClient(supabaseUrl, supabaseAnonKey)