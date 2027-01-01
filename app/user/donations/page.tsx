import GivePage, { giveMetadata } from '../../give/server';

export const metadata = giveMetadata('en');
export default function Page() { return <GivePage locale="en" />; }
