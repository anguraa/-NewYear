import {
  BluffOutcomeItem,
  BreakableOrnament,
  FriendOrnament,
  GiftHotspot,
  PrizeItem,
  RoomGalleryItem,
} from '../types/holiday';

export const TARGET_QR_URL =
  'https://new-year-two-coral.vercel.app/';

export const ROOM_PHOTOS = {
  mainTree: './assets/room/room-tree.jpeg',
  altRoom1: './assets/room/room-1.jpg',
  altRoom2: './assets/room/room-2.jpg',
};

export const LOCATION_DIRECTION_GIF = './assets/location/direction.gif';

export const EXACT_COPY = {
  singleOpenLock:
    'თქვენ უკვე გამოიყენეთ თქვენი ერთჯერადი გახსნის უფლება ამ ტელეფონიდან',
  confirmStep1: 'ჰა, დარწმუნებული ხარ რომ ამ საჩუქრის გახსნა გინდა?',
  confirmStep2: 'კარგად დაფიქრდი, მხოლოდ ერთი შანსი გაქვს',
  winDelivery:
    'საჩუქრის ასაღებად ეწვით ქეთევან (ნათლობის სახელი ირმა) ხუციშვილს',
  locationDotSeparated:
    'მისამართი: შებრძანდით ოთახში, გაიარეთ დერეფანი, ეწვიეთ ირმას',
  loss1:
    'სამწუხაროდ ვერაფერი მოიგე, მაგრამ არ იდარდო წინ 18 რეგისტრაცია გელოდება🥰',
  prankInitial: 'გილოცავ შენ მოგიგე ერთი შეწყვეტა',
  prankReveal: 'არა, არა, შეწყვეტას ვერ გავიმეტებთ — ყველა საჩუქარზე ძვირფასია',
  loss2:
    'სამწუხაროდ ვერაფერი მოიგე, კი ყველა გათამაშება ერთმანეთს ჰგავს, ვინ რას მოგაგებინებს',
  loss3:
    'ბოდიში, ვერაფერი მოიგე მარა შეგიძლია ჩვენი ნაძვის ხე დააბზრიალო',
  posterText:
    'დაასკანერეთ ამჯერად მართლა მოიგებთ თან ისიამოვნეთ ჩვენი ორიგინალური ნაძვისხით',
};

