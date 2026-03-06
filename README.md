# Reaction Role Bot (Stateless + Config.js)

A simple, environment-driven Discord Reaction Role Bot. NO database, NO JSON storage. Fully configurable via `config.js`.

---

## Setup

### 1. Install
```bash
npm install
```

### 2. Configure
1.  **`.env`**: Add your `BOT_TOKEN` and the `CHANNEL_ID` where you want the panel to appear.
2.  **`config.js`**: Customize your embed (title, color, description) and add your `roles` (emoji and role ID).

### 3. Start
```bash
npm start
```
*Tip: Use `npm run dev` for development — the bot will automatically update the Discord message whenever you save changes to `config.js`!*

---

## Features
-   **Automatic Message Management**: The bot searches for its own panel message in the target channel. If it exists, it updates it; otherwise, it sends a new one.
-   **Live Updates**: Changing `config.js` and restarting (or using dev mode) immediately refreshes the Discord embed.
-   **Stateless**: Everything is driven by code and environment variables. No messy database files.
-   **Logging**: Optional role assignment logs sent to a dedicated channel.

---

## Requirements
- Node.js **18+**
- Privileged Gateway Intents: **Server Members Intent** and **Message Content Intent** must be enabled in the Discord Developer Portal.
