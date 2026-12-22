<div align="center">

# 🎓 GITAM AI — Intelligent University Assistant

**A full-stack, multimodal AI chatbot built as a college project for GITAM University — featuring Google Gemini integration, image understanding, persistent SQLite chat history, and user authentication.**

[![React](https://img.shields.io/badge/React-19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-4.21-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-003B57?style=for-the-badge&logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Gemini AI](https://img.shields.io/badge/Google_Gemini-Multimodal_AI-4285F4?style=for-the-badge&logo=googlegemini&logoColor=white)](https://ai.google.dev/)

**[📦 Repository](https://github.com/ymukeshram/Gitam-Ai)** · **[🏗️ Architecture](#-architecture)** · **[🚀 Setup Guide](#-getting-started)**

</div>

---

## 📌 Overview

**GITAM AI** is a full-stack conversational AI web application developed as a college project to assist students and users with instant, context-aware answers, multimodal image analysis, and organized conversation history.

It pairs a responsive **React 19 + Tailwind CSS** chat workspace with an **Express + SQLite (`better-sqlite3`)** backend and the **Google Gemini API (`@google/genai`)**, complete with user accounts, persistent chat threads, and secure `.env` secret management.

---

## 🏗️ Architecture

```mermaid
flowchart LR
    U["React 19 + Tailwind UI<br/>(Auth, Sidebar, Markdown Chat)"] -->|"REST API (/api/auth, /api/chats)"| S["Express + Vite Server<br/>(server.ts :3000)"]
    S -->|"better-sqlite3"| DB[("SQLite<br/>users & chats")]
    U -->|"Text + Base64 Image"| G["Google Gemini API<br/>(@google/genai · gemini-flash-latest)"]
    G -->|"Markdown Response"| U
```

---

## ✨ Key Features

- **Multimodal AI Chat (`gemini-flash-latest`)** — Supports both text prompts and image attachments (`inlineData`), rendered cleanly with `react-markdown` and custom GITAM University system instructions.
- **User Authentication & Auto-Registration** — Built-in login flow (`/api/auth/login`) that registers new users on first sign-in and isolates each user's chat sessions in SQLite.
- **Persistent Chat Management** — Create, switch, rename, and delete conversation threads synced to `database.sqlite` via `/api/chats`.
- **Smooth Motion UI** — Responsive collapsible sidebar, animated transitions (`motion`), and Lucide icons.
- **Secure Secret Handling** — Loads `GEMINI_API_KEY` from `.env` at build/runtime with `.env*` excluded in `.gitignore`.

---

## 🛠️ Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript 5.8, Vite 6, Tailwind CSS v4, Motion, Lucide React, React Markdown |
| **Backend** | Node.js, Express 4, `tsx`, `better-sqlite3`, CORS, `dotenv` |
| **AI Engine** | Google Gemini API (`@google/genai`) |
| **Database** | SQLite (`database.sqlite` with `users` & `chats` tables) |

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/health` | Backend health check |
| `POST` | `/api/auth/login` | Authenticates user or registers on first login |
| `GET` | `/api/chats/:userId` | Fetches saved chat threads for a user |
| `POST` | `/api/chats` | Creates or updates a chat thread |

---

## 📁 Project Structure

```text
├── .env.example              # Environment variable template
├── .gitignore                # Excludes node_modules, dist, and .env*
├── index.html                # App HTML entry point
├── package.json              # Scripts & dependencies
├── server.ts                 # Express server, SQLite setup & Vite middleware
├── vite.config.ts            # Vite + Tailwind CSS v4 configuration
└── src/
    ├── App.tsx               # Login view, chat workspace, sidebar & state
    ├── main.tsx              # React mount point
    ├── index.css             # Tailwind v4 styles
    └── services/
        └── gemini.ts         # Google Gemini API client & error handling
```

---

## 🚀 Getting Started

### Prerequisites
- **Node.js** `18+` and **npm**
- A **Google Gemini API Key** from [Google AI Studio](https://aistudio.google.com/)

### 1. Clone the repository
```bash
git clone https://github.com/ymukeshram/Gitam-Ai.git
cd Gitam-Ai
```

### 2. Install dependencies
```bash
npm install
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and add your Gemini API key:
```bash
cp .env.example .env
```
```env
GEMINI_API_KEY="your_gemini_api_key_here"
```

### 4. Run locally
```bash
npm run dev
```
Open **http://localhost:3000** in your browser.

---

<div align="center">
  <sub>College Project · Built by <strong>Yenduri Mukesh Ram</strong></sub>
</div>