// Separate prizes with tiered drop weights:
// Cheaper snacks have higher probability; pricier treats (Roshen, Bounty) have lower chance!
export const INITIAL_PRIZES: PrizeItem[] = [
  {
    id: 'prize-chkhirebi',
    name: 'ჩხირები',
    images: ['./assets/prizes/chkhirebi.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 28,
  },
  {
    id: 'prize-tofita-cherry',
    name: 'ტოფიტა (ალუბალი)',
    images: ['./assets/prizes/tofita.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 14,
  },
  {
    id: 'prize-tofita-orange',
    name: 'ტოფიტა (ფორთოხალი)',
    images: ['./assets/prizes/tofitaa.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 14,
  },
  {
    id: 'prize-peanut',
    name: 'მარილიანი მიწისთხილი',
    images: ['./assets/prizes/peanut.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 18,
  },
  {
    id: 'prize-coffee',
    name: 'ყავა',
    images: ['./assets/prizes/coffee.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 13,
  },
  {
    id: 'prize-roshen',
    name: 'როშენი',
    images: ['./assets/prizes/roshen.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 10,
  },
  {
    id: 'prize-bounty',
    name: 'ბაუნტი',
    images: ['./assets/prizes/bounty.png'],
    totalStock: 2,
    wonCount: 0,
    weight: 7,
  },
];

// Unlimited rotating bluff / joke / prank outcomes (editable in Admin Panel!)
// Expanded to 8 varied Georgian messages so consecutive friends never get the same text back-to-back!
export const INITIAL_BLUFF_OUTCOMES: BluffOutcomeItem[] = [
  {
    id: 'bluff-prank-shetskveta',
    headline: 'სიურპრიზი... 👀',
    message: EXACT_COPY.prankInitial,
    revealButtonText: 'ნახე განაცხადის ნომერი',
    revealText: EXACT_COPY.prankReveal,
  },
  {
    id: 'bluff-loss-18reg',
    headline: 'ამჯერად არ გაგიმართლა ✨',
    message: EXACT_COPY.loss1,
  },
  {
    id: 'bluff-loss-raffle',
    headline: 'ეჰ, გათამაშებები... 😅',
    message: EXACT_COPY.loss2,
  },
  {
    id: 'bluff-loss-spin',
    headline: 'სამაგიეროდ ნაძვის ხე გვაქვს! 🎄',
    message: EXACT_COPY.loss3,
    allowTreeSpinAction: true,
  },
  {
    id: 'bluff-loss-coffee-dream',
    headline: 'თითქმის მოიგე! ☕',
    message: 'ბეწვზე აცდი პრიზს — სამაგიეროდ თბილი განწყობა და ბედნიერი ახალი წელი გერგო 🎄✨',
  },
  {
    id: 'bluff-loss-santa-busy',
    headline: 'თოვლის ბაბუა დაკავებულია 🎅',
    message: 'თოვლის ბაბუამ თქვა — ამ ყუთში მხოლოდ ღიმილი და კარგი კარმა ჩავდეო 🥰',
  },
  {
    id: 'bluff-loss-next-year',
    headline: 'ახალი წლის სურვილი 🌟',
    message: 'პრიზი სხვა ყუთში დაიმალა, მაგრამ 2027 წელი ყველა სურვილს აგისრულებს! 🥂',
    allowTreeSpinAction: true,
  },
  {
    id: 'bluff-loss-secret-smile',
    headline: 'საიდუმლო ბარათი 💌',
    message: 'გილოცავ! მოიგე ჩვენი ოთახის ყველაზე თბილი მოკითხვა და დაუსრულებელი პოზიტივი ❄️✨',
  },
];

// Photos & Videos from D:\qr\yvelaferi hung in gilded frames on the 3D cozy room walls!
export const ROOM_GALLERY_ITEMS: RoomGalleryItem[] = [
  { id: 'gal-vid-1', type: 'video', src: './assets/gallery/video-1.mp4', title: 'საახალწლო ვიდეო #1' },
  { id: 'gal-vid-2', type: 'video', src: './assets/gallery/video-2.mp4', title: 'საახალწლო ვიდეო #2' },
  { id: 'gal-vid-3', type: 'video', src: './assets/gallery/video-3.mp4', title: 'საახალწლო ვიდეო #3' },
  { id: 'gal-pic-1', type: 'image', src: './assets/gallery/photo-1.jpg', title: 'მოგონება #1' },
  { id: 'gal-pic-2', type: 'image', src: './assets/gallery/photo-2.jpg', title: 'მოგონება #2' },
  { id: 'gal-pic-3', type: 'image', src: './assets/gallery/photo-3.jpg', title: 'მოგონება #3' },
  { id: 'gal-pic-4', type: 'image', src: './assets/gallery/photo-4.jpg', title: 'მოგონება #4' },
  { id: 'gal-pic-5', type: 'image', src: './assets/gallery/photo-5.jpg', title: 'მოგონება #5' },
  { id: 'gal-pic-6', type: 'image', src: './assets/gallery/photo-6.jpg', title: 'მოგონება #6' },
  { id: 'gal-pic-7', type: 'image', src: './assets/gallery/photo-7.jpg', title: 'მოგონება #7' },
  { id: 'gal-pic-8', type: 'image', src: './assets/gallery/photo-8.jpg', title: 'მოგონება #8' },
];

// 11 Friend Photo Baubles distributed in 3D conical spiral around the Christmas tree!
// Photo #11 moved to #1 as requested!
export const FRIEND_ORNAMENTS: FriendOrnament[] = [
  { id: 'fr-1', index: 1, label: 'მოგონება #1', image: './assets/friends/friend-11.jpg', y: 31.5, radius: 4.5, angle: 0.0, baubleColor: '#D4AF37', size: 32 },
  { id: 'fr-2', index: 2, label: 'მოგონება #2', image: './assets/friends/friend-1.jpg', y: 38.0, radius: 6.2, angle: 1.05, baubleColor: '#B91C1C', size: 33 },
  { id: 'fr-3', index: 3, label: 'მოგონება #3', image: './assets/friends/friend-2.jpg', y: 40.5, radius: 7.0, angle: -1.1, baubleColor: '#D4AF37', size: 33 },
  { id: 'fr-4', index: 4, label: 'მოგონება #4', image: './assets/friends/friend-3.jpg', y: 47.0, radius: 8.6, angle: 0.35, baubleColor: '#991B1B', size: 34 },
  { id: 'fr-5', index: 5, label: 'მოგონება #5', image: './assets/friends/friend-4.jpg', y: 49.5, radius: 9.2, angle: 2.35, baubleColor: '#C59B27', size: 34 },
  { id: 'fr-6', index: 6, label: 'მოგონება #6', image: './assets/friends/friend-5.jpg', y: 52.0, radius: 9.8, angle: -2.25, baubleColor: '#B91C1C', size: 35 },
  { id: 'fr-7', index: 7, label: 'მოგონება #7', image: './assets/friends/friend-6.jpg', y: 57.5, radius: 11.2, angle: -0.65, baubleColor: '#D4AF37', size: 36 },
  { id: 'fr-8', index: 8, label: 'მოგონება #8', image: './assets/friends/friend-7.jpg', y: 59.5, radius: 11.6, angle: 1.45, baubleColor: '#991B1B', size: 36 },
  { id: 'fr-9', index: 9, label: 'მოგონება #9', image: './assets/friends/friend-8.jpg', y: 64.5, radius: 12.6, angle: 3.1, baubleColor: '#C59B27', size: 36 },
  { id: 'fr-10', index: 10, label: 'მოგონება #10', image: './assets/friends/friend-9.jpg', y: 67.5, radius: 13.0, angle: 0.55, baubleColor: '#B91C1C', size: 37 },
  { id: 'fr-11', index: 11, label: 'მოგონება #11', image: './assets/friends/friend-10.jpg', y: 69.5, radius: 13.2, angle: -1.4, baubleColor: '#D4AF37', size: 37 },
];

// 6 Breakable Non-Photo Glossy Ornaments orbiting in 3D with the tree (3 taps -> cracks -> drop & shatter locally!)
export const BREAKABLE_ORNAMENTS: BreakableOrnament[] = [
  { id: 'brk-1', y: 35.0, radius: 5.5, angle: 2.2, color: '#D92638', accent: '#FFD166', size: 26 },
  { id: 'brk-2', y: 44.0, radius: 7.8, angle: -0.45, color: '#E9B949', accent: '#FFF3C4', size: 28 },
  { id: 'brk-3', y: 45.5, radius: 8.2, angle: 1.65, color: '#C81D25', accent: '#FFB4A2', size: 27 },
  { id: 'brk-4', y: 55.0, radius: 10.6, angle: 0.85, color: '#F4A261', accent: '#FFF1D0', size: 29 },
  { id: 'brk-5', y: 62.5, radius: 12.2, angle: -1.9, color: '#D92638', accent: '#FFE5EC', size: 30 },
  { id: 'brk-6', y: 66.0, radius: 12.8, angle: -0.15, color: '#E9B949', accent: '#FFF8DC', size: 30 },
];

// 7 Completely Invisible Gift Box Hit-Zones aligned directly over the real gifts under the tree
export const GIFT_HOTSPOTS: GiftHotspot[] = [
  { id: 'gift-1', label: 'ოქროსფერი საჩუქარი', x: 35.8, y: 85.0, width: 7.2, height: 10.5, boxColor: '#F3E5AB', ribbonColor: '#C81D25' },
  { id: 'gift-2', label: 'წითელი ყუთი', x: 41.8, y: 88.2, width: 7.5, height: 8.8, boxColor: '#C81D25', ribbonColor: '#F4C430' },
  { id: 'gift-3', label: 'პატარა წითელი საჩუქარი', x: 47.4, y: 89.2, width: 5.2, height: 8.0, boxColor: '#D62828', ribbonColor: '#FDE68A' },
  { id: 'gift-4', label: 'თეთრი ბაფთიანი ყუთი', x: 53.5, y: 87.2, width: 7.5, height: 9.8, boxColor: '#F8F4EC', ribbonColor: '#C81D25' },
  { id: 'gift-5', label: 'მწვანე საახალწლო ყუთი', x: 59.5, y: 84.8, width: 7.8, height: 10.8, boxColor: '#1B5E20', ribbonColor: '#E63946' },
  { id: 'gift-6', label: 'დიდი წითელი ყუთი', x: 63.4, y: 79.8, width: 7.2, height: 11.2, boxColor: '#B91C1C', ribbonColor: '#FBBF24' },
  { id: 'gift-7', label: 'საიდუმლო ყუთი', x: 46.2, y: 83.2, width: 7.2, height: 7.5, boxColor: '#C29B61', ribbonColor: '#991B1B' },
];
