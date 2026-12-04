<div align="center">
  <img alt="Mino Banner" src="public/desktop-hero.png" width="320" />
  <h1>Mino — Full-Stack Real-Time Messaging</h1>
  <p>A production-ready real-time messaging platform built with <strong>React + Vite</strong> on the frontend, an <strong>Express + TypeScript</strong> backend, and <strong>Supabase</strong> for database, real-time messaging, and media storage.</p>
</div>

<p align="center">
  <a href="#features"><strong>Features</strong></a> ·
  <a href="#tech-stack"><strong>Tech Stack</strong></a> ·
  <a href="#project-structure"><strong>Project Structure</strong></a> ·
  <a href="#getting-started"><strong>Getting Started</strong></a> ·
  <a href="#how-to-test"><strong>Testing with 2 Users</strong></a> ·
  <a href="#api-reference"><strong>API Reference</strong></a>
</p>

---

## ✨ Features

- **⚡ Real-Time Messaging (<20ms latency)**: Dual-layer real-time architecture utilizing Supabase Broadcast WebSockets and PostgreSQL change listeners.
- **👥 1-on-1 & Group Chats**: Create direct chats or group conversations with custom names and group profile pictures.
- **📸 Media Sharing**: Upload and send photos and videos seamlessly using Supabase Storage.
- **🔒 Full Supabase Authentication**: Supports standard Email/Password sign-up/sign-in with secure profile management.
- **🎨 Pure External CSS**: Fully organized styling with Tailwind CSS and external stylesheets; zero inline styles.
- **🌓 Dark & Light Mode**: Theme switching with instant persistence.
- **📹 Video Calling**: Integrated 1-on-1 and group video calls powered by ZegoCloud.
- **🧱 Separated Full-Stack Architecture**: Clean decoupling between `frontend/` and `backend/`.

---

## 🛠️ Tech Stack

