import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Initialize Database
const db = new Database("database.sqlite");

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS chats (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    title TEXT NOT NULL,
    messages TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware
  app.use(express.json({ limit: '50mb' })); // Increase limit for images

  // API Routes
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      message: "AI Chatbot Backend Running",
      environment: "Node.js/Express"
    });
  });

  // Login/Register Endpoint
  app.post("/api/auth/login", (req, res) => {
    const { username, password } = req.body;
    
    try {
      let user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as any;
      
      if (!user) {
        // Simple registration on first login
        const result = db.prepare("INSERT INTO users (username, password) VALUES (?, ?)").run(username, password);
        user = { id: result.lastInsertRowid, username, password };
      } else if (user.password !== password) {
        return res.status(401).json({ error: "Invalid password" });
      }
      
      res.json({ id: user.id, username: user.username });
    } catch (error) {
      console.error("Auth error:", error);
      res.status(500).json({ error: "Authentication failed" });
    }
  });

  // Get User Chats
  app.get("/api/chats/:userId", (req, res) => {
    const { userId } = req.params;
    try {
      const chats = db.prepare("SELECT * FROM chats WHERE user_id = ? ORDER BY created_at DESC").all(userId) as any[];
      const formattedChats = chats.map(chat => ({
        id: chat.id,
        title: chat.title,
        messages: JSON.parse(chat.messages),
        createdAt: new Date(chat.created_at)
      }));
      res.json(formattedChats);
    } catch (error) {
      console.error("Fetch chats error:", error);
      res.status(500).json({ error: "Failed to fetch chats" });
    }
  });

  // Save/Update Chat
  app.post("/api/chats", (req, res) => {
    const { id, userId, title, messages } = req.body;
    try {
      const messagesJson = JSON.stringify(messages);
      db.prepare(`
        INSERT INTO chats (id, user_id, title, messages) 
        VALUES (?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET 
          title = excluded.title,
          messages = excluded.messages
      `).run(id, userId, title, messagesJson);
      res.json({ success: true });
    } catch (error) {
      console.error("Save chat error:", error);
      res.status(500).json({ error: "Failed to save chat" });
    }
  });

  // Delete Chat
  app.delete("/api/chats/:chatId", (req, res) => {
    const { chatId } = req.params;
    try {
      db.prepare("DELETE FROM chats WHERE id = ?").run(chatId);
      res.json({ success: true });
    } catch (error) {
      console.error("Delete chat error:", error);
      res.status(500).json({ error: "Failed to delete chat" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    // Serve static files in production
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
