'use client';
import { useContext } from 'react';
import Studio, { type StudioEvent } from '../studio/Studio';
import { LanguageContext } from '../providers/LanguageProvider';

interface VideoMessageRecorderProps {
  onClose: () => void;
  onSend: (videoBlob: Blob) => void;
  /** Longest recording in seconds. */
  maxSeconds?: number;
  /** Ask for the social media agreement (VideoConsentStep) after Send Video is tapped, and send only once it is given. */
  askConsent?: boolean;
  event?: StudioEvent;
  name?: string;
  words?: string;
}

/** The camera for a video wish and for a video message in the live chat: the studio, in the language of the page. */
export default function VideoMessageRecorder(props: VideoMessageRecorderProps) {
  const locale = useContext(LanguageContext)?.locale;
  return <Studio {...props} locale={locale} />;
}
