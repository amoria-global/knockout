/**
 * The same picture, light. The server draws a wish card as a PNG of half a megabyte; through our own picture maker it is 30 KB and looks the
 * same. Only for pictures of our own backend, and only for addresses that carry no secret.
 */
export const thin = (url: string, w: 256 | 384 | 640 | 828 | 1080) => (/^https:\/\/backend\.connekyt\.com\//i.test(url) ? `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75` : url);
