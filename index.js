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

app.get("/callback", async (req, res) => {
  try {
    const code = req.query.code;

    if (!code) {
      return res.status(400).send("Missing Discord authorization code.");
    }

    const tokenResponse = await fetch(
      "https://discord.com/api/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: process.env.CLIENT_ID,
          client_secret: process.env.CLIENT_SECRET,
          grant_type: "authorization_code",
          code: code,
          redirect_uri: process.env.REDIRECT_URI
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error("Discord token error:", tokenData);
      return res.status(400).send("Discord authorization failed.");
    }

    const userResponse = await fetch(
      "https://discord.com/api/users/@me",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    const user = await userResponse.json();

    if (!userResponse.ok) {
      console.error("Discord user error:", user);
      return res.status(400).send("Could not retrieve Discord account.");
    }

    const username =
      user.discriminator === "0"
        ? user.username
        : `${user.username}#${user.discriminator}`;

    // Discord account creation date
    const DISCORD_EPOCH = 1420070400000;

    const accountCreatedAt = new Date(
      Number((BigInt(user.id) >> 22n)) + DISCORD_EPOCH
    );

    const accountAgeDays = Math.floor(
      (Date.now() - accountCreatedAt.getTime()) /
      (1000 * 60 * 60 * 24)
    );

    // -----------------------------
    // ALT RISK CHECK
    // -----------------------------

    let riskScore = 0;
    let signals = [];

    // Account age
    if (accountAgeDays < 7) {
      riskScore += 70;
      signals.push("Account is less than 7 days old");
    } else if (accountAgeDays < 30) {
      riskScore += 50;
      signals.push("Account is less than 30 days old");
    } else if (accountAgeDays < 90) {
      riskScore += 30;
      signals.push("Account is less than 90 days old");
    } else if (accountAgeDays < 180) {
      riskScore += 15;
      signals.push("Account is less than 180 days old");
    }

    // Username
    if (user.username.length <= 3) {
      riskScore += 10;
      signals.push("Very short username");
    }

    // Numbers-only username
    if (/^[0-9]+$/.test(user.username)) {
      riskScore += 10;
      signals.push("Numbers-only username");
    }

    riskScore = Math.min(riskScore, 100);

    // -----------------------------
    // RISK LEVEL
    // -----------------------------

    let riskLevel = "LOW";
    let riskEmoji = "🟢";
    let riskMessage = "No strong alt-account signals detected.";
    let warning = "";

    if (riskScore >= 70) {
      riskLevel = "HIGH";
      riskEmoji = "🔴";
      warning = "⚠️ POSSIBLE ALT ACCOUNT";
      riskMessage = "Multiple account-risk signals were detected.";
    } else if (riskScore >= 40) {
      riskLevel = "MEDIUM";
      riskEmoji = "🟡";
      warning = "⚠️ UNUSUAL ACCOUNT";
      riskMessage = "Some account-risk signals were detected.";
    }

    res.send(`
<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Verification Complete</title>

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
      padding: 25px;
    }

    .check {
      width: 100px;
      height: 100px;
      border-radius: 50%;
      background: #20c77a;
      display: flex;
      justify-content: center;
      align-items: center;
      font-size: 48px;
      margin-bottom: 30px;
      box-shadow: 0 0 35px rgba(32, 199, 122, 0.25);
    }

    h1 {
      font-size: 30px;
      margin: 0 0 15px;
    }

    .username {
      font-size: 20px;
      font-weight: bold;
      margin: 8px 0;
    }

    .success {
      color: #20c77a;
      font-size: 18px;
      font-weight: bold;
      margin-top: 25px;
    }

    .warning {
      color: #ff4d4d;
      font-size: 20px;
      font-weight: bold;
      margin-top: 25px;
    }

    .risk {
      margin-top: 12px;
      font-size: 18px;
      font-weight: bold;
    }

    .sub {
      color: #999;
      font-size: 15px;
      margin-top: 8px;
      max-width: 350px;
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

    <div class="check">✓</div>

    <h1>You're in!</h1>

    <div class="username">
      ${username}
    </div>

    <div class="success">
      Verification successful
    </div>

    ${warning ? `<div class="warning">${warning}</div>` : ""}

    <div class="risk">
      ${riskEmoji} Account risk: ${riskLevel}
    </div>

    <div class="sub">
      Risk score: ${riskScore}/100
    </div>

    <div class="sub">
      Account age: ${accountAgeDays} days
    </div>

    <div class="sub">
      ${riskMessage}
    </div>

    <footer>
      Natures Community
    </footer>

  </div>
</body>
</html>
    `);

  } catch (error) {
    console.error("Callback error:", error);
    res.status(500).send("Verification failed.");
  }
});

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
