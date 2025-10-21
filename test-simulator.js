#!/usr/bin/env node

/**
 * Quick test script for the reflection simulator
 * Run with: node test-simulator.js
 */

const https = require('https');

const SUPABASE_URL = 'https://oohrdabehxzzwdmpmcfv.supabase.co';
const ADMIN_KEY = 'admin_87bfbb2f6b33e1cba5a187b8041394f9cbd5ac9fd57d2b8317b43a1e61a3b288';

// You need to get your service role key from Supabase dashboard
// Settings → API → service_role key (secret)
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || 'YOUR_SERVICE_ROLE_KEY_HERE';

const testData = JSON.stringify({
  scenarioKey: 'custody_driving',
  email: 'ksmotomann@gmail.com',
  version: 3
});

const options = {
  hostname: 'oohrdabehxzzwdmpmcfv.supabase.co',
  port: 443,
  path: '/functions/v1/simulate-reflection',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': testData.length,
    'Authorization': `Bearer ${SERVICE_ROLE_KEY}`,
    'x-admin-key': ADMIN_KEY
  }
};

console.log('🧪 Testing Reflection Simulator...\n');
console.log('Scenario: Custody & Driving');
console.log('Version: v3');
console.log('Email: ksmotomann@gmail.com\n');

const req = https.request(options, (res) => {
  console.log(`Status Code: ${res.statusCode}\n`);

  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    try {
      const result = JSON.parse(data);

      if (result.ok) {
        console.log('✅ Simulation Successful!\n');
        console.log(`Session ID: ${result.session_id}`);
        console.log(`Title: ${result.title}`);
        console.log(`Steps Completed: ${result.steps_completed}`);
        console.log(`Final Phase: ${result.final_phase}`);
        console.log(`\nPhases Traversed: ${result.summary.phases_traversed.join(' → ')}`);
        console.log(`\n📱 Open the app and filter chat list for "TEST:" to review the full conversation.`);
      } else {
        console.log('❌ Simulation Failed:');
        console.log(result.error || data);
      }
    } catch (e) {
      console.log('Response:', data);
    }
  });
});

req.on('error', (error) => {
  console.error('❌ Error:', error.message);
});

req.write(testData);
req.end();
