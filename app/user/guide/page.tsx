import GuidePage, { guideMetadata } from '../../guide/server';

export const metadata = guideMetadata('en');
export default function Page() { return <GuidePage locale="en" />; }
