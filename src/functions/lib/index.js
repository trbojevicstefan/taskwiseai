"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.trelloCreateCard = exports.trelloGetListsForBoard = exports.trelloGetBoards = exports.trelloRevokeToken = exports.trelloGetAccessToken = exports.trelloGetRequestToken = exports.refreshGoogleAccessToken = exports.revokeGoogleUserTokens = exports.googleAuthCallback = exports.getGoogleAuthUrl = exports.shareTasksToSlack = exports.fetchSlackChannels = exports.slackRevokeTokens = exports.slackOauthCallback = exports.getSlackAuthUrl = exports.generateWebhookToken = exports.generalWebhook = void 0;
// src/functions/index.ts
const admin = require("firebase-admin");
const options_1 = require("firebase-functions/v2/options");
// Initialize Firebase Admin SDK if not already initialized
if (admin.apps.length === 0) {
    admin.initializeApp();
}
// Set the region for all functions in this file
(0, options_1.setGlobalOptions)({ region: "us-central1" });
// Export functions from their own files
var generalWebhook_1 = require("./generalWebhook");
Object.defineProperty(exports, "generalWebhook", { enumerable: true, get: function () { return generalWebhook_1.generalWebhook; } });
var generateWebhookToken_1 = require("./generateWebhookToken");
Object.defineProperty(exports, "generateWebhookToken", { enumerable: true, get: function () { return generateWebhookToken_1.generateWebhookToken; } });
var slack_1 = require("./slack");
Object.defineProperty(exports, "getSlackAuthUrl", { enumerable: true, get: function () { return slack_1.getSlackAuthUrl; } });
Object.defineProperty(exports, "slackOauthCallback", { enumerable: true, get: function () { return slack_1.slackOauthCallback; } });
Object.defineProperty(exports, "slackRevokeTokens", { enumerable: true, get: function () { return slack_1.slackRevokeTokens; } });
Object.defineProperty(exports, "fetchSlackChannels", { enumerable: true, get: function () { return slack_1.fetchSlackChannels; } });
Object.defineProperty(exports, "shareTasksToSlack", { enumerable: true, get: function () { return slack_1.shareTasksToSlack; } });
var google_1 = require("./google");
Object.defineProperty(exports, "getGoogleAuthUrl", { enumerable: true, get: function () { return google_1.getGoogleAuthUrl; } });
Object.defineProperty(exports, "googleAuthCallback", { enumerable: true, get: function () { return google_1.googleAuthCallback; } });
Object.defineProperty(exports, "revokeGoogleUserTokens", { enumerable: true, get: function () { return google_1.revokeGoogleUserTokens; } });
Object.defineProperty(exports, "refreshGoogleAccessToken", { enumerable: true, get: function () { return google_1.refreshGoogleAccessToken; } });
var trello_1 = require("./trello");
Object.defineProperty(exports, "trelloGetRequestToken", { enumerable: true, get: function () { return trello_1.trelloGetRequestToken; } });
Object.defineProperty(exports, "trelloGetAccessToken", { enumerable: true, get: function () { return trello_1.trelloGetAccessToken; } });
Object.defineProperty(exports, "trelloRevokeToken", { enumerable: true, get: function () { return trello_1.trelloRevokeToken; } });
Object.defineProperty(exports, "trelloGetBoards", { enumerable: true, get: function () { return trello_1.trelloGetBoards; } });
Object.defineProperty(exports, "trelloGetListsForBoard", { enumerable: true, get: function () { return trello_1.trelloGetListsForBoard; } });
Object.defineProperty(exports, "trelloCreateCard", { enumerable: true, get: function () { return trello_1.trelloCreateCard; } });
//# sourceMappingURL=index.js.map