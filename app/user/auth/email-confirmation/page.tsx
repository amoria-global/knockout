import { redirect } from 'next/navigation';

/** A drawing of an email with a made-up code stood here. Nothing led to it. */
export default function Page() { redirect('/user/auth/login'); }
