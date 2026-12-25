// Every word in the game lives here. Make it yours: names, memories, inside jokes.
export default {
  title: 'Snowfall',
  subtitle: 'A little village, lit for you',
  begin: 'Step into the snow',
  greet: 'You came. I kept the lanterns warm for you.',
  hello: ['Eight presents are hidden out here. I tried to be clever about it.', 'The snow started the moment you arrived. I am taking that as a sign.', 'No rush tonight. We have the whole village to ourselves.'],
  hug: ['There. Better already.', 'Stay as long as you like. I am not going anywhere.', 'You are the warmest thing in this whole village.'],
  follow: 'Lead the way. I am right behind you.',
  wait: 'I will be right here by the lights.',
  fire: 'Your fingers begin to thaw.',
  bench: 'For a while, there is only snow and firelight.',
  presents: [
    {title: 'For the long evenings', text: 'When a day feels heavy, come back here. The windows will be lit, and I will be on your side of it.'},
    {title: 'For the small things', text: 'Your laugh from another room. The way you tell a story with your hands. I notice. I always notice.'},
    {title: 'For what comes next', text: 'One real evening, planned entirely by me. You choose the food. I will bring the blanket.'},
    {title: 'For the hard days', text: 'You never have to be cheerful for me. Come as you are. I will make the tea.'},
    {title: 'For the quiet', text: 'My favourite silence is the one with you in it.'},
    {title: 'For your cute jokes', text: 'I laugh every time.'},
    {title: 'For the way home', text: 'Wherever we end up, I will leave a light on for you.'},
    {title: 'For no reason at all', text: 'You do not need an occasion. You are the occasion.'}
  ],
  settings: {
    title: 'Settings', back: 'Back', on: 'On', off: 'Off', sounds: 'Village sounds', sky: 'Sky', skies: {night: 'Night', dusk: 'Dusk'},
    graphics: 'Graphics', levels: {auto: 'Auto', low: 'Low', medium: 'Medium', high: 'High'}, presents: 'Presents we found'
  },
  chat: {
    toHer: 'To her', toHim: 'To him', alone: 'Stickers', send: 'Send', placeholder: 'Write something',
    empty: 'Nothing here yet. Send the first one.', nobody: 'Nobody is here to read it yet.',
    icons: ['❤️', '😂', '🥰', '😘', '🥺', '😮', '👋', '🤗', '🔥', '🎁', '☕', '❄️'],
    stickers: {love: 'Love', laugh: 'Laughing', hug: 'Hug', wave: 'Hello', sad: 'Sad', wow: 'Surprised', cold: 'Cold', sleep: 'Sleepy'}
  },
  music: {
    title: 'Our song', hint: 'Paste a YouTube link. It plays for both of us, and the village goes quiet.', play: 'Play', volume: 'Volume', stop: 'Stop the song', bad: 'That does not look like a YouTube link.',
    tap: 'Tap the video once to hear the song.', locked: 'That video only plays on YouTube itself. Try another one.',
    missing: 'That video could not be found.', offline: 'The song could not load. Try again.', heChose: 'He put on a song.', sheChose: 'She put on a song.'
  },
  together: {
    begin: 'Play together', join: 'Step in together', alone: 'Walk alone instead',
    invite: 'Invite her', copied: 'Invite link copied. Send it to her.', copy: 'Copy this link and send it to her:',
    waiting: 'Waiting for him to arrive', lost: 'Finding the village again', moved: 'Playing on another device',
    both: {man: 'She is here with you.', woman: 'He is here with you.'}, here: 'There you are.', sheCame: 'She is here.', heCame: 'He is here.', left: 'The snow will keep your place.',
    busy: 'In a moment.', taken: 'Someone got there first.', sheFound: 'She found', heFound: 'He found',
    hug: ['Warmer than any fire.', 'Stay a little longer.', 'Right here is good.']
  },
  allFound: 'You found them all. Now come here, you.'
}
