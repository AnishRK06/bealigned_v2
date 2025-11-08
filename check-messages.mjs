import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkMessages() {
  // Get total count of messages
  const { count: totalCount } = await supabase
    .from('reflection_messages')
    .select('*', { count: 'exact', head: true });
  
  console.log('=== Total Messages in Database ===');
  console.log('Count:', totalCount);
  
  // Get any recent messages
  const { data: recentMessages } = await supabase
    .from('reflection_messages')
    .select('id, role, session_id, created_at')
    .order('created_at', { ascending: false })
    .limit(10);
  
  console.log('\n=== Recent Messages (any version) ===');
  console.log(JSON.stringify(recentMessages, null, 2));
  
  // Check if there's a different messages table for v6
  const { data: tables } = await supabase
    .rpc('get_table_names');
  
  console.log('\n=== Checking for other message tables ===');
  if (tables) {
    console.log('Available tables:', tables);
  }
}

checkMessages();
