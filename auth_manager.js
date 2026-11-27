/**
 * Authentication and Role-Based Access Control (RBAC) Manager for Telegram Bot
 * Handles:
 * - Persistent storage of approved users & pending requests (data/user_permissions.json)
 * - Dynamic approval workflow: Admin DM alerts, /approve, /deny, /revoke, /pending, /approved
 * - Notification dispatch to both admin and requesting users
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const PERMISSIONS_FILE = path.join(DATA_DIR, 'user_permissions.json');

const DEFAULT_ADMIN_ID = process.env.ADMIN_TELEGRAM_ID || "";

export class AuthManager {
  constructor(adminId = DEFAULT_ADMIN_ID) {
    this.adminId = String(adminId || process.env.ADMIN_TELEGRAM_ID || "");
    this.permissions = this.loadPermissions();
  }

  loadPermissions() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    if (fs.existsSync(PERMISSIONS_FILE)) {
      try {
        const raw = fs.readFileSync(PERMISSIONS_FILE, 'utf8');
        const data = JSON.parse(raw);
        if (!data.approvedUsers) data.approvedUsers = {};
        if (!data.pendingRequests) data.pendingRequests = {};
        
        // Ensure primary admin is always approved if adminId configured
        if (this.adminId && !data.approvedUsers[this.adminId]) {
          data.approvedUsers[this.adminId] = {
            id: this.adminId,
            firstName: "Admin",
            username: "lead",
            role: "Lead Moderator & SuperAdmin",
            approvedAt: new Date().toISOString(),
            approvedBy: "System"
          };
        }
        this.permissions = data;
        return data;
      } catch (err) {
        console.warn("Could not parse user_permissions.json, resetting:", err.message);
      }
    }

    const initial = {
      adminId: this.adminId,
      approvedUsers: this.adminId ? {
        [this.adminId]: {
          id: this.adminId,
          firstName: "Admin",
          username: "lead",
          role: "Lead Moderator & SuperAdmin",
          approvedAt: new Date().toISOString(),
          approvedBy: "System"
        }
      } : {},
      pendingRequests: {}
    };

    this.savePermissions(initial);
    this.permissions = initial;
    return initial;
  }

  reload() {
    return this.loadPermissions();
  }

  savePermissions(data = this.permissions) {
    try {
      fs.writeFileSync(PERMISSIONS_FILE, JSON.stringify(data, null, 2), 'utf8');
    } catch (err) {
      console.error("Failed to save user permissions:", err.message);
    }
  }

  isAdmin(userId) {
    return String(userId) === this.adminId;
  }

  isApproved(userId) {
    this.reload();
    const idStr = String(userId);
    return idStr === this.adminId || !!this.permissions.approvedUsers[idStr];
  }

  getUser(userId) {
    const idStr = String(userId);
    return this.permissions.approvedUsers[idStr] || null;
  }

  /**
   * Register or update a pending request
   * Returns { isNewRequest: boolean, shouldNotifyAdmin: boolean }
   */
  registerPendingRequest({ from, chat, command }) {
    const userId = String(from.id);
    const now = Date.now();
    const existing = this.permissions.pendingRequests[userId];

    const sourceDesc = chat.type === 'private'
      ? 'Private DM'
      : `Group: "${chat.title || 'Unknown Group'}" (ID: ${chat.id})`;

    let shouldNotifyAdmin = true;
    if (existing && existing.lastNotified && (now - existing.lastNotified < 10 * 60 * 1000)) {
      shouldNotifyAdmin = false; // Rate-limit admin alerts to 1 per 10m per user
    }

    this.permissions.pendingRequests[userId] = {
      id: userId,
      firstName: from.first_name || '',
      lastName: from.last_name || '',
      username: from.username || null,
      requestedAt: existing?.requestedAt || new Date().toISOString(),
      lastSeenAt: new Date().toISOString(),
      sourceChatId: chat.id,
      sourceChatType: chat.type,
      sourceChatTitle: chat.title || null,
      sourceDesc: sourceDesc,
      attemptedCommand: command,
      lastNotified: shouldNotifyAdmin ? now : existing?.lastNotified || now
    };

    this.savePermissions();
    return {
      isNew: !existing,
      shouldNotifyAdmin,
      request: this.permissions.pendingRequests[userId]
    };
  }

  approveUser(userId, approvedByAdminId = this.adminId, customRole = "Xiaomi Team / Moderator") {
    const idStr = String(userId).trim();
    const pending = this.permissions.pendingRequests[idStr];

    const userInfo = {
      id: idStr,
      firstName: pending?.firstName || "Unknown",
      lastName: pending?.lastName || "",
      username: pending?.username || null,
      role: customRole,
      approvedAt: new Date().toISOString(),
      approvedBy: approvedByAdminId
    };

    this.permissions.approvedUsers[idStr] = userInfo;
    delete this.permissions.pendingRequests[idStr];
    this.savePermissions();
    return userInfo;
  }

  denyUser(userId) {
    const idStr = String(userId).trim();
    const pending = this.permissions.pendingRequests[idStr];
    if (pending) {
      delete this.permissions.pendingRequests[idStr];
      this.savePermissions();
      return pending;
    }
    return null;
  }

  revokeUser(userId) {
    const idStr = String(userId).trim();
    if (idStr === this.adminId) {
      throw new Error("Cannot revoke SuperAdmin access.");
    }
    if (this.permissions.approvedUsers[idStr]) {
      const revokedUser = this.permissions.approvedUsers[idStr];
      delete this.permissions.approvedUsers[idStr];
      this.savePermissions();
      return revokedUser;
    }
    return null;
  }

  getApprovedList() {
    return Object.values(this.permissions.approvedUsers);
  }

  getPendingList() {
    return Object.values(this.permissions.pendingRequests);
  }
}

export const authManager = new AuthManager();
