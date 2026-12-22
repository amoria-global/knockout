import { fetchDirectoryFacts } from '@/lib/seo/seo';
import { llmsText } from '@/lib/seo/facts';

export const dynamic = 'force-dynamic';

export async function GET() {
  return new Response(llmsText(await fetchDirectoryFacts()), {
    headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, max-age=3600' },
  });
}
