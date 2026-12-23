# Clubroom

[Enter Clubroom](https://c05cda.github.io/clubroom/) with headphones and a current browser supporting WebGL 2, Web Audio, WebAssembly and WebRTC.

## Throw a party

1. Play the demo or load a local track for a solo sound check. The DJ deck loops the track. Only share music you have permission to stream.
2. Select **Host party**, enter your display name and start hosting. Copy the invitation and share privately. Everyone with the link can join while the DJ stays connected. Keep the DJ tab in the foreground.
3. Guests open the invite, choose a name and select **Join & listen**. Drag to turn, use WASD or the touch pad to walk, hold Shift to sprint or tap the map. Toggle Dance to raise your arms and move to the music on other people's screens. The floor count excludes NPCs.
4. Open **Floor** as DJ and select **Give lights** beside a guest. Reclaim control with **Take lights**. Control returns automatically if they disconnect. Lighting style and fog mode are shared. Strobe consent and reduced motion are local. Flashing lights may trigger seizures.
5. The DJ controls the NPC slider. Your volume, head profile, EQ and listening position affect only your own mix. Leave from Floor to reset the session. Leaving as DJ ends it for everyone.

## How it works

The site is static. PeerJS Cloud coordinates introductions and Google STUN helps browsers discover routes. WebRTC connects each guest directly to the DJ. The DJ sends an Opus stream before local effects. Each listener applies their own directional filters, speaker and subwoofer models, reflections and reverb. The soundtrack and avatar poses are live. Lighting uses the DJ's cue timing and local audio analysis. Latency, random effects and playback timing vary between devices.

This is a small, ephemeral room for trusted friends, limited to a DJ and seven guests. There is no account system or permanent room. The DJ uploads a separate stream per guest. Invite links are bearer links. Peers can learn network addresses and recipients can record audio. The app does not upload tracks to GitHub or the signaling service. Camera tracking is optional and local. See [credits](acoustics/NOTICE.md).

There is no TURN relay included. Some NATs, corporate networks and VPNs prevent a direct connection. Try another network if the connection times out. For more reliable use provide short-lived TURN credentials via a backend. Larger events should use a media forwarding server. A deployment can set window.clubSignal before party.js to override PeerJS host, port, secure, path and config. Do not put long-lived relay secrets in static files.

## Development

Run `npm ci`, `npm run build`, `node test.mjs`, then `python -m http.server 8080`. Use localhost or HTTPS. Generated room.js and engine.wasm are committed for direct Pages deployment. The vendored PeerJS browser bundle is from peerjs 1.5.5 under the MIT license. Spatial rendering and club art are adapted from [Soundroom](https://github.com/C05CDA/soundroom).
