import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const supabaseKey = process.env.SUPABASE_KEY;

const supabase = createClient(supabaseUrl, supabaseKey);

async function checkSchema() {
  // Try to get one record to see the structure
  const { data, error } = await supabase
    .from('reflection_messages')
    .select('*')
    .limit(1);
  
  if (error) {
    console.error('Error:', error);
    process.exit(1);
  }
  
  if (data && data.length > 0) {
    console.log('Available columns:', Object.keys(data[0]));
  } else {
    console.log('No data found');
  }
}

checkSchema();
