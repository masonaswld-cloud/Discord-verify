
const express = require("express");
const crypto = require("crypto");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 3000;

// =====================================
// SECURITY HELPERS
// =====================================

function createState() {
  return crypto.randomBytes(32).toString("hex");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function getCookie(req, name) {
  const cookies = (req.headers.cookie || "").split(";");

  for (const cookie of cookies) {
    const index = cookie.indexOf("=");

    if (index === -1) continue;

    const key = cookie.slice(0, index).trim();
    const value = cookie.slice(index + 1).trim();

    if (key === name) return value;
  }

  return null;
}

// =====================================
// HOME PAGE
// =====================================

app.get("/", (req, res) => {
  res.send(`
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Natures Community Verification</title>
<style>
* { box-sizing: border-box; }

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
  justify-content: center;
  align-items: center;
  font-size: 45px;
  margin-bottom: 30px;
}

h1 { font-size: 28px; }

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
}

footer {
  position: fixed;
  bottom: 20px;
  color: #666;
}
</style>
</head>
<body>
<div class="container">
  <div class="logo">✓</div>
  <h1>Discord Verification</h1>
  <p>Verify your Discord account to access<br>Natures Community.</p>
  <a class="verify" href="/login">Verify with Discord</a>
  <footer>Secured by Natures Community</footer>
</div>
</body>
</html>
  `);
});

// =====================================
// DISCORD LOGIN
// =====================================

app.get("/login", (req, res) => {
  if (
    !process.env.CLIENT_ID ||
    !process.env.CLIENT_SECRET ||
    !process.env.REDIRECT_URI
  ) {
    return res.status(500).send("Discord configuration is missing.");
  }

  const state = createState();

  res.setHeader(
    "Set-Cookie",
    `__Host-oauth_state=${state}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=600`
  );

  const params = new URLSearchParams({
    client_id: process.env.CLIENT_ID,
    response_type: "code",
    redirect_uri: process.env.REDIRECT_URI,
    scope: "identify",
    state
  });

  res.redirect(
    `https://discord.com/oauth2/authorize?${params.toString()}`
  );
});

// =====================================
// DISCORD CALLBACK
// =====================================

app.get("/callback", async (req, res) => {
  try {
    const code = req.query.code;
    const returnedState = req.query.state;
    const savedState = getCookie(req, "__Host-oauth_state");

    res.setHeader(
      "Set-Cookie",
      "__Host-oauth_state=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0"
    );

    if (req.query.error) {
      return res.status(400).send("Discord verification was cancelled.");
    }

    if (!code) {
      return res.status(400).send("Missing Discord authorization code.");
    }

    if (
      typeof returnedState !== "string" ||
      typeof savedState !== "string"
    ) {
      return res.status(403).send("Invalid verification session.");
    }

    const returnedBuffer = Buffer.from(returnedState);
    const savedBuffer = Buffer.from(savedState);

    if (
      returnedBuffer.length !== savedBuffer.length ||
      !crypto.timingSafeEqual(returnedBuffer, savedBuffer)
    ) {
      return res.status(403).send("Invalid verification session.");
    }

    // =====================================
    // DISCORD TOKEN
    // =====================================

    const tokenResponse = await fetch(
      "https://discord.com/api/v10/oauth2/token",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: new URLSearchParams({
          client_id: process.env.CLIENT_ID,
          client_secret: process.env.CLIENT_SECRET,
          grant_type: "authorization_code",
          code,
          redirect_uri: process.env.REDIRECT_URI
        })
      }
    );

    const tokenData = await tokenResponse.json();

    if (!tokenResponse.ok) {
      console.error("Discord token error:", tokenData);
      return res.status(400).send("Discord authorization failed.");
    }

    // =====================================
    // GET DISCORD USER
    // =====================================

    const userResponse = await fetch(
      "https://discord.com/api/v10/users/@me",
      {
        headers: {
          Authorization: `Bearer ${tokenData.access_token}`
        }
      }
    );

    const user = await userResponse.json();

    if (!userResponse.ok || !user.id) {
      return res.status(400).send("Could not retrieve Discord account.");
    }

    const username = user.username;

    // =====================================
    // ACCOUNT AGE
    // =====================================

    const DISCORD_EPOCH = 1420070400000;

    const accountCreatedAt = new Date(
      Number(BigInt(user.id) >> 22n) + DISCORD_EPOCH
    );

    const accountAgeDays = Math.floor(
      (Date.now() - accountCreatedAt.getTime()) / 86400000
    );

    // =====================================
    // RISK ANALYSIS
    // =====================================

    let riskScore = 0;
    const signals = [];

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

    if (username.length <= 3) {
      riskScore += 10;
      signals.push("Very short username");
    }

    if (/^[0-9]+$/.test(username)) {
      riskScore += 10;
      signals.push("Numbers-only username");
    }

    if (!user.avatar) {
      riskScore += 5;
      signals.push("No Discord profile avatar");
    }

    riskScore = Math.min(riskScore, 100);

    // =====================================
    // RISK LEVEL
    // =====================================

    let riskLevel = "LOW";
    let riskEmoji = "🟢";
    let warning = "";

    if (riskScore >= 70) {
      riskLevel = "HIGH";
      riskEmoji = "🔴";
      warning = "POSSIBLE ACCOUNT RISK";
    } else if (riskScore >= 40) {
      riskLevel = "MEDIUM";
      riskEmoji = "🟡";
      warning = "UNUSUAL ACCOUNT";
    }

    // =====================================
    // SAVE TO SUPABASE
    // =====================================

    if (
      process.env.SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
    ) {
      try {
        const databaseResponse = await fetch(
          `${process.env.SUPABASE_URL}/rest/v1/verification_records`,
          {
            method: "POST",
            headers: {
              "apikey": process.env.SUPABASE_SERVICE_ROLE_KEY,
              "Authorization": `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
              "Content-Type": "application/json",
              "Prefer": "return=minimal"
            },
            body: JSON.stringify({
              discord_id: user.id,
              username,
              account_age_days: accountAgeDays,
              risk_score: riskScore,
              risk_level: riskLevel,
              signals
            })
          }
        );

        if (!databaseResponse.ok) {
          console.error(
            "Supabase error:",
            await databaseResponse.text()
          );
        } else {
          console.log("Verification saved to Supabase!");
        }

      } catch (error) {
        console.error("Database error:", error);
      }
    } else {
      console.error("Supabase environment variables are missing.");
    }

    // =====================================
    // BOTGHOST WEBHOOK
    // =====================================

    if (
      process.env.BOTGHOST_WEBHOOK &&
      process.env.BOTGHOST_API_KEY
    ) {
      try {
        const webhookResponse = await fetch(
          process.env.BOTGHOST_WEBHOOK,
          {
            method: "POST",
            headers: {
              Authorization: process.env.BOTGHOST_API_KEY,
              "Content-Type": "application/json"
            },
            body: JSON.stringify({
              variables: [
                {
                  name: "message",
                  variable: "{event_message}",
                  value:
                    `Verified: ${username} | ` +
                    `Discord ID: ${user.id} | ` +
                    `Risk: ${riskLevel} (${riskScore}/100) | ` +
                    `Account age: ${accountAgeDays} days`
                }
              ]
            })
          }
        );

        console.log(
          "BotGhost webhook:",
          webhookResponse.status
        );

      } catch (error) {
        console.error("BotGhost error:", error);
      }
    }

    // =====================================
    // SIGNAL LIST
    // =====================================

    const signalHTML = signals.length === 0
      ? `<div class="signal good">✓ No risk signals detected</div>`
      : signals.map(signal =>
          `<div class="signal">• ${escapeHTML(signal)}</div>`
        ).join("");

    // =====================================
    // VERIFICATION COMPLETE
    // =====================================

    res.send(`
<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Verification Complete</title>
<style>
* { box-sizing: border-box; }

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
  box-shadow: 0 0 35px rgba(32,199,122,.25);
}

h1 { font-size: 30px; }

.username {
  font-size: 20px;
  font-weight: bold;
}

.success {
  color: #20c77a;
  font-size: 18px;
  font-weight: bold;
  margin-top: 25px;
}

.warning {
  color: #ff4d4d;
  margin-top: 20px;
  font-weight: bold;
}

.risk {
  margin-top: 15px;
  font-size: 18px;
}

.sub {
  color: #999;
  font-size: 15px;
  margin-top: 8px;
}

.signals {
  width: 100%;
  max-width: 360px;
  margin-top: 20px;
  text-align: left;
  background: #151519;
  border-radius: 12px;
  padding: 15px;
}

.signal {
  color: #ccc;
  font-size: 14px;
  margin: 7px 0;
}

.good { color: #20c77a; }

.notice {
  color: #777;
  font-size: 12px;
  margin-top: 18px;
  max-width: 350px;
}

footer {
  margin-top: 25px;
  color: #666;
}
</style>
</head>
<body>
<div class="container">

  <div class="check">✓</div>

  <h1>You're in!</h1>

  <div class="username">
    ${escapeHTML(username)}
  </div>

  <div class="success">
    Verification successful
  </div>

  ${warning ? `
    <div class="warning">
      ⚠️ ${warning}
    </div>
  ` : ""}

  <div class="risk">
    ${riskEmoji} Account risk: ${riskLevel}
  </div>

  <div class="sub">
    Risk score: ${riskScore}/100
  </div>

  <div class="sub">
    Account age: ${accountAgeDays} days
  </div>

  <div class="signals">
    <strong>Signals detected: ${signals.length}</strong>
    ${signalHTML}
  </div>

  <div class="notice">
    This score is an account-risk estimate,
    not proof that an account is an alt.
  </div>

  <footer>Natures Community</footer>

</div>
</body>
</html>
    `);

  } catch (error) {
    console.error("Callback error:", error);
    res.status(500).send("Verification failed.");
  }
});

// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
