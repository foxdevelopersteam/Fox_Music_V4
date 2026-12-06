# Fox Music 🦊 (v2: real accounts + real catalogue)

- **Accounts**: username + password only. Stored server-side (Netlify Blobs), so login works from any device.
- **Library** (liked songs, playlists): saved to the account on the server.
- **Music**: Jamendo API (free, legally streamable, all genres) proxied through a Netlify Function.

## Structure
- index.html, css/style.css, js/{auth,player,app}.js, assets/
- netlify/functions/auth.js     – register / login (scrypt hashing, signed token)
- netlify/functions/library.js  – per-user liked songs & playlists
- netlify/functions/music.js    – Jamendo proxy (genre browse + search)
- netlify/functions/lib/util.js – token helpers

## Setup
1. Free Jamendo key: https://devportal.jamendo.com  → create an app → copy the Client ID.
2. Push this folder to a GitHub repo.
3. Netlify → Add new site → Import from Git. No build command. Publish directory: `.`
4. Site settings → Environment variables:
   - JAMENDO_CLIENT_ID = (your client id)
   - JWT_SECRET = (any long random string, 32+ chars)
5. Deploy. (Drag-and-drop deploys do NOT bundle functions with npm packages. Use Git or `netlify deploy --prod`.)

## Local test
npm i -g netlify-cli && npm install && netlify dev   (put the two env vars in a `.env` file)
