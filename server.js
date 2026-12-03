const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const { randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const derive = promisify(scrypt);
const app = express();
app.use(cors({ origin: process.env.FRONTEND_ORIGIN || "http://localhost:5000" }));
app.use(express.json({ limit: "32kb" }));
const User = mongoose.model("User", { name: String, email: { type: String, unique: true }, password: { type: String, select: false } });
app.get("/", (req, res) => res.sendFile(require("node:path").join(__dirname, "index.html")));
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof name !== "string" || typeof email !== "string" || typeof password !== "string" || password.length < 8 || password.length > 256 || !name.trim() || !email.includes("@")) return res.status(400).json({ message: "Valid name, email and password of at least 8 characters required" });
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password, salt, 64)).toString("hex");
  try {
    await User.create({ name: name.trim(), email: email.trim().toLowerCase(), password: "scrypt:" + salt + ":" + hash });
    res.status(201).json({ message: "User Registered" });
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: "Email already registered" });
    throw err;
  }
});
app.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (typeof email !== "string" || typeof password !== "string" || password.length > 256) return res.status(400).json({ success: false, message: "Invalid credentials" });
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select("+password");
  const parts = user?.password?.split(":") || [];
  if (parts.length === 3 && parts[0] === "scrypt" && /^[a-f0-9]{128}$/.test(parts[2])) {
    const actual = await derive(password, parts[1], 64);
    if (timingSafeEqual(actual, Buffer.from(parts[2], "hex"))) return res.json({ success: true, user: { name: user.name, email: user.email } });
  }
  res.status(401).json({ success: false, message: "Invalid credentials. Legacy accounts require password reset." });
});
app.use((err, req, res, next) => { console.error(err.message); res.status(500).json({ message: "Server error" }); });
mongoose.connect(process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/chocoluxDB").then(async () => {
  await User.init();
  app.listen(process.env.PORT || 5000, () => console.log("Server running"));
}).catch(err => { console.error("Database connection failed:", err.message); process.exitCode = 1; });