### Frontend (`/frontend`)
- **Framework**: [React 18](https://react.dev/) + [Vite 5](https://vitejs.dev/)
- **Routing**: [React Router v6](https://reactrouter.com/)
- **State Management**: [Zustand](https://zustand-demo.pmnd.rs/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) + [Radix UI](https://www.radix-ui.com/)
- **Media & Emojis**: `emoji-picker-react`, `react-player`
- **Video Calling**: `@zegocloud/zego-uikit-prebuilt`
- **Client SDK**: `@supabase/supabase-js`

### Backend (`/backend`)
- **Runtime**: [Node.js](https://nodejs.org/) + [Express](https://expressjs.com/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Execution & Hot Reload**: `tsx watch`
- **Database Access**: `@supabase/supabase-js` (Admin Service Role SDK for clean RLS handling)

### Database & Cloud
- **Database**: [Supabase PostgreSQL](https://supabase.com/)
- **Realtime**: Supabase Realtime Channels (Broadcast + Replication)
- **Storage**: Supabase Storage (`media` bucket)

---

## 📂 Project Structure

```
mino/
├── frontend/                     # React + Vite Client Application
│   ├── public/                   # Static assets (images, hero graphics)
│   ├── src/
│   │   ├── components/
│   │   │   ├── home/             # Chat bubbles, panels, dialogs, media dropdown
│   │   │   └── ui/               # Reusable UI primitives (dialog, button, avatar)
│   │   ├── context/              # AuthContext (Supabase authentication provider)
│   │   ├── hooks/                # Realtime chat hooks (conversations, messages, users)
│   │   ├── lib/                  # Supabase client & utility functions
│   │   ├── pages/                # LoginPage, HomePage, VideoCallPage
│   │   ├── providers/            # ThemeProvider
│   │   ├── store/                # Zustand chat store
│   │   ├── App.tsx               # Route declarations
│   │   ├── index.css             # External CSS stylesheets (Zero inline styles)
│   │   ├── main.tsx              # React entry point
│   │   └── vite-env.d.ts
│   ├── index.html
│   ├── package.json
│   ├── tailwind.config.ts
│   └── vite.config.ts           # Proxy to backend on http://localhost:5000
│
├── backend/                      # Node.js + Express Backend Server
│   ├── src/
│   │   ├── routes/
│   │   │   ├── auth.routes.ts           # 1-Click demo authentication
│   │   │   ├── conversations.routes.ts  # Conversation creation & participant management
│   │   │   ├── messages.routes.ts       # Message retrieval & sending
│   │   │   └── users.routes.ts          # User queries
│   │   ├── config.ts                    # Supabase Admin client & environment configuration
│   │   └── server.ts                    # Express entry point (Port 5000)
│   ├── package.json
│   ├── tsconfig.json
│   └── .env
│
├── package.json                  # Root workspace runner scripts
├── supabase-schema.sql           # Database schema & RLS policies (Single Source of Truth)
└── README.md
```

---

## 🚀 Getting Started

### 1. Prerequisites
- **Node.js** v18 or higher
- **npm** or **pnpm**
- A **Supabase** project ([supabase.com](https://supabase.com))

### 2. Database Setup
1. Go to your **Supabase Dashboard** → **SQL Editor**.
2. Open [`supabase-schema.sql`](./supabase-schema.sql), paste its contents, and click **Run**.
3. In **Authentication** → **Providers** → **Email**:
   - Ensure **"Enable Email provider"** is **ON**.
   - (Recommended for local testing) Turn **OFF** **"Confirm email"** to allow immediate testing without checking an inbox.

### 3. Environment Variables

#### Frontend (`frontend/.env`)
```env
VITE_API_URL=http://localhost:5000/api
VITE_BACKEND_URL=http://localhost:5000

# Public Clerk publishable key (safe for browser; keep secret key strictly on backend)
VITE_CLERK_PUBLISHABLE_KEY=
```

#### Backend (`backend/.env`)
```env
PORT=5000
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_ANON_KEY=your_anon_key
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
CLERK_SECRET_KEY=your_clerk_secret_key
# Optional (for live voice & video calls — keep secret strictly on backend)
ZEGOCLOUD_APP_ID=
ZEGOCLOUD_SERVER_SECRET=
CLIENT_URL=http://localhost:5173
```

### 4. Install Dependencies

In the root directory, install dependencies for both frontend and backend:
```bash
# In frontend directory
cd frontend
npm install

# In backend directory
cd ../backend
npm install
```

### 5. Running the Application

Open two terminal windows:

**Terminal 1 (Backend)**:
```bash
cd backend
npm run dev
# Running on http://localhost:5000
```

**Terminal 2 (Frontend)**:
```bash
cd frontend
npm run dev
# Running on http://localhost:5173
```

---

## 🧪 Testing Real-Time Chat Across Two Accounts

To see real-time messaging in action across two accounts simultaneously:

1. **Window 1 (User A)**:
   - Open your browser and navigate to the application URL.
   - Create an account or sign in with your primary email.
2. **Window 2 (User B)**:
   - Open an **Incognito / Private Window** (`Ctrl + Shift + N` on Windows/Linux or `Cmd + Shift + N` on macOS).
   - Navigate to the application URL.
   - Create a second account with a different email address.
3. **Chat**:
   - In either window, click the new chat button (`+`) and select the other user.
   - Type a message and hit **Enter**—watch it appear on the other screen **instantly in real-time**!

---

## 📡 API Reference

The backend exposes the following REST API endpoints:

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/health` | Service health status |
| `POST` | `/api/auth/signup` | Register a new user |
| `POST` | `/api/auth/login` | Authenticate an existing user |
| `POST` | `/api/conversations` | Creates a new conversation |
| `GET` | `/api/conversations?userId=:id` | Retrieves all conversations for a user |
| `GET` | `/api/messages/:conversationId` | Retrieves all messages in a conversation |
| `POST` | `/api/messages` | Inserts and broadcasts a new message |
| `GET` | `/api/users?exclude=:userId` | Retrieves available users for starting chats |

---

## 📜 License
MIT
