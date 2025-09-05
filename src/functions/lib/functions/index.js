"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
// src/functions/index.ts
const options_1 = require("firebase-functions/v2/options");
// Set the region for all functions
(0, options_1.setGlobalOptions)({ region: 'us-central1' });
// Import and export other functions
__exportStar(require("./googleOAuth"), exports);
__exportStar(require("./trelloOAuth"), exports);
__exportStar(require("./invitations"), exports);
__exportStar(require("./firefliesWebhook"), exports); // Export the new Fireflies function
//# sourceMappingURL=index.js.map