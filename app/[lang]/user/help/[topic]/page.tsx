import { notFound } from 'next/navigation';
import { TOPICS, type Topic } from '@/lib/help/paths';
import type { Other } from '@/lib/i18n/paths';
import { HelpTopic, topicMetadata } from '../../../../help/server';

type Params = { params: Promise<{ lang: string; topic: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => TOPICS.map((topic) => ({ topic }));
export const generateMetadata = async ({ params }: Params) => { const { lang, topic } = await params; return topicMetadata(topic as Topic, lang as Other); };
export default async function Page({ params }: Params) { const { lang, topic } = await params; if (!TOPICS.includes(topic as Topic)) notFound(); return <HelpTopic topic={topic as Topic} locale={lang as Other} />; }
