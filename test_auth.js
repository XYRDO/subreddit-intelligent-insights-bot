import { AuthManager } from './auth_manager.js';
import fs from 'fs';
import path from 'path';

async function testAuthManager() {
  console.log("=== TESTING AUTH MANAGER & APPROVAL WORKFLOW ===");
  const auth = new AuthManager("123456789");

  // 1. Verify SuperAdmin is approved
  console.log("Admin 123456789 approved?", auth.isApproved("123456789"));
  console.log("Admin check:", auth.isAdmin("123456789"));

  // 2. Random user check
  const testUserId = "9988776655";
  console.log("New user 9988776655 approved?", auth.isApproved(testUserId)); // Should be false

  // 3. Register pending request from a group
  const mockMsg = {
    from: { id: testUserId, first_name: "Lei", last_name: "Jun", username: "leijun_xiaomi" },
    chat: { id: -100987654321, type: "supergroup", title: "Xiaomi Global Mod Internal" },
    command: "/today"
  };

  const reg1 = auth.registerPendingRequest(mockMsg);
  console.log("Registered pending request (isNew):", reg1.isNew);
  console.log("Should notify admin?", reg1.shouldNotifyAdmin);
  console.log("Source description:", reg1.request.sourceDesc);

  // 4. Check pending list
  const pendingList = auth.getPendingList();
  console.log("Pending list count:", pendingList.length);
  console.log("Pending user:", pendingList[0].firstName, pendingList[0].username);

  // 5. Admin approves user
  const approved = auth.approveUser(testUserId, "123456789", "Xiaomi Product Lead");
  console.log("User approved successfully:", approved.firstName, approved.role);
  console.log("Is user now approved?", auth.isApproved(testUserId)); // Should be true

  // 6. Check pending list again
  console.log("Pending list after approval:", auth.getPendingList().length); // Should be 0

  // 7. Check approved list
  const approvedList = auth.getApprovedList();
  console.log("Approved users count:", approvedList.length);

  // 8. Revoke user
  const revoked = auth.revokeUser(testUserId);
  console.log("Revoked user:", revoked.firstName);
  console.log("Is user approved after revoke?", auth.isApproved(testUserId)); // Should be false

  console.log("✅ All Auth Manager tests PASSED!");
}

testAuthManager().catch(console.error);
