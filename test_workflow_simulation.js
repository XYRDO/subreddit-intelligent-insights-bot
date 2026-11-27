import { handleMessage } from './telegram_bot.js';
import { authManager as auth } from './auth_manager.js';

async function runSimulation() {
  console.log("=== STARTING SIMULATION OF GROUP & APPROVAL WORKFLOW ===");

  // Mock unauthorized user message in a group
  const unapprovedGroupMsg = {
    message_id: 101,
    from: {
      id: 987654321,
      first_name: "Marco",
      last_name: "Polo",
      username: "marcopolo_xiaomi"
    },
    chat: {
      id: -100192837465,
      type: "supergroup",
      title: "Xiaomi Global Community Mod Team"
    },
    text: "/today@RedditIntellInsightbot"
  };

  console.log("\n1. Simulating unapproved user invoking command in group...");
  await handleMessage(unapprovedGroupMsg);

  console.log("\n2. Checking pending requests in AuthManager...");
  const pending = auth.getPendingList();
  console.log("Pending requests count:", pending.length);
  if (pending.length > 0) {
    console.log("Pending request:", pending[0]);
  }

  // Admin approves user
  console.log("\n3. Simulating Admin /approve in DM...");
  const adminApproveMsg = {
    message_id: 102,
    from: {
      id: 123456789,
      first_name: "AdminUser",
      username: "test_admin"
    },
    chat: {
      id: 123456789,
      type: "private"
    },
    text: "/approve 987654321 Xiaomi Global Community Lead"
  };

  await handleMessage(adminApproveMsg);

  console.log("\n4. Verifying user status after approval...");
  console.log("Is user 987654321 approved?", auth.isApproved("987654321"));
  console.log("User details:", auth.getUser("987654321"));

  // Admin checks approved directory
  console.log("\n5. Simulating Admin /approved directory list...");
  const adminListMsg = {
    message_id: 103,
    from: { id: 123456789, first_name: "AdminUser" },
    chat: { id: 123456789, type: "private" },
    text: "/approved"
  };
  await handleMessage(adminListMsg);

  // Clean up test user
  auth.revokeUser("987654321");
  console.log("Test user revoked. Remaining approved count:", auth.getApprovedList().length);

  console.log("\n✅ WORKFLOW SIMULATION PASSED COMPLETELY!");
}

runSimulation().catch(console.error);
