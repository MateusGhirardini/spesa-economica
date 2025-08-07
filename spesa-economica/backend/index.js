const express = require("express");
const app = express();
const port = 8000;

app.get("/ping", (req, res) => {
  res.json({ message: "pong" });
});

app.listen(port, () => {
  console.log(`Backend server listening on port ${port}`);
});
