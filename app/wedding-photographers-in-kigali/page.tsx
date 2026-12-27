import KigaliPage, { kigaliMetadata } from './KigaliPage';

export const revalidate = 600;
export const generateMetadata = () => kigaliMetadata('en');
export default function Page() { return <KigaliPage locale="en" />; }
