import { HubPage, hubMetadata } from './server';

export const metadata = hubMetadata('en');
export default function Page() { return <HubPage locale="en" />; }
