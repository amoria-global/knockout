/**
 * The livestream guide shown to hosts when they set up a stream (dashboard, and the OBS sheet in the app).
 * The Help Center repeats it so people can read it before they go live. Keep it in step with the app:
 * connekt-mobile/src/content/liveGuide.ts holds the same OBS steps and output rows.
 */
export const BROWSER_STEPS: string[] = [
  'Open your event in the dashboard and generate your stream credentials.',
  'Choose Browser Camera to stream straight from this device.',
  'Click Start Camera and allow the camera and microphone.',
  'A live preview appears. Test your picture and sound before going live.',
  'When you are ready, click Go Live to broadcast to your audience.',
];

export const OBS_STEPS: string[] = [
  'Choose OBS / Software for a dedicated encoder and copy your WHIP URL.',
  'In OBS Studio open Settings, then Stream.',
  'Set Service to "WHIP".',
  'Paste the WHIP URL into Server.',
  'Leave Bearer Token empty (the URL is self-authenticating).',
  'Click Apply, then Start Streaming in OBS.',
  'Once the preview shows, click Go Live to broadcast.',
];

export const QUALITY_ROWS: Array<{ speed: string; bitrate: string; res: string }> = [
  { speed: '5 to 10 Mbps', bitrate: '1500 Kbps', res: '854×480' },
  { speed: '10 to 25 Mbps', bitrate: '2500 Kbps', res: '1280×720' },
  { speed: '25 to 50 Mbps', bitrate: '4000 Kbps', res: '1280×720' },
  { speed: '50+ Mbps', bitrate: '6000 Kbps', res: '1920×1080' },
];

export const LIVE_TIPS: string[] = [
  'Use a stable connection: Wi-Fi or a strong mobile signal.',
  'Plug the device in for long events and turn off notifications that could interrupt the camera.',
  'Keep your stream address private. Use Reset stream if you think it leaked.',
  'An ended stream cannot be restarted. Create a new event for the next session.',
];

export const LIVE_PROBLEMS: Array<{ problem: string; fixes: string }> = [
  { problem: 'The stream will not start', fixes: 'Check the camera and microphone permissions, and that you are the person allowed to stream this event.' },
  { problem: 'OBS shows connected but viewers see nothing', fixes: 'Click Go Live after the encoder connects. Check that Service is WHIP and Bearer Token is empty.' },
  { problem: 'The stream keeps dropping or freezing', fixes: 'Move closer to the router or use a stronger signal, then lower the bitrate to the row that matches your upload speed.' },
];
