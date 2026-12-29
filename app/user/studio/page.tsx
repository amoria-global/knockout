import StudioPage from '../../join/StudioPage';
import { staticPageMetadata } from '@/lib/seo/seo';

export const metadata = staticPageMetadata({ title: 'Your Photographer Profile', description: 'Make or finish your photographer profile on Connekyt.', path: '/user/studio', index: false });

export default function Page() { return <StudioPage />; }
