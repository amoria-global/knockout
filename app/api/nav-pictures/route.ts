import { NextResponse } from 'next/server';
import { navPictures } from '@/lib/nav/navPictures';

// Made once and refreshed in the background every ten minutes, like the home page. Every page's navbar reads it.
export const revalidate = 600;
export async function GET() {
  return NextResponse.json(await navPictures());
}
