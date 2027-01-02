# Ordexa

**A shop management app for Sri Vrindavan --- Bespoke Garments &
Tailoring.**

Ordexa helps the team at Sri Vrindavan keep track of the work that
happens behind the counter: customer details, orders, tailoring
progress, payments and day-to-day shop activity. The aim is simple:
spend less time checking notebooks and chasing updates, and have the
important details in one place.

This project is under active development.

This repository contains the mobile app and the API that powers it.

## What it does

-   **Dashboard** --- a quick view of active orders, work in production,
    deliveries due, overdue orders and daily collections.
-   **Orders** --- create orders and follow them through the tailoring
    process.
-   **Customers** --- keep customer details and find existing records.
-   **Payments** --- record advances and later payments, and keep an eye
    on outstanding amounts.
-   **Invoices** --- prepare and share order invoices.
-   **Studio tools** --- bill scanning and AI-assisted features where
    configured.
-   **Reports** --- review shop and payment activity.
-   **Team access** --- different screens and permissions for owners,
    family members, staff and the developer.
-   **Audit history** --- keep a record of important actions in the app.
-   **Notifications** --- receive app notifications when the required
    Firebase setup is in place.

Ordexa is built for the people running the shop. It is not a customer
shopping app.

## Built with

  Part                 Tools
  -------------------- --------------------------------
  Mobile app           React Native, Expo, TypeScript
  Navigation           Expo Router
  UI                   React Native Paper
  API                  Python, FastAPI
  Database             MongoDB Atlas
  Authentication       JWT and Argon2
  Android builds       Expo EAS
  API hosting          Render
  Push notifications   Firebase Cloud Messaging

## Project layout

``` text
ordexa/
├── backend/       # FastAPI backend
│   └── app/
│       ├── api/   # API routes
│       ├── core/  # Settings and shared backend logic
│       ├── utils/ # Helper scripts
│       ├── database.py
│       └── main.py
│
├── mobile/        # Expo / React Native app
│   ├── app/       # Screens and navigation
│   ├── src/       # API client, auth, theme and components
│   ├── assets/
│   ├── app.json
│   ├── app.config.js
│   └── eas.json
│
└── README.md
```

## How the app is put together

The mobile app talks to the FastAPI backend over HTTPS. The backend
handles sign-in, permissions and shop operations, and reads and writes
data in MongoDB Atlas.

``` text
Mobile app  ──HTTPS──>  FastAPI  ──>  MongoDB Atlas
```

The API routes use the `/api/v1` prefix.

## Run it locally

You'll need Python, Node.js/npm, Git and access to a MongoDB Atlas
database.

### 1. Backend

Open a terminal in the repository and move into the backend:

``` bash
cd backend
```

Create a virtual environment and install the packages.

**Windows PowerShell**

``` powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

**macOS / Linux**

``` bash
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
```

Open `backend/.env` and add your MongoDB Atlas connection string and the
required application settings. Use a strong, private JWT secret. The
variable names and defaults are documented in `backend/.env.example`.

Start the API from the `backend/` directory:

``` bash
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Once it is running:

-   API docs: `http://127.0.0.1:8000/docs`
-   Health check: `http://127.0.0.1:8000/api/v1/health`

### 2. Mobile app

Open another terminal:

``` bash
cd mobile
npm install
```

Create `mobile/.env` and point it to the backend.

For a local backend, use your computer's local network IP when testing
on a physical phone:

``` env
EXPO_PUBLIC_API_URL=http://YOUR_COMPUTER_IP:8000
```

For the deployed API, use its HTTPS address:

``` env
EXPO_PUBLIC_API_URL=https://YOUR-RENDER-SERVICE.onrender.com
```

Keep the base URL free of `/api/v1`; the shared API client adds that
prefix to requests.

Start Expo:

``` bash
npx expo start -c
```

Open the project in Expo Go or an Android emulator. Some native
features, including standalone app updates and push notification
behavior, need to be tested in an installed build rather than Expo Go.

## Database

Ordexa uses MongoDB Atlas. The main database configured for the shop is:

``` text
sri_vrindavan
```

The app uses collections for areas such as users, customers, orders,
order items, order history, payments, invoices, bill scans,
notifications, production tasks, studio drafts and audit logs.

There is also a `sri_vrindavan_demo` database for demo/testing. Check
`MONGODB_DB` before running scripts or making changes so you don't
accidentally work against the wrong database.

## Order progress

A typical order moves through the shop like this:

1.  Add the order and customer details.
2.  Send the garment for cutting.
3.  Add the **moagam** step when that job needs it.
4.  Send it for stitching.
5.  Record when it comes back from stitching.
6.  Mark it ready for delivery.
7.  Hand it over to the customer.

The exact actions available depend on the user's role and the order's
current stage.

## Roles

The app has four role types:

-   **Owner** --- manages the shop, users and financial information.
-   **Family** --- uses the parts of the app enabled for their account.
-   **Staff** --- handles the operational work they have been given
    access to.
-   **Developer** --- has technical access and can review audit
    activity.

The backend should enforce permissions for protected operations; hiding
a screen in the app alone is not enough.

## Build an Android APK

The mobile project uses Expo Application Services (EAS). The `preview`
profile in `mobile/eas.json` is set up for an installable internal APK.

From the `mobile/` directory:

``` bash
npm install -g eas-cli
eas login
eas whoami
eas project:info
```

Before building, make sure the EAS `preview` environment has:

-   `EXPO_PUBLIC_API_URL` set to the deployed backend URL.
-   `GOOGLE_SERVICES_JSON` uploaded as a **file** environment variable
    if Firebase is enabled.
-   A valid Android signing keystore configured.

Then run:

``` bash
eas build --profile preview --platform android
```

EAS will show a build page and, when the build succeeds, an APK download
link. Keep the same Android keystore for future builds of this app.

Before sharing an APK with the shop, install it on a phone and check
sign-in, dashboard loading, orders, customer records, payments, role
restrictions and notifications.

## Deployment

### Backend

The backend is hosted as a web service on Render. The service
configuration used for this project is:

-   Root directory: `backend`
-   Build command: `pip install -r requirements.txt`
-   Start command:

``` bash
uvicorn app.main:app --host 0.0.0.0 --port $PORT
```

Set production environment variables in the Render dashboard. At
minimum, the backend needs its MongoDB connection details and a strong
JWT secret.

A free Render instance may go to sleep when idle, so the first request
after a quiet period can take a little longer.

### Mobile

Android preview builds are created through EAS. The preview APK is
intended for internal installation and testing. A Play Store release
would need a separate production build and store-release setup.

## A few things to keep in mind

-   Never commit `.env` files, Firebase configuration, service account
    keys or signing credentials.
-   Don't put private API keys or backend secrets in `EXPO_PUBLIC_`
    variables; those values are part of the mobile app.
-   Keep MongoDB Atlas access restricted and back up the production
    database before maintenance.
-   Be careful when testing destructive operations. Use the demo
    database for experiments.
-   Keep audit history intact during normal use.
-   Some AI, Instagram and notification features need their provider
    credentials configured before they can be used.

## License

No open-source license has been added yet. Unless a license is added,
the project remains under its owner's copyright.
