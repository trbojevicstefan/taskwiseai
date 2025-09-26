"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.slackRevokeTokens = exports.slackOauthCallback = exports.slackOauthRedirect = exports.generateWebhookToken = exports.generalWebhook = void 0;
// src/functions/index.ts
const admin = require("firebase-admin");
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
// Export functions from their own files
var generalWebhook_1 = require("./generalWebhook");
Object.defineProperty(exports, "generalWebhook", { enumerable: true, get: function () { return generalWebhook_1.generalWebhook; } });
var generateWebhookToken_1 = require("./generateWebhookToken");
Object.defineProperty(exports, "generateWebhookToken", { enumerable: true, get: function () { return generateWebhookToken_1.generateWebhookToken; } });
var slack_1 = require("./slack");
Object.defineProperty(exports, "slackOauthRedirect", { enumerable: true, get: function () { return slack_1.slackOauthRedirect; } });
Object.defineProperty(exports, "slackOauthCallback", { enumerable: true, get: function () { return slack_1.slackOauthCallback; } });
Object.defineProperty(exports, "slackRevokeTokens", { enumerable: true, get: function () { return slack_1.slackRevokeTokens; } });
//# sourceMappingURL=index.js.map