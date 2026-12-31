/** The words of the feature pages. English is the original and its type is the rule for the others. Say only what the platform really does. */
export interface One {
  /** For the search result. */
  title: string; description: string;
  h1: string; go: string;
  steps: [string, string][];
  sides: [string, string][];
  faq: { q: string; a: string }[];
}
export const en = {
  how: 'How it _works_.', who: 'What it does _for you_.', ask: 'Good to _know_.',
  book: {
    title: 'Book Photographers and Videographers Online', description: 'Compare photographers and videographers in Rwanda by their real work, prices and free dates. Book online, sign in the app and pay with Mobile Money or card.',
    h1: 'Book the eye you *trust*.', go: 'Find a creator',
    steps: [['Look at the work', 'Every profile shows the creator’s own photos, packages and starting price.'], ['Send your booking', 'Say what, when and where. The creator answers first, then you both sign the contract online.'], ['Pay in parts', 'You pay with Mobile Money or card. A part stays held until your photos are delivered.']],
    sides: [['For creators', 'Your profile works while you are out shooting. People find you by town, by kind of work and by date, and send a complete request.'], ['For organizers', 'Not sure who to ask? Post your event with its date and budget, and let creators come to you.']],
    faq: [{ q: 'How do I know a photographer is real?', a: 'Our team checks a photographer’s profile and work before it can be booked.' }, { q: 'When does the photographer get the money?', a: 'In parts. The last part is released only when your photos have been delivered.' }, { q: 'Can I book for a wedding, a concert or a company event?', a: 'Yes. Creators say which kinds of work they do, so you can look only at those who do yours.' }],
  },
  live: {
    title: 'Live Event Streaming for Weddings, Concerts and Graduations', description: 'Stream an event live from a phone or a camera. Free, with a ticket or by invitation. Guests watch on a phone, a computer or a TV, chat and send gifts.',
    h1: 'Nobody has to *miss it*.', go: 'See live events',
    steps: [['Decide who may watch', 'Everybody, people with a ticket, or only those you invite.'], ['Go live', 'Use the phone in your hand or a professional camera. You see what your guests see.'], ['Read it all again', 'Messages and video wishes stay with you after the stream has ended.']],
    sides: [['For creators', 'Offer the stream together with your photos and film. It is one more thing a client can book from you.'], ['For organizers', 'Sell tickets to people far away. They pay with Mobile Money or card and see the price before they enter.']],
    faq: [{ q: 'Do guests need an account to watch?', a: 'No. They open the link of the event. If it has a ticket, they pay and watch right away.' }, { q: 'Can we watch on a TV?', a: 'Yes. There is a Connekyt app for Android TV, and a computer or phone can send the picture to a larger screen.' }, { q: 'Can a stream stay private?', a: 'Yes. A private stream opens only with the invitation of its host.' }],
  },
  find: {
    title: 'AI Photo Search: Find Yourself in Event Photos', description: 'Take one selfie and AI face search shows the event photos you appear in. Free, no account needed, and your selfie is deleted after the search.',
    h1: 'One selfie. *All your* photos.', go: 'Find my photos',
    steps: [['Choose the event', 'Search one event, or every published event at once.'], ['Take a selfie', 'Or upload a photo that shows your face clearly.'], ['Keep your favourites', 'Some photos are free, others have a price. You see it before you choose.']],
    sides: [['For creators', 'Guests no longer write to ask for “the one with my aunt”. They find it themselves, and buy it if you sell it.'], ['For guests', 'No scrolling through the whole evening. Only the pictures you are in.']],
    faq: [{ q: 'What happens to my selfie?', a: 'It is compared with the event photos and then deleted. It is not stored.' }, { q: 'Does it cost anything?', a: 'Searching is free. Only a photo that its photographer sells has a price.' }, { q: 'Are private albums searched?', a: 'No. Private events and private albums are never part of this search.' }],
  },
  sell: {
    title: 'Sell Event Photos and Video Clips Online', description: 'Photographers and videographers set a price and sell single photos and short clips. Buyers pay with Mobile Money or card and get the original by email.',
    h1: 'Your archive can *earn*.', go: 'Start selling',
    steps: [['Upload', 'Single photos, short clips, or a whole event album.'], ['Set your price', 'You decide what each one costs. Previews carry a watermark.'], ['Get paid', 'The buyer pays with Mobile Money or card and gets the original. The sale goes to your wallet.']],
    sides: [['For creators', 'Weddings, concerts, streets, portraits. What you have the right to sell can keep selling after the job is done.'], ['For buyers', 'Browse without an account. The original comes to your email, with a licence that says what you may do with it.']],
    faq: [{ q: 'What can I sell?', a: 'Photos and clips that you made and have permission to sell.' }, { q: 'Who sets the price?', a: 'You do, for each photo, clip or album.' }, { q: 'May a buyer use my photo in an advertisement?', a: 'Not with the standard licence. It covers personal use, and paid advertising needs your agreement.' }],
  },
  memory: {
    title: 'Digital Memory Book: Turn Event Photos into a Photobook', description: 'Choose your best event photos and your photographer turns them into a digital memory book with pages that turn. Leather, magazine or framed, in your style.',
    h1: 'Turn the pages of *that day*.', go: 'Make a memory book',
    steps: [['Choose the photos', 'From your event albums, free albums and photos you bought.'], ['Send it to your photographer', 'They put the photos in order and finish the book.'], ['Accept it, or ask for changes', 'Nothing is final until you say so. Then it stays on your shelf.']],
    sides: [['For creators', 'A book is a reason to come back to you. You edit it in the same place where the photos already are.'], ['For families', 'Open it on a phone at the kitchen table. Choose how it looks: leather album, magazine, frames or instant prints.']],
    faq: [{ q: 'How many photos can be in it?', a: 'Your event comes with a number of free photos. You can add more, and you see the price of each before you pay.' }, { q: 'Can I change the look later?', a: 'Yes. You can change from one design to another at any time.' }, { q: 'Whose photos can I use?', a: 'One book holds the photos of one photographer, from albums that are yours to use.' }],
  },
  wishes: {
    title: 'Video Wishes and Cards from Every Guest', description: 'Guests scan a QR code or open a link and leave a card or a video of up to 90 seconds. Wishes appear on the event screen once the host says yes.',
    h1: 'Keep the voices *behind* the photos.', go: 'See the events',
    steps: [['Share the code', 'Print it, put it on the tables, or send the link to those who cannot come.'], ['They leave a wish', 'A designed card, or a video of up to 90 seconds. No account needed.'], ['You say yes', 'Nothing goes up on the screen before the host has approved it.']],
    sides: [['For organizers', 'Wishes can run on the big screen during the event. Afterwards you download the videos and keep them.'], ['For every kind of event', 'At a wedding they are Wishes. At a conference, a concert or a launch they are Moments, in the colours of your own poster.']],
    faq: [{ q: 'Do guests need the app?', a: 'No. The code opens in the browser of any phone.' }, { q: 'Who sees a wish first?', a: 'The host. Only what the host approves is shown to everybody.' }, { q: 'Can I keep the videos?', a: 'Yes. The host can download them.' }],
  },
  events: {
    title: 'Event Management: Host, Sell Tickets and Go Live', description: 'Create an event with its own page, link and QR code. Choose free or ticketed, book your team, collect wishes and stream it live, all from one place.',
    h1: 'From idea to *applause*.', go: 'Plan an event',
    steps: [['Make its page', 'A picture, a name, a day and what kind of event it is.'], ['Bring people in', 'Share the link or the QR code. Free, with a ticket, or by invitation.'], ['Run the day', 'Your team, the live stream and the wishes on the screen are all in the same place.']],
    sides: [['For organizers', 'Book the photographer, sell the tickets and give your guests their photos without changing tools.'], ['For creators', 'Host your own shows. Photographers can create events too, and go live a minute later.']],
    faq: [{ q: 'Is my event public?', a: 'Only if you want it to be. Public events are looked at by our team before they are listed.' }, { q: 'Can I sell tickets?', a: 'Yes, once we have checked your identity. Free events work right away.' }, { q: 'Can I take an event off again?', a: 'Yes. You can hide it, and show it again later. Your photos and wishes stay.' }],
  },
  work: {
    title: 'Creator Workspace: Bookings, Albums, Sales and Payouts', description: 'One workspace for photographers and videographers: bookings, contracts, albums, sales, live streams, teammates and payouts to Mobile Money.',
    h1: 'Less office. *More light*.', go: 'Open my workspace',
    steps: [['Show what you do', 'Your profile, your packages, your prices and the days you are free.'], ['Do the job', 'Answer requests, sign, deliver the album and go live from the same desk.'], ['Take your money out', 'See what is held, what is ready, and send it to Mobile Money.']],
    sides: [['For one person', 'Clients, messages and money in one place, on a computer and in the app.'], ['For a team', 'Invite other photographers to work on an album with you.']],
    faq: [{ q: 'Does it cost anything to join?', a: 'Joining is free. Fees apply when money moves, and the terms say how much.' }, { q: 'Do I need a computer?', a: 'No. The workspace is in the phone app too.' }, { q: 'How do I start?', a: 'Sign up, fill in your profile and your packages, and send them to our team to be checked.' }],
  },
  try: {
    book: { next: 'Meet another', from: 'From', see: 'See the profile', none: 'Our creators are one touch away.' },
    live: { pick: 'Who may watch?', ways: [['Everybody', 'Free entry', 'The link is enough. Share it anywhere.'], ['With a ticket', 'One ticket', 'You set the price. It is paid before the door opens.'], ['By invitation', 'Your name is on the list', 'Only the people you invite can come in.']] },
    find: { pick: 'Whose photos?', guests: ['The dancer', 'The graduate', 'The singer'], line: (n: number) => `${n} photos with this face`, note: 'A sample search. Nothing leaves your browser.' },
    sell: { label: 'Your price', line: 'You decide. The tag changes with it.', real: 'On sale right now' },
    memory: { styles: ['Leather album', 'Magazine', 'Instant prints'], pick: 'Choose a look', next: 'Next page', prev: 'Page before', cover: 'Our day' },
    wishes: { pick: 'What are we celebrating?', kinds: ['Wedding', 'Birthday', 'Conference'], write: 'Write your wish', sample: ['May every morning begin with laughter.', 'Another year of being wonderful.', 'Thank you for two days full of ideas.'], name: 'Your name', who: 'Aline' },
    events: { pick: 'Choose a moment', at: [['Three weeks before', 'The page is up', 'Your guests have the link. The first tickets are sold.'], ['The day before', 'The team is ready', 'Photographer, camera and stage know where to be and when.'], ['On the day', 'On air', 'The stream runs and wishes come up on the screen.'], ['The morning after', 'The photos are here', 'Guests find themselves with a selfie. You read every message again.']] },
  },
};
export type Words = typeof en;
