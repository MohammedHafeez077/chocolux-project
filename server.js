const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");

const app = express();

app.use(cors());
app.use(express.json());

// Connect MongoDB
mongoose.connect("mongodb://127.0.0.1:27017/chocoluxDB")
.then(() => console.log("MongoDB Connected"))
.catch(err => console.log(err));

// Schema
const User = mongoose.model("User", {
  name: String,
  email: String,
  password: String
});

// REGISTER API
app.post("/register", async (req, res) => {
  const { name, email, password } = req.body;

  const user = new User({ name, email, password });
  await user.save();

  res.send({ message: "User Registered" });
});

// LOGIN API
app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const user = await User.findOne({ email, password });

  if (user) {
    res.send({ success: true, user });
  } else {
    res.send({ success: false, message: "Invalid credentials" });
  }
});

app.listen(5000, () => console.log("Server running on port 5000"));