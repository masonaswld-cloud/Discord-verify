const express = require("express");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

app.get("/", (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Discord Verification</title>

  <style>
    * {
      box-sizing: border-box;
    }

    body {
      margin: 0;
      min-height: 100vh;
      background: #0d0d0f;
      color: white;
      font-family: Arial, sans-serif;
    }

    .container {
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      justify-content: center;
      align-items: center;
      text-align: center;
      padding: 20px;
    }

    .logo {
      width: 100px;
      height: 100px;
      border-radius: 28px;
      background: #241b5c;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 45px;
      margin-bottom: 30px;
    }

    h1 {
      font-size: 28px;
      margin: 10px 0;
    }

    p {
      color: #aaa;
      font-size: 17px;
      line-height: 1.5;
    }

    .verify {
      margin-top: 30px;
      background: #5865f2;
      color: white;
      text-decoration: none;
      padding: 15px 30px;
      border-radius: 10px;
      font-weight: bold;
      display: inline-block;
    }

    .verify:hover {
      opacity: 0.9;
    }

    footer {
      position: fixed;
      bottom: 20px;
      color: #666;
      font-size: 14px;
    }
  </style>
</head>

<body>
  <div class="container">

    <div class="logo">✓</div>

    <h1>Discord Verification</h1>

    <p>
      Verify your Discord account to access<br>
      Natures Community.
    </p>

    <a class="verify" href="/login">
      Verify with Discord
    </a>

    <footer>
      Secured by Natures Community
    </footer>

  </div>
</body>
</html>
  `);
});

app.get("/login", (req, res) => {
  const params = new URLSearchParams({
    client_id: process.env.CLIENT_ID,
    response_type: "code",
    redirect_uri: process.env.REDIRECT_URI,
    scope: "identify guilds.join"
  });

  res.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );
});

app.get("/callback", (req, res) => {
  res.send("Discord callback received.");
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
