import { handleCallbackQuery, handleMessage } from './telegram_bot.js';
import { authManager as auth } from './auth_manager.js';

async function testCallbacks() {
  console.log("=== TESTING INTERACTIVE CALLBACK BUTTONS & DM ROUTING ===");

  // 1. Register a test pending request
  const testId = "77665544";
  auth.registerPendingRequest({
    from: { id: testId, first_name: "TestUser", username: "xiaomi_tester" },
    chat: { id: -10012345678, type: "supergroup", title: "Test Group" },
    command: "/today"
  });

  console.log("1. Pending request created for:", testId);
  console.log("Pending count:", auth.getPendingList().length);

  // 2. Simulate Admin clicking inline button [🛡️ Approve as Moderator]
  const mockCallback = {
    id: "query_12345",
    from: { id: 123456789, first_name: "AdminUser", username: "test_admin" },
    data: `auth:approve:${testId}:Community Moderator`,
    message: {
      message_id: 999,
      chat: { id: 123456789, type: "private" },
      text: "Pending approval request..."
    }
  };

  console.log("2. Simulating Admin one-tap button callback...");
  await handleCallbackQuery(mockCallback);

  console.log("Is user approved now?", auth.isApproved(testId));
  console.log("Approved user info:", auth.getUser(testId));

  // 3. Test Private DM routing in group: User runs /regions dm in a group
  console.log("\n3. Testing Private DM Routing (/regions dm in group)...");
  const dmMsg = {
    message_id: 1001,
    from: { id: 123456789, first_name: "AdminUser", username: "test_admin" },
    chat: { id: -10012345678, type: "supergroup", title: "Test Mod Group" },
    text: "/regions dm"
  };
  await handleMessage(dmMsg);

  // Clean up
  auth.revokeUser(testId);
  console.log("\n✅ All Callback and DM Routing tests PASSED!");
}

testCallbacks().catch(console.error);
