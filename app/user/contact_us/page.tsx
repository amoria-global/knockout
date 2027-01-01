import ContactPage, { contactMetadata } from '../../contact/server';

export const metadata = contactMetadata('en');
export default function Page() { return <ContactPage locale="en" />; }
