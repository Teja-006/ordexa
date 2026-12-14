# Sri Vrindavan (Phase 1: foundation)

Needs: Node.js LTS, Python 3.11+, Git, a MongoDB Atlas account, Expo Go on an Android phone.

## 1. Git (project root)
    git init
    git add . && git commit -m "Phase 1 foundation"

## 2. MongoDB Atlas
1. Create a free M0 cluster in a region near India (Mumbai if offered).
2. Database Access: add a user with readWrite on `sri_vrindavan`.
3. Network Access: add your current IP.
4. Connect > Drivers: copy the connection string.

## 3. Backend (in backend/)
    python -m venv .venv
    source .venv/bin/activate          # Windows: .venv\Scripts\activate
    pip install -r requirements-dev.txt
    cp .env.example .env               # then paste your connection string
    python -m pytest
    uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

Swagger: http://localhost:8000/docs

## 4. Mobile (project root)
    npx create-expo-app@latest mobile --template blank-typescript
    cd mobile
    npx expo install expo-router react-native-safe-area-context react-native-screens expo-linking expo-constants expo-status-bar react-native-paper
    cp -r ../mobile-overlay/. .
    cp .env.example .env
    rm App.tsx index.ts

In `package.json` set `"main": "expo-router/entry"`.
In `app.json`, inside `expo`, set `"name": "Sri Vrindavan"`, `"scheme": "srivrindavan"`,
and `"android": { "package": "com.srivrindavan.manager" }` (keep other android keys).

Put your computer's Wi-Fi IP in `mobile/.env`, then run `npx expo start -c`
and scan the QR code. Phone and computer must share the Wi-Fi.

## Environment variables
| Name | Where | Meaning |
|---|---|---|
| MONGODB_URI | backend/.env | Atlas connection string (secret) |
| MONGODB_DB | backend/.env | database name |
| APP_ENV | backend/.env | development or production |
| EXPO_PUBLIC_API_URL | mobile/.env | API address. Visible in the APK, so never a secret |

## Phase 1 is verified when
- [ ] Both tests pass
- [ ] /api/v1/health returns "connected"
- [ ] The collections and indexes appear in Atlas
- [ ] The phone shows "Server and database connected"
