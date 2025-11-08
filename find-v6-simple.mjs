import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function findV6Sessions() {
  // Check the specific session
  const { data: sessionCheck } = await supabase
    .from('reflection_sessions')
    .select('id, created_at, chat_version')
    .eq('id', '44762f75-e973-4909-8ac8-16799d11419c')
    .single();
  
  console.log('=== Specific Session ===');
  console.log(sessionCheck || 'Not found');
  
  // Get recent v6 sessions
  const { data: v6Sessions } = await supabase
    .from('reflection_sessions')
    .select('id, created_at, chat_version, current_step')
    .eq('chat_version', 6)
    .order('created_at', { ascending: false })
    .limit(5);
  
  console.log('\n=== Recent v6 Sessions ===');
  console.log(JSON.stringify(v6Sessions, null, 2));
  
  // Get messages from the first v6 session
  if (v6Sessions && v6Sessions.length > 0) {
    const sessionId = v6Sessions[0].id;
    const { data: messages } = await supabase
      .from('reflection_messages')
      .select('id, role, content, metadata, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    
    console.log('\n=== Messages from first v6 session ===');
    console.log(JSON.stringify(messages, null, 2));
  }
}

findV6Sessions();
