import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function findSessions() {
  // Check if the specific session exists
  const { data: sessionCheck, error: sessionError } = await supabase
    .from('reflection_sessions')
    .select('id, created_at, version')
    .eq('id', '44762f75-e973-4909-8ac8-16799d11419c');
  
  console.log('=== Specific Session Check ===');
  if (sessionError) {
    console.error('Error:', sessionError);
  } else {
    console.log('Session found:', sessionCheck);
  }
  
  // Get recent v6 sessions
  const { data: recentSessions, error: recentError } = await supabase
    .from('reflection_sessions')
    .select('id, created_at, version')
    .eq('version', 'v6')
    .order('created_at', { ascending: false })
    .limit(5);
  
  console.log('\n=== Recent v6 Sessions ===');
  if (recentError) {
    console.error('Error:', recentError);
  } else {
    console.log(JSON.stringify(recentSessions, null, 2));
  }
  
  // Get one session with messages
  if (recentSessions && recentSessions.length > 0) {
    const sessionId = recentSessions[0].id;
    const { data: messages, error: msgError } = await supabase
      .from('reflection_messages')
      .select('id, role, content, metadata, created_at')
      .eq('session_id', sessionId)
      .order('created_at', { ascending: true });
    
    console.log('\n=== Messages from most recent v6 session ===');
    console.log('Session ID:', sessionId);
    if (msgError) {
      console.error('Error:', msgError);
    } else {
      console.log(JSON.stringify(messages, null, 2));
    }
  }
}

findSessions();
