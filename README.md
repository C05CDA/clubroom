# Clubroom

[Enter Clubroom](https://c05cda.github.io/clubroom/) with headphones and a current browser supporting WebGL 2, Web Audio, WebAssembly and WebRTC.

## Throw a party

1. Play the demo or load a local track for a solo sound check. Each deck loops its track. Only share music you have permission to stream.
2. Select **Host party**, enter your display name and start hosting. Copy the invitation and share privately. Everyone with the link can join while the DJ stays connected. Keep the DJ tab in the foreground.
3. Guests open the invite, choose a name and select **Join & listen**. Drag to turn, use WASD or the touch pad to walk, hold Shift to sprint or tap the map. Toggle Dance to raise your arms and move to the music on other people's screens. The floor count excludes NPCs.
4. Open **Floor** as DJ and select **Give lights** beside a guest. Reclaim control with **Take lights**. Control returns automatically if they disconnect. Lighting style and fog mode are shared. Strobe consent and reduced motion are local. Flashing lights may trigger seizures.
5. The DJ controls the NPC slider. Your volume, head profile, EQ and listening position affect only your own mix. Leave from Floor to reset the session. Leaving as DJ ends it for everyone.

## Explore

Press **F** for fullscreen or **M** for the game menu. The host can switch everyone between Pulse, Relay, Arches, Afterglow, Nightmart and Tunnel without interrupting playback. In Relay, turn around and head past the bar toward the exit to find the washroom. The menu also has position shortcuts. Use **Moves** or keys 1–3 to dance and 4–7 for reactions.

Relay is an original simulation. Its directional sound follows the openings between rooms, with frequency-dependent attenuation and a longer local decay in the tiled washroom. These parameters are estimates. Every listener renders their own position from the same stereo mix.

### On the floor

- Switch views with **V**. Third person follows your avatar and moves in near walls. Your ears stay at player height. Open **M → Edit character** for a live preview and a look saved in this browser.
- Approach a counter and press **E** or tap **Order**. Choose a complimentary drink and stay nearby until the bartender serves it. Use **G** to sip. Each cup has four sips.
- Press **E** near an available bench or sofa to sit. Press **E** again or start walking to stand. Outfits, drinks and seating are shared with guests.
- The menu lets you turn off bass-driven camera vibration or direct sound shading independently. The latter estimates high-frequency loss per main speaker behind pillars, trees and stocked shelves. The original reflected sound and doorway routes stay active.

### Tunnel

Select **06 / Tunnel** for a rave beneath a railway viaduct. The last arch opens onto a fenced yard with a mobile bar and flight cases. Choose **Rail yard** in the position menu to look up at passing trains. The vault has a longer estimated decay, with reflections fading toward the yard and no rear-wall reflection.

### Nightmart

Select **05 / Nightmart** for a supermarket rave. The express checkout faces the dance floor. Walk past the chilled cases and stocked aisles to the juice counter on the left or benches on the right. The tiled store uses a shorter estimated decay than Pulse.

### Afterglow

A small outdoor trance party in a pine clearing. Follow the lanterns from the stage to the forest bar, fire circle and campsite. The woodland and ridges extend beyond the walkable festival grounds. The host can select **04 / Afterglow** in the game menu. Use the same lighting controls and DJ booth as in the other venues.

The simulated outdoor PA uses distance-dependent spreading, directional high-frequency loss, a soft-ground reflection and faint delayed returns from the mapped tree trunks. The renderer disables indoor room modes, ceiling and wall reflections. These settings are estimates for an original venue.

### Arches

The ground floor adapts [Ministry Venues’ published London plan](https://ministryvenues.com/wp-content/uploads/2026/04/Floor_Plans_MoS_2026.pdf), page 3, Box option 1. Walk through either rear exit of The Box into The 103. Follow the cyan tunnel to the courtyard or explore the bar, WC and lounge. One shared DJ mix carries through the doorways. The tunnel attenuates treble and the outdoor space has less reverberation.

Eight additional speakers carry the same stereo mix. Four cover [The 103](https://ministryvenues.com/venues/ministry-of-sound/the-103/), two serve the [lounge](https://ministryvenues.com/venues/ministry-of-sound/the-lounge/) and two play quietly beside the [courtyard bar](https://ministryvenues.com/venues/ministry-of-sound/the-courtyard/). The counts, aiming and levels are design choices for Arches. The cabinets, map indicators and binaural paths share one layout. Distance, direction and early reflections affect each path. The courtyard omits ceiling reflections, and the tunnel and washroom receive filtered spill through their openings.

This is an unofficial interpretation with simplified angles, estimated dimensions, original fixtures and simulated acoustics. It omits the upper level and service spaces.

## Watch the DJ

In all venues, walk up either cyan staircase beside the subwoofers, turn behind the mixer and drag to look down. You can move freely and watch the live controls. Walk back down the stairs to leave.


Guests can select **Watch DJ** to join the platform. Choose **All** for the whole setup, **A**, **Mixer** or **B** for a close-up, or **Crowd** to look out over the floor. Drag to look around. **Exit booth** returns you to your previous spot in the same club.

Guests see both decks’ playback, BPM, progress, tempo, EQ, channel levels, cue presses, sync and crossfader movement, including changes made via MIDI. The camera controls are local. Private headphone audio stays with the DJ.

## Mix from the booth

Press **Sync** on the incoming deck to follow the other deck's tempo and nearest beat. Start playback to engage a paused follower. A lit Sync button indicates the follower. Sync works best with steady tempos and does not align song sections. Manual tempo, grid or seek edits release sync. **×2** and **÷2** reinterpret the grid without changing playback speed. Pause on a kick and press **Beat here** to reset beat one. The amber line marks the playhead and the millisecond readout shows the nearest beat difference.


Open **DJ booth** to face the crowd. Guests see your avatar behind the decks. You can practice solo before hosting. Returning to the floor keeps both decks running, switches your headphones back to the room, and shows the louder channel in the player. The floor play button pauses or resumes the mix.

- Load tracks on A and B. The crossfader starts on A. Press Play on B while faded fully to A, then **Phones** on B for a private pre-fader preview. Phones switches local monitoring only. A deck with an open fader is still audible to guests.
- **Set** stores the current cue point. **Cue** pauses and returns to it. Click a waveform to seek. **Match** matches the other deck's estimated tempo within ±20%. It changes pitch and does not phase-lock the beats. Nudge by 25 ms using the minus and plus buttons. Check alignment by ear.
- Use channel EQ and level, then move the equal-power crossfader to bring the track in. Double-click a channel slider to reset it. Output controls your local volume. Guest volume, headphone correction and spatial processing stay local.

### Performance controls

- The stacked RGB display uses red for low frequencies, green for mids and blue for highs. Both decks share the same horizontal time scale. Zoom changes the time window. The two track overviews remain seekable.
- **Hot 1–8** stores a position on first press and plays from it on subsequent presses. Use **DEL** then a pad, or Shift-click, to clear. Cues stay with the loaded deck until replacement.
- **Loop** selects a grid-aligned region from ¼ to 32 beats. Tap the active length to exit. Seek or recall a cue to leave the loop.
- **FX** switches echo, reverb, flanger, low-pass or high-pass on the next selected grid division. Use the beat button to cycle timings and Mix to set intensity. Echo delay and flanger rate follow tempo. Tap the effect again to release.

### B2B and DJ handovers

Open **Floor** as host and choose **Give A**, **Give B** or **Give DJ** beside a guest. When the decks are split, the host operates the crossfader. A single DJ with both decks also gets the crossfader. Guests open the DJ booth to use their assigned controls. The host can take back either deck. Disconnecting guests return their controls automatically.

The original host stays online and runs both decks throughout. Ownership changes keep the same playback nodes and audio stream. Guest DJs hear the room stream with network latency. Private Phones monitoring is host-only. A guest can load a paused deck by confirming a direct transfer of the selected audio file to the host (48 MiB maximum). Only send files you have permission to share. Other listeners receive the mixed stream.

### MIDI Learn

In a desktop Web MIDI browser (Chrome or Edge), connect a controller and open MIDI Learn. Choose a target, press Learn, grant permission and move one hardware control. Repeat for each target. Absolute CC and 14-bit pitch bend map to faders and knobs. Note-on messages map to buttons. Mappings persist in this browser until unmapped or site data is cleared. Use Connect MIDI if permission is needed again. SysEx, proprietary HID, scratch wheels and LED feedback are unsupported. A controller needs to expose compatible MIDI messages to the browser. Physical hardware compatibility has not been verified.

**Add DDJ-400 / FLX4 preset** fills unused bindings only. Select **Connect MIDI** to activate the input. This experimental input preset covers transport, headphone cue, sync, channel faders, tempo, EQ, crossfader and hot cue / beat loop pads in standard MIDI mode. It uses the coarse 7-bit messages for dual-byte controls. Message numbers were checked against the public [DDJ-400](https://github.com/mixxxdj/mixxx/blob/main/res/controllers/Pioneer-DDJ-400.midi.xml) and [DDJ-FLX4](https://github.com/mixxxdj/mixxx/blob/main/res/controllers/Pioneer-DDJ-FLX4.midi.xml) mappings.

### Lighting desk

Choose **Live show** or **Live show + fog** and open **LX desk** while playing music. The DJ can assign a guest from **Floor → Give lights**. Only one person operates the show at a time.

- Launch scenes with **1–8** instantly, on the next beat or on the next four-beat bar. A dashed border marks a queued scene. Timing follows the leading deck's beat grid. Use **Beat here** to correct its downbeat.
- Set movement, palette, speed, beam spread, fade speed and group levels. Drag on **Aim** to steer the heads. **Store** followed by a pad saves a look on this browser. Master blackout and temporary effects stay out of saved looks.
- Hold **White** or **Laser** for an accent. **G** fires fog, **B** toggles blackout and **R** returns to automatic choreography. **Compact** keeps the pads on screen. Keyboard shortcuts work inside the desk.
- **MIDI Learn** maps note buttons and absolute faders to LX controls. White, Laser and Strobe release on note-off. Lighting mappings persist alongside mixer mappings.
- Hold **Strobe** for as long as needed and release to stop. Only automated cues have a 28-second cooldown. The first visit asks about flashes. Change the choice later in the expanded LX desk.
- **Blackout** reveals independent switches for heads, wash, lasers and fog. Leaving blackout clears the switches. Flashing lights may trigger seizures. Each viewer chooses whether to see strobes and blinders on their own device. Reduced motion keeps the show static.

## How it works

The site is static. PeerJS Cloud coordinates introductions and Google and Cloudflare STUN help browsers discover routes. WebRTC connects each guest to the DJ. The DJ sends an Opus stream before local effects. Each listener applies their own directional filters, speaker and subwoofer models, reflections and reverb. The soundtrack and avatar poses are live. The DJ browser generates one lighting timeline, including automatic changes, fog and flash decisions. Guests estimate the host clock from round trips and advance the received fixture phase between updates. Network delay, frame rate and WebRTC audio buffering can still affect perceived timing.

This is a small, ephemeral room for trusted friends, limited to a DJ and seven guests. There is no account system or permanent room. The DJ uploads a separate stream per guest. Invite links are bearer links. Peers can learn network addresses and recipients can record audio. The app does not upload tracks to GitHub or the signaling service. Camera tracking is optional and local. See [credits](acoustics/NOTICE.md).

No TURN service is bundled. Under **Advanced • TURN relay** before hosting or joining, enter temporary TURN credentials and one URL per line from a trusted provider. Include TURN over TLS on TCP port 443 if supported for networks blocking UDP. Browsers can use the relay when direct routes fail. Credentials stay in memory and are excluded from invite links. Some NATs, corporate networks and VPNs prevent a direct connection. Try another network if the connection times out. For more reliable use provide short-lived TURN credentials via a backend. Larger events should use a media forwarding server. A deployment can set window.clubSignal before party.js to override PeerJS host, port, secure, path and config. Do not put long-lived relay secrets in static files.

## Development

Run `npm ci`, `npm run build`, `node test.mjs`, then `python -m http.server 8080`. Use localhost or HTTPS. Generated room.js and engine.wasm are committed for direct Pages deployment. The vendored PeerJS browser bundle is from peerjs 1.5.5 under the MIT license. Spatial rendering and club art are adapted from [Soundroom](https://github.com/C05CDA/soundroom).

### Crowd routines

NPCs share a room clock and follow staggered 80–120 minute schedules. Friends meet twice per cycle, with separate trips to the bar roughly every 40–60 minutes where available. Relay and Arches include one washroom visit per cycle. Pulse has a rear bar and sofas, and Afterglow includes the forest bar and campfire. Routines start in progress.

The host sets the crowd limit. Visitors head to exits and return on staggered schedules. A small subset of dancers react to analyzed drops, with at least 24 seconds between reactions. Nearby people make room for players, so exact positions can differ slightly across clients. Reduced motion freezes the routines.

## Night shift

Open **Menu → Night shift** for shortcuts, or walk to a station and press **E** or tap the nearby action. Closing the panel keeps your shift active. Select **End shift** or walk away to let the regular staff resume. Solo players, hosts and guests use the same controls.

- **Bar** — choose **Work the bar**. Add ingredients in the displayed order and serve within 30 seconds. A correct drink earns 3 points, or 5 in the first 15 seconds. Players can order from the regular menu while someone works. Stay at the counter for delivery. Each counter supports one player bartender.
- **Entrance** — choose **Work the door**. Compare the ID and ticket names, venue code, scan status and VIP list. Admit valid guests while there is space. Correct decisions earn 3 points. The four extra NPC guest spots each last one minute. Door decisions never restrict invited players.
- **Mika** — talk to Mika by the entrance to accept a random favor. Recover the glowing phone, deliver a cable to Sol, or bring spring water. Return to Mika for 10 points. Tap the objective to see shortcuts or abandon a favor.

The host resolves actions, timers and station ownership. Favors belong to individual players. Changing venue clears active shifts, orders and favors. Points last for the current session. Run `node activities.test.mjs` to check the activity rules.

Nearby crowd members can also approach you with a favor. Each player gets a random 3–7 minute cooldown. A visitor needs a clear path and six seconds of idle time. Choose **Help out** or **Not now**, walk away, or let the invitation expire after 18 seconds. The gold marker identifies your contact. Hand in the favor there or with Mika at the entrance.

## Small talk

Face a nearby NPC and press **T** or tap **Talk**. Pick a reply, ask **What else?** for another topic, or leave with **Later** or by walking away. A turquoise marker identifies your conversation partner. Gold still marks favors.

About 45% of random walk-ups are now casual conversations. They share the existing cooldown with favors and never start a quest. The host reserves the speaker while you talk. Other players see the interaction, while the dialogue panel appears only for you. Turn off **Flirty NPC remarks** in the game menu to skip those lines on your device.
