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
        body {
          margin: 0;
          background: #0d0d0f;
          color: white;
          font-family: Arial, sans-serif;
          text-align: center;
        }

        .container {
          min-height: 100vh;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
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
          margin-bottom: 35px;
        }

        h1 {
          font-size: 28px;
          margin: 10px 0;
        }

        p {
          color: #aaa;
          font-size: 17px;
        }

        .verify {
          margin-top: 35px;
          background: #5865F2;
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

        <p>Verify your Discord account to access<br>Natures Community.</p>

        <a
