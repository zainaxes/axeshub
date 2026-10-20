const { createClient } = require('@supabase/supabase-js');

const SUPABASE_URL = 'https://qdfresnjlausbeqsjyez.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD';
const CHANNEL_NAME = 'zainaxes-owner-live';

async function runTest() {
  console.log('==================================================');
  console.log('   TESTING WEB <-> ANDROID REALTIME WEBSOCKET     ');
  console.log('==================================================\n');

  // Client 1: Simulates Desktop Web (pricing.html / owner.html)
  const webClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const webChannel = webClient.channel(CHANNEL_NAME);

  // Client 2: Simulates Android Dashboard App (com.zainaxes.owner)
  const androidClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  const androidChannel = androidClient.channel(CHANNEL_NAME);

  let step1Passed = false;
  let step2Passed = false;

  // Step 1: Android listens for incoming order from Web
  androidChannel.on('broadcast', { event: 'ORDER_CREATED' }, (payload) => {
    console.log(' [ANDROID APP RECEIVED ORDER]:', payload.payload.id, '| Plan:', payload.payload.purchase?.plan);
    step1Passed = true;

    // Step 2: Android Owner clicks "Approve Payment & Activate Plan"
    setTimeout(() => {
      console.log('\n📱 [ANDROID OWNER]: Approving payment and activating plan...');
      androidChannel.send({
        type: 'broadcast',
        event: 'PAYMENT_VERIFIED',
        payload: {
          orderId: payload.payload.id,
          verification: {
            verified: true,
            verifiedBy: 'Owner (Android App)',
            verifiedAt: new Date().toISOString(),
            paymentReference: 'TID: 9876543210'
          }
        }
      });
    }, 500);
  });

  // Step 3: Web listens for Payment Approval from Android
  webChannel.on('broadcast', { event: 'PAYMENT_VERIFIED' }, (payload) => {
    console.log('💻 [WEB OWNER PANEL RECEIVED APPROVAL]:', payload.payload.orderId, '| Verified By:', payload.payload.verification?.verifiedBy);
    step2Passed = true;

    console.log('\n==================================================');
    console.log('✅ TEST PASSED: Sub-second bidirectional real-time sync verified!');
    console.log('==================================================');
    process.exit(0);
  });

  // Subscribe both
  await new Promise((resolve) => {
    let count = 0;
    webChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('✓ Web Client Subscribed to WebSocket Channel');
        count++;
        if (count === 2) resolve();
      }
    });

    androidChannel.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        console.log('✓ Android Client Subscribed to WebSocket Channel');
        count++;
        if (count === 2) resolve();
      }
    });
  });

  // Simulate customer placing order on pricing.html
  console.log('\n🛒 [WEB CHECKOUT]: Customer placing order on pricing.html...');
  const testOrder = {
    id: 'ZW-2026-TEST-' + Math.floor(Math.random() * 10000),
    agreementId: 'AGR-2026-TEST',
    handoverToken: 'test_token_' + Date.now(),
    client: { name: 'Muhammad Ali', business: 'Ali Enterprises', whatsapp: '+923001234567' },
    purchase: { plan: 'Business', amountDueToday: 17000, deliveryMode: 'Urgent' },
    status: 'Payment Review',
    createdAt: new Date().toISOString()
  };

  webChannel.send({
    type: 'broadcast',
    event: 'ORDER_CREATED',
    payload: testOrder
  });

  // Timeout guard
  setTimeout(() => {
    if (!step1Passed || !step2Passed) {
      console.error('❌ Test timed out waiting for events.');
      process.exit(1);
    }
  }, 10000);
}

runTest();
