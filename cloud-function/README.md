# Cloud Function: saveTranscript

An HTTPS function that verifies a **Firebase ID token** and writes meeting transcripts to **Firestore** under:
`users/{uid}/meetingTranscripts/{autoId}`.

## Deploy
1. Ensure you have Firebase CLI installed and logged in.
2. In this folder:
   ```bash
   firebase init functions  # (if not already initialized in your project)
   # choose JavaScript, Node 18+, and skip ESLint if you want
   npm install
   firebase deploy --only functions:saveTranscript
   ```
3. Copy the function URL (looks like `https://<region>-<project>.cloudfunctions.net/saveTranscript`).
4. Paste it into the extension popup **Config** under "Cloud Function URL".

## Firestore Rules
Set rules to restrict access per user:
```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
  }
}
```
