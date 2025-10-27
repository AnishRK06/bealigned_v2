const { createClient } = require('@supabase/supabase-js');
require('dotenv').config();

// Use the PUBLISHABLE key (new format)
const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  }
);

async function querySession() {
  const sessionId = '1bdefc38-2efc-4045-b01e-1368ae15dfc1';

  console.log('Connecting to:', process.env.EXPO_PUBLIC_SUPABASE_URL);
  console.log('Using key:', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.substring(0, 20) + '...');

  // First, check total count of messages in the entire table
  console.log('\n=== CHECKING ENTIRE TABLE ===');
  const { data: allMessages, error: allError, count: totalCount } = await supabase
    .from('reflection_messages')
    .select('session_id, role, created_at', { count: 'exact', head: false })
    .limit(5);

  if (allError) {
    console.error('Error querying all messages:', allError);
  } else {
    console.log(`Total messages in reflection_messages table: ${totalCount}`);
    console.log('Sample messages:', allMessages);
  }

  // Check messages for THIS session
  console.log('\n=== CHECKING SESSION 1bdefc38 ===');
  const { data, error } = await supabase
    .from('reflection_messages')
    .select('*')
    .eq('session_id', sessionId)
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Error:', error);
  } else if (data && data.length > 0) {
    console.log('Available columns:', Object.keys(data[0]));
    console.log(`\nFound ${data.length} messages for this session:`);
    data.forEach((msg, idx) => {
      console.log(`\n--- Message ${idx + 1} ---`);
      console.log('Role:', msg.role);
      console.log('Content:', msg.content?.substring(0, 200) + '...');
      console.log('Created:', msg.created_at);
    });
  } else {
    console.log('No messages found for session 1bdefc38');
  }

  // Get session info
  console.log('\n=== SESSION INFO ===');
  const { data: sessionData, error: sessionError } = await supabase
    .from('reflection_sessions')
    .select('*')
    .eq('id', sessionId)
    .single();

  if (sessionError) {
    console.error('Session Error:', sessionError);
  } else {
    console.log('Session exists:', !!sessionData);
    console.log('Chat version:', sessionData?.chat_version);
    console.log('Created:', sessionData?.created_at);
    console.log('Updated:', sessionData?.updated_at);
    console.log('Status:', sessionData?.status);
  }
}

querySession();
