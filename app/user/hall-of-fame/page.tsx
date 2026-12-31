import HallPage, { hallMetadata } from '../../hall/server';

// /user/gallery and /hall-of-fame lead here, see next.config.ts.
export const metadata = hallMetadata('en');
export default function Page() { return <HallPage locale="en" />; }
