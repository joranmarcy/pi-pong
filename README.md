# pi-pong

Touchscreen-friendly ping pong scorekeeper web app intended to run on a Raspberry Pi.

## Prerequisites (Raspberry Pi / Debian-based)
Install Node.js + npm:

- `sudo apt update`
- `sudo apt install -y nodejs npm`

## Run
1. Install dependencies:
   - `npm install`
2. Start the server:
   - `npm start`
3. Open on the Pi (or another device on the LAN):
   - `http://<pi-ip>:3000`

## Features
- Two-player scoring with large touchscreen buttons
- Tracks who is serving
- Swap sides
- Reset match
- Persists state in the browser (localStorage)
