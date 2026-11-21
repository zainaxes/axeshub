import assert from 'assert';
import { DeskService, SupportTicket, TicketMessage, TicketEvent, DeskCannedReply } from '../service';

function createMockClient() {
  const tickets: SupportTicket[] = [];
  const messages: TicketMessage[] = [];
  const events: TicketEvent[] = [];
  const canned: DeskCannedReply[] = [];

  return {
    from: (table: string) => {
      let currentFilter: Record<string, any> = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: Record<string, any> | null = null;

      const getTable = (): any[] => {
        if (table === 'support_tickets') return tickets;
        if (table === 'ticket_messages') return messages;
        if (table === 'ticket_events') return events;
        if (table === 'desk_canned_replies') return canned;
        return [];
      };

      const chain: any = {
        select: (cols = '*') => chain,
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        or: (condition: string) => {
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const inserted: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `mock-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              tags: [],
              ...rec,
            };
            target.push(row);
            inserted.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: inserted[0], error: null }),
            }),
            single: async () => ({ data: inserted[0], error: null }),
            then: (resolve: (v: any) => void) => resolve({ data: inserted, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        delete: () => chain,
        single: async () => {
          let rows = getTable().filter((row) => {
            return Object.entries(currentFilter).every(([k, v]) => row[k] === v);
          });
          if (updatePayload && rows[0]) {
            Object.assign(rows[0], updatePayload);
          }
          return { data: rows[0] || null, error: rows[0] ? null : { message: 'Not found' } };
        },
        maybeSingle: async () => {
          let rows = getTable().filter((row) => {
            return Object.entries(currentFilter).every(([k, v]) => row[k] === v);
          });
          if (updatePayload && rows[0]) {
            Object.assign(rows[0], updatePayload);
          }
          return { data: rows[0] || null, error: null };
        },
        then: (resolve: (v: any) => void) => {
          let rows = getTable().filter((row) => {
            return Object.entries(currentFilter).every(([k, v]) => row[k] === v);
          });

          if (updatePayload) {
            for (const r of rows) {
              Object.assign(r, updatePayload);
            }
          }

          if (orderField) {
            rows.sort((a, b) => {
              const valA = a[orderField!];
              const valB = b[orderField!];
              if (valA < valB) return orderAscending ? -1 : 1;
              if (valA > valB) return orderAscending ? 1 : -1;
              return 0;
            });
          }

          if (limitCount !== null) {
            rows = rows.slice(0, limitCount);
          }

          resolve({ data: rows, error: null });
        },
      };

      return chain;
    },
  };
}

async function runTests() {
  console.log('--- Testing Desk Service (App 21) ---');
  const mockClient = createMockClient() as any;
  const desk = new DeskService(mockClient);

  const storeA = 'store-uuid-aaa';
  const storeB = 'store-uuid-bbb';

  // Test 1: Ticket creation with urgent priority SLA
  console.log('1. Creating support ticket...');
  const createRes = await desk.createTicket({
    storeId: storeA,
    customerEmail: 'customer@test.com',
    customerName: 'Alice Merchant',
    subject: 'Package was not delivered',
    initialMessage: 'My shipment tracking says delivered but I have received nothing.',
    priority: 'urgent',
    channel: 'web',
  });

  assert(createRes.success, 'Ticket creation failed: ' + createRes.error);
  assert(createRes.ticket, 'Missing ticket object');
  assert(createRes.ticket.ticket_number.startsWith('TIK-'), 'Ticket number must start with TIK-');
  assert.strictEqual(createRes.ticket.status, 'open', 'Initial status must be open');
  assert.strictEqual(createRes.ticket.priority, 'urgent', 'Priority must be urgent');
  assert(createRes.ticket.sla_due_at, 'SLA due at must be calculated');
  console.log('✓ Ticket created successfully:', createRes.ticket.ticket_number);

  const ticketId = createRes.ticket.id;

  // Test 2: Add private internal note (Staff only)
  console.log('2. Adding private internal note...');
  const noteRes = await desk.addMessage({
    storeId: storeA,
    ticketId,
    senderType: 'agent',
    senderName: 'Agent Cooper',
    isInternal: true,
    body: 'Carrier confirmed delivery to porch; checking dispatch photo.',
  });

  assert(noteRes.success, 'Internal note failed: ' + noteRes.error);
  assert(noteRes.message?.is_internal, 'Note must have is_internal = true');
  console.log('✓ Internal note saved');

  // Test 3: Verify customer view isolates and suppresses internal notes
  console.log('3. Verifying private note suppression in customer view...');
  const customerView = await desk.getTicketDetails(storeA, ticketId, false);
  assert(customerView.success, 'Customer view failed');
  assert.strictEqual(customerView.messages.length, 1, 'Customer must only see initial message, not internal note');
  assert(!customerView.messages.some((m) => m.is_internal), 'No internal note can leak to customer view');
  console.log('✓ Private notes isolated from customer view');

  // Test 4: Staff view includes internal note and timeline
  console.log('4. Verifying staff view includes internal notes and timeline...');
  const staffView = await desk.getTicketDetails(storeA, ticketId, true);
  assert(staffView.success, 'Staff view failed');
  assert.strictEqual(staffView.messages.length, 2, 'Staff view must include both public message and internal note');
  assert(staffView.events.length > 0, 'Staff view must include audit events');
  console.log('✓ Staff view displays complete conversation and audit timeline');

  // Test 5: Agent public reply updates status to pending
  console.log('5. Adding public agent reply...');
  const agentReply = await desk.addMessage({
    storeId: storeA,
    ticketId,
    senderType: 'agent',
    senderName: 'Agent Cooper',
    isInternal: false,
    body: 'Hello Alice, we have contacted the courier to initiate an investigation.',
  });

  assert(agentReply.success, 'Agent reply failed');
  const refreshed = await desk.getTicketDetails(storeA, ticketId, true);
  assert.strictEqual(refreshed.ticket?.status, 'pending', 'Public agent reply must move status to pending');
  console.log('✓ Status moved to pending following agent reply');

  // Test 6: Canned replies management
  console.log('6. Testing canned replies...');
  const cannedRes = await desk.createCannedReply(storeA, {
    title: 'Courier Claim',
    shortcut: 'courier',
    content: 'We have initiated a tracer with the carrier and will report back within 24 hours.',
  });
  assert(cannedRes.success, 'Canned reply creation failed');
  assert.strictEqual(cannedRes.reply?.shortcut, '/courier', 'Shortcut must be normalized with leading /');

  const listCanned = await desk.listCannedReplies(storeA);
  assert.strictEqual(listCanned.replies.length, 1, 'Should find 1 canned reply');
  console.log('✓ Canned reply stored and retrieved');

  // Test 7: Multi-tenant store isolation
  console.log('7. Verifying store isolation...');
  const ticketsStoreB = await desk.getTickets(storeB);
  assert.strictEqual(ticketsStoreB.tickets.length, 0, 'Store B must not see Store A tickets');
  console.log('✓ Strict multi-tenant store isolation confirmed');

  console.log('\n--- All Desk tests passed successfully! ---');
}

runTests().catch((e) => {
  console.error('Test error:', e);
  process.exit(1);
});
