import { notFound } from 'next/navigation';
import { TOPICS, type Topic } from '@/lib/help/paths';
import { HelpTopic, topicMetadata } from '../../../help/server';

type Params = { params: Promise<{ topic: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => TOPICS.map((topic) => ({ topic }));
export const generateMetadata = async ({ params }: Params) => topicMetadata((await params).topic as Topic, 'en');
export default async function Page({ params }: Params) { const { topic } = await params; if (!TOPICS.includes(topic as Topic)) notFound(); return <HelpTopic topic={topic as Topic} locale="en" />; }
