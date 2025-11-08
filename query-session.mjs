import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function querySession() {
  const { data, error } = await supabase
    .from('reflection_messages')
    .select('id, role, content, metadata, created_at')
    .eq('session_id', '44762f75-e973-4909-8ac8-16799d11419c')
    .order('created_at', { ascending: true });
  
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  
  console.log(JSON.stringify(data, null, 2));
}

querySession();
