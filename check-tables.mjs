import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkTables() {
  // Get one session to see structure
  const { data: session, error: sessionError } = await supabase
    .from('reflection_sessions')
    .select('*')
    .limit(1);
  
  console.log('=== Reflection Sessions Schema ===');
  if (sessionError) {
    console.error('Error:', sessionError);
  } else if (session && session.length > 0) {
    console.log('Available columns:', Object.keys(session[0]));
    console.log('\nSample session:', JSON.stringify(session[0], null, 2));
  }
  
  // Get one message to see structure
  const { data: message, error: messageError } = await supabase
    .from('reflection_messages')
    .select('*')
    .limit(1);
  
  console.log('\n=== Reflection Messages Schema ===');
  if (messageError) {
    console.error('Error:', messageError);
  } else if (message && message.length > 0) {
    console.log('Available columns:', Object.keys(message[0]));
  } else {
    console.log('No messages found');
  }
}

checkTables();
