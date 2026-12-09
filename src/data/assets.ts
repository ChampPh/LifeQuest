import type {
  AccessoryId,
  AudioPreferences,
  AvatarPoseId,
  BodyTypeId,
  CharacterAppearance,
  CheekStyleId,
  EyebrowStyleId,
  EyeStyleId,
  FaceExpressionId,
  GenderIdentityId,
  HairStyleId,
  MouthStyleId,
  OutfitStyleId,
  PronounId,
  ShoeStyleId,
  ShopItemDefinition,
  WorldAtmosphereSettings,
} from '../types/game';

export const STITCH_IMAGES = {
  heroBgDesktop:
    'https://lh3.googleusercontent.com/aida/ALJJyrAW58qQQxZRWkqZD4XTjxCfjTPzY6c62Z93I6xh6Vm_-wBiLNUZBxkDU9vG8k-LE4BxFyeXLvmbZisAVTAuqClgrRbLKy6DrlU1DyXwWQKf_TbkbL-j_8ny_WospjeWuMTc8RrqpPIhWTaCg_X-m3fIFvcqnKxbhLqEFbYDMxb2WgNV_maT2VN5e6iY7YILamt8vs6fOphoa7kGGyaLyX2qJ2aJJc254SzfuKqmBaGHjppFUI-Y484GQsVYGTc',
  heroBgMobile:
    'https://lh3.googleusercontent.com/aida/ALJJyrDTHip-2Fp4mgz73y0ic2EP8gApdo6cy28-WBEolcPhz9zy2O6kZeR24q0nihe4V1-AGU7kyNxlamZvJgFSlqb9RHhkrCpaOoTx3wC_E-TUjnfDppX98wt_G-baZF8VuhheUgmnmHCaPrWLcNYhnTK07rF2NvH2weImmB1JJ18QByWqrq5PnSnhkD0GnvrePBrGa3MtvzjGB33gL_EgwaeRKopL6wNSWmLXq73RPry0uhEF2LfrfiipCDfB-_nG1w',
  logoEmblem:
    'https://lh3.googleusercontent.com/aida/ALJJyrDgCekUWMPJ6iI6a_tGqegSa_BknSMjBefl0erKO911roumvX0_r3V711mF9htKhaAdm-PQanBi-ix11TvW3fNzaw_ToQTbkKKA_NrXtMLq5oE31MoAUnx18Vifj0ODdI1JnBebLVvZ61k7DLZtKfRie_teCg0-TC5wLWYNom7pBK3u0KekrdODKojsFejTMVuFdElNOO5cXjTQ4kcbeAgD8JMSarE-8ZBWrIJWd9MYwy7ZXoLU51loFTIW6adW',
  explorerFull:
    'https://lh3.googleusercontent.com/aida/ALJJyrBijWxDmtUtJANnbO8wouLelHJ3rju5wFNxQPgPEqP-dJXOu4B6BZ0yDQvdGXm4m-8TKtggrf_zg_o5Cm6ZkBwrU7FT7S2X3Ud1ukGX62Igw8uoFbLfQZSX7vlTth9bg5_f2nptA5ip5ELikA5zC5_eOU4VBg2YjGs3LdsEpiQnlsv-keAy-Vw1fQ07yRkRMRmiapp3apZBaNvOdrLyGWemP2khITh3JN__Dii_UkWkC5IAJnThHg77gEaM8w',
  avatarMint:
    'https://lh3.googleusercontent.com/aida/ALJJyrCMlVFippny5fIwmGM_yDXuMEllSAbCA4QbxTIIfSu1SRzCkT04whR9ojkk7JrOQO_yu6gNOmYzb6FmpWFjKI6LeDUxzMjo0R8nEVXKwW-Gz_mlw28QGoh2RykhhZDAnzcxPtI3Ze138V23Tv0w4qWwyYJ3lsZ2b5xxWafhnSeEfKdV41wprdXTB7hHMY7unCY3-obksddm9NBZD_icXsQefUI9rT4DKMy1D9sy_lttb7WTkg',
  avatarTonkla:
    'https://lh3.googleusercontent.com/aida/ALJJyrDhRI0oQLJVUMu5g-COQiqAL1RACASVMKJBcdDCX2GWt_sCL3j99EVFRaIp5h2fttcUXJgBt5nj8KOtzD2v4IU-H8ekHjupa_KQjg6IkXS5hO66OCnMRD0v72OuGvhIMjbGBPyjXueWJ_eB6Jzk0WaMkKIHfRkulhrHHHNuHjeZoelNDzBsj1rAsq7onxz3J5BFszia0zPTqy8aAYcUfHab6z8EJs69HMGolqPIOQwJhZbjkJBk',
  avatarNamo:
    'https://lh3.googleusercontent.com/aida/ALJJyrBxeetoBjQAmUKf-jrjsBMls96P7x6eiIhmpLO2FkzYKLhpNQFp-9ORHmGfuDaxnXUHHyNHwHO3cDLN_ilgyUyTqbaybCD4RM1KUX4BREO5KDmt1NAT7ev-c3IZzShgoSIyeRQbwFoMoIOOVFjN3NtkXZRBodO-E-LW44Cdxx2rLFKe_QlaDboA35ojLD78x-8_fnKGLFvJO6LMtHLuDOtof-tl4MMFBRe1xdyaXJykGeibMqs',
  npcEmmaPortrait:
    'https://lh3.googleusercontent.com/aida/ALJJyrCx4GWM_9D7Pt1bn4gRdYDv5qSVPIAneCXKUFUYfhkerpFM0s3cokxIyJRISOZlElCfblpg0UgIIABruzMKtvfOxV201mFh40g27ud4fei2-A6r5cYPqiis8MhQHbxhz-L_jfBSVAI9JT2zvtU6udyEKCoNz2SfXtURVmonTiMLZcf_g_vKOHW_lsrrTNYrx45_faaMoYnriuaA8JVt_UxCw0fhszphaMH417UXvfvb6vfMVxvs9WkgJEn8',
  gameplayBg:
    'https://lh3.googleusercontent.com/aida/ALJJyrCNaMI-wlKQ868dZKo_vFO0ZmFCfgM6cNFeWm2qWhfbFRAohQfBY9Wx0XX9XEJUHYXIJuK8zTg0ZSuimGOJd4_y-rPDT4gIA_R_ZMbMgA7WfHWTySeiiWYHv4JAeBTWivHGXq1tYnKosLdVZmC0IY9MNmPcOTDd4KyEb5w4EjcPhnbBwWhOyyrtDw5dxSB49VSRAWqxyn0hTHHo8E6PTtG-p7gvhZ8D6TBVLF17xzikfQ2Ia40UOzsboX2eGQoTF6U',
} as const;

export const COLOR_PALETTE_SWATCHES = [
  { id: 'sky', hex: '#5799D2', labelTh: 'สีน้ำเงินท้องฟ้า', labelEn: 'Sky Blue' },
  { id: 'mint', hex: '#65BEA2', labelTh: 'สีเขียวมิ้นท์', labelEn: 'Mint Green' },
  { id: 'yellow', hex: '#F8C96B', labelTh: 'สีเหลืองทอง', labelEn: 'Reward Gold' },
  { id: 'coral', hex: '#F09B9D', labelTh: 'สีคอรัล', labelEn: 'Soft Coral' },
  { id: 'purple', hex: '#7666B3', labelTh: 'สีม่วงพาสเทล', labelEn: 'Story Purple' },
  { id: 'navy', hex: '#263448', labelTh: 'สีกรมท่าเข้ม', labelEn: 'Dark Navy' },
  { id: 'rose', hex: '#E86A92', labelTh: 'สีชมพูโรส', labelEn: 'Rose Berry' },
  { id: 'cream', hex: '#FFF2DC', labelTh: 'สีครีมอ่อน', labelEn: 'Warm Cream' },
];

export const EYE_COLOR_SWATCHES = [
  { id: 'espresso', hex: '#263448', labelTh: 'น้ำตาลเข้ม', labelEn: 'Deep Espresso' },
  { id: 'sapphire', hex: '#2B6CB0', labelTh: 'ฟ้าแซฟไฟร์', labelEn: 'Sapphire Blue' },
  { id: 'emerald', hex: '#1B8A6B', labelTh: 'เขียวมรกต', labelEn: 'Emerald Mint' },
  { id: 'amber', hex: '#B97832', labelTh: 'น้ำผึ้งอำพัน', labelEn: 'Golden Amber' },
  { id: 'violet', hex: '#7657B8', labelTh: 'ม่วงอเมทิสต์', labelEn: 'Amethyst Violet' },
  { id: 'rose', hex: '#C4537A', labelTh: 'ชมพูทับทิม', labelEn: 'Ruby Rose' },
];

export const SKIN_TONE_SWATCHES = [
  { id: 'fair', hex: '#F9D8C0', labelTh: 'ผิวสว่างอมชมพู', labelEn: 'Fair Peach' },
  { id: 'warm', hex: '#F2C19B', labelTh: 'ผิวขาวเหลือง', labelEn: 'Warm Ivory' },
  { id: 'honey', hex: '#DF9F70', labelTh: 'ผิวน้ำผึ้ง', labelEn: 'Golden Honey' },
  { id: 'caramel', hex: '#B9784E', labelTh: 'ผิวคาราเมล', labelEn: 'Warm Caramel' },
  { id: 'cocoa', hex: '#8A5438', labelTh: 'ผิวโกโก้', labelEn: 'Rich Cocoa' },
  { id: 'deep', hex: '#633B27', labelTh: 'ผิวเข้มอบอุ่น', labelEn: 'Deep Umber' },
];

export const GENDER_IDENTITY_OPTIONS: {
  id: GenderIdentityId;
  labelTh: string;
  labelEn: string;
  subTh: string;
  subEn: string;
  icon: string;
  defaultPronoun: PronounId;
  presetPatch: Partial<CharacterAppearance>;
}[] = [
  {
    id: 'male',
    labelTh: 'ผู้ชาย (Male)',
    labelEn: 'Male',
    subTh: 'สไตล์เท่ คล่องแคล่ว',
    subEn: 'Sharp & sporty style',
    icon: 'male',
    defaultPronoun: 'he',
    presetPatch: {
      genderIdentity: 'male',
      pronouns: 'he',
      hairStyle: 'short-fade',
      hairLength: 35,
      bodyType: 'athletic',
      eyeStyle: 'almond',
      eyebrowStyle: 'bold',
      mouthStyle: 'smirk',
      cheekStyle: 'none',
      eyelashes: false,
      outfitStyle: 'explorer',
      outfitColor: '#5799D2',
    },
  },
  {
    id: 'female',
    labelTh: 'ผู้หญิง (Female)',
    labelEn: 'Female',
    subTh: 'สไตล์สดใส อ่อนโยน',
    subEn: 'Bright & charming look',
    icon: 'female',
    defaultPronoun: 'she',
    presetPatch: {
      genderIdentity: 'female',
      pronouns: 'she',
      hairStyle: 'wavy',
      hairLength: 75,
      bodyType: 'balanced',
      eyeStyle: 'sparkle',
      eyebrowStyle: 'soft',
      mouthStyle: 'smile',
      cheekStyle: 'blush',
      eyelashes: true,
      outfitStyle: 'academy',
      outfitColor: '#F09B9D',
    },
  },
  {
    id: 'lgbtq',
    labelTh: 'LGBTQ+ / ไร้กรอบเพศ',
    labelEn: 'LGBTQ+ / Non-Binary',
    subTh: 'อิสระทุกสไตล์ & Pride',
    subEn: 'Expressive & Pride ready',
    icon: 'diversity_1',
    defaultPronoun: 'they',
    presetPatch: {
      genderIdentity: 'lgbtq',
      pronouns: 'they',
      hairStyle: 'wolf-cut',
      hairLength: 68,
      bodyType: 'balanced',
      eyeStyle: 'sparkle',
      eyebrowStyle: 'curved',
      mouthStyle: 'cat',
      cheekStyle: 'blush',
      eyelashes: true,
      outfitStyle: 'pride-hoodie',
      outfitColor: '#7666B3',
      accessory: 'pride-scarf',
    },
  },
];

export const PRONOUN_OPTIONS: { id: PronounId; labelTh: string; labelEn: string }[] = [
  { id: 'he', labelTh: 'He / Him (เขาชาย)', labelEn: 'He / Him' },
  { id: 'she', labelTh: 'She / Her (เธอหญิง)', labelEn: 'She / Her' },
  { id: 'they', labelTh: 'They / Them (อิสระ)', labelEn: 'They / Them' },
  { id: 'any', labelTh: 'Any / All (ได้ทั้งหมด)', labelEn: 'Any Pronouns' },
];

export const HAIR_OPTIONS: { id: HairStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'short-fade', labelTh: 'สั้นเท่ (Short Fade)', labelEn: 'Short Fade', icon: 'face' },
  { id: 'wolf-cut', labelTh: 'วูล์ฟคัท (Wolf Cut)', labelEn: 'Fluffy Wolf', icon: 'face_5' },
  { id: 'bob', labelTh: 'บ๊อบสั้นลอน', labelEn: 'Wavy Bob', icon: 'face_3' },
  { id: 'wavy', labelTh: 'ลอนยาวพริ้ว', labelEn: 'Long Waves', icon: 'face_6' },
  { id: 'twintails', labelTh: 'มัดแกละคู่', labelEn: 'Twin Tails', icon: 'face_4' },
  { id: 'ponytail', labelTh: 'หางม้าสูง', labelEn: 'High Ponytail', icon: 'face_2' },
  { id: 'bun', labelTh: 'มัดดังโงะ (Bun)', labelEn: 'Top Bun', icon: 'mood' },
];

export const EYE_OPTIONS: { id: EyeStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'round', labelTh: 'ตากลมโตสดใส', labelEn: 'Bright Round', icon: 'visibility' },
  { id: 'sparkle', labelTh: 'ตาประกายอนิเมะ', labelEn: 'Anime Sparkle', icon: 'auto_awesome' },
  { id: 'almond', labelTh: 'ตาเรียวคมเท่', labelEn: 'Sharp Almond', icon: 'remove_red_eye' },
  { id: 'crescent', labelTh: 'ตายิ้มพระจันทร์เสี้ยว', labelEn: 'Happy Crescent', icon: 'sentiment_satisfied' },
  { id: 'wink', labelTh: 'ขยิบตาขี้เล่น (Wink)', labelEn: 'Playful Wink', icon: 'mood' },
];

export const EYEBROW_OPTIONS: {
  id: EyebrowStyleId;
  labelTh: string;
  labelEn: string;
  icon: string;
}[] = [
  { id: 'soft', labelTh: 'คิ้วธรรมชาติละมุน', labelEn: 'Soft Natural', icon: 'horizontal_rule' },
  { id: 'arch', labelTh: 'คิ้วโก่งคมสวย', labelEn: 'Sleek Arch', icon: 'trending_up' },
  { id: 'bold', labelTh: 'คิ้วเข้มมั่นใจ', labelEn: 'Bold Expressive', icon: 'drag_handle' },
  { id: 'curved', labelTh: 'คิ้วโค้งอ่อนโยน', labelEn: 'Gentle Curve', icon: 'gesture' },
];

export const MOUTH_OPTIONS: { id: MouthStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'smile', labelTh: 'ยิ้มอบอุ่น', labelEn: 'Warm Smile', icon: 'sentiment_satisfied' },
  { id: 'grin', labelTh: 'ยิ้มกว้างร่าเริง', labelEn: 'Cheerful Grin', icon: 'sentiment_very_satisfied' },
  { id: 'cat', labelTh: 'ปากแมวน่ารัก (:3)', labelEn: 'Cute Cat (:3)', icon: 'pets' },
  { id: 'smirk', labelTh: 'ยิ้มมุมปากเท่ๆ', labelEn: 'Cool Smirk', icon: 'sentiment_calm' },
  { id: 'curious', labelTh: 'ปากตัวโอสงสัย', labelEn: 'Curious O', icon: 'record_voice_over' },
];

export const CHEEK_OPTIONS: { id: CheekStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'blush', labelTh: 'แก้มอมชมพู', labelEn: 'Rosy Blush', icon: 'favorite' },
  { id: 'freckles', labelTh: 'กระน่ารัก + แก้มใส', labelEn: 'Cute Freckles', icon: 'grain' },
  { id: 'none', labelTh: 'ผิวใสธรรมชาติ', labelEn: 'Clean Natural', icon: 'face' },
];

export const BODY_OPTIONS: { id: BodyTypeId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'balanced', labelTh: 'สมส่วน (Balanced)', labelEn: 'Balanced', icon: 'accessibility_new' },
  { id: 'athletic', labelTh: 'คล่องแคล่ว (Athletic)', labelEn: 'Athletic', icon: 'directions_run' },
  { id: 'compact', labelTh: 'กะทัดรัด (Compact)', labelEn: 'Compact', icon: 'child_care' },
  { id: 'tall', labelTh: 'สูงโปร่ง (Tall)', labelEn: 'Tall Explorer', icon: 'hiking' },
];

export const FACE_OPTIONS: { id: FaceExpressionId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'smile', labelTh: 'ยิ้มอบอุ่น', labelEn: 'Warm Smile', icon: 'sentiment_satisfied' },
  { id: 'cheerful', labelTh: 'ร่าเริงสดใส', labelEn: 'Cheerful Grin', icon: 'sentiment_very_satisfied' },
  { id: 'curious', labelTh: 'อยากรู้อยากเห็น', labelEn: 'Curious Eyes', icon: 'psychology' },
  { id: 'cool', labelTh: 'มั่นใจ (Cool)', labelEn: 'Confident', icon: 'mood' },
];

export const OUTFIT_OPTIONS: {
  id: OutfitStyleId;
  labelTh: string;
  labelEn: string;
  icon: string;
  shopId?: string;
}[] = [
  { id: 'explorer', labelTh: 'ชุดนักสำรวจ', labelEn: 'Explorer Jacket', icon: 'explore' },
  { id: 'academy', labelTh: 'ชุดนักเรียน Academy', labelEn: 'Academy Blazer', icon: 'school' },
  { id: 'casual', labelTh: 'เสื้อฮู้ดสบายๆ', labelEn: 'Cozy Hoodie', icon: 'checkroom' },
  { id: 'adventurer', labelTh: 'เสื้อคลุมผจญภัย', labelEn: 'Traveler Vest', icon: 'backpack' },
  { id: 'pride-hoodie', labelTh: 'ฮู้ดสีรุ้ง Pride', labelEn: 'Rainbow Pride Hoodie', icon: 'diversity_1' },
  { id: 'chef', labelTh: 'ชุดบาริสต้า / เชฟ', labelEn: 'Café Apron', icon: 'restaurant', shopId: 'outfit:chef' },
  { id: 'doctor', labelTh: 'เสื้อกาวน์คุณหมอ', labelEn: 'Clinic Coat', icon: 'medical_services', shopId: 'outfit:doctor' },
  { id: 'stationmaster', labelTh: 'ชุดนายสถานี', labelEn: 'Station Coat', icon: 'train', shopId: 'outfit:stationmaster' },
  { id: 'streetwear', labelTh: 'สตรีทแจ็กเก็ต', labelEn: 'Town Streetwear', icon: 'styler', shopId: 'outfit:streetwear' },
];

export const SHOE_OPTIONS: { id: ShoeStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'sneakers', labelTh: 'ผ้าใบสปอร์ต', labelEn: 'Sport Sneakers', icon: 'steps' },
  { id: 'boots', labelTh: 'บูทเดินป่า', labelEn: 'Trail Boots', icon: 'hiking' },
  { id: 'loafers', labelTh: 'รองเท้านักเรียน', labelEn: 'Campus Loafers', icon: 'footprint' },
  { id: 'sandals', labelTh: 'รองเท้าลำลอง', labelEn: 'Breezy Sandals', icon: 'beach_access' },
];

export const ACCESSORY_OPTIONS: {
  id: AccessoryId;
  labelTh: string;
  labelEn: string;
  icon: string;
  shopId?: string;
}[] = [
  { id: 'none', labelTh: 'ไม่ใส่เครื่องประดับ', labelEn: 'None', icon: 'block' },
  { id: 'pride-scarf', labelTh: 'ผ้าพันคอ Pride', labelEn: 'Rainbow Scarf', icon: 'diversity_1' },
  { id: 'earrings', labelTh: 'ต่างหูห่วงทอง', labelEn: 'Gold Earrings', icon: 'stars' },
  { id: 'glasses', labelTh: 'แว่นตากลม', labelEn: 'Round Glasses', icon: 'eyeglasses' },
  { id: 'backpack', labelTh: 'เป้สะพายหลัง', labelEn: 'Quest Backpack', icon: 'backpack' },
  { id: 'cap', labelTh: 'หมวกนักสำรวจ', labelEn: 'Explorer Cap', icon: 'redeem' },
  { id: 'headphones', labelTh: 'หูฟังฝึกภาษา', labelEn: 'Studio Headphones', icon: 'headphones', shopId: 'accessory:headphones' },
  { id: 'sunglasses', labelTh: 'แว่นกันแดดซันนี่', labelEn: 'Sunny Shades', icon: 'wb_sunny', shopId: 'accessory:sunglasses' },
  { id: 'beret', labelTh: 'หมวกเบเรต์ศิลปิน', labelEn: 'Artist Beret', icon: 'palette', shopId: 'accessory:beret' },
  { id: 'satchel', labelTh: 'กระเป๋าสะพายข้าง', labelEn: 'Market Satchel', icon: 'shopping_bag', shopId: 'accessory:satchel' },
  { id: 'crown', labelTh: 'มงกุฎเจ้าชาย/เจ้าหญิง', labelEn: 'Royal Crown', icon: 'crown', shopId: 'accessory:crown' },
];

export const POSE_OPTIONS: {
  id: AvatarPoseId;
  labelTh: string;
  labelEn: string;
  icon: string;
  shopId?: string;
}[] = [
  { id: 'wave', labelTh: 'ทักทาย (Wave)', labelEn: 'Wave', icon: 'waving_hand' },
  { id: 'cheer', labelTh: 'ดีใจ (Cheer)', labelEn: 'Cheer', icon: 'celebration' },
  { id: 'idle', labelTh: 'ยืนพัก (Idle)', labelEn: 'Idle', icon: 'accessibility_new' },
  { id: 'dance', labelTh: 'เต้นจังหวะ (Groove)', labelEn: 'Town Groove', icon: 'music_note', shopId: 'pose:dance' },
  { id: 'salute', labelTh: 'พร้อมลุย (Salute)', labelEn: 'Explorer Salute', icon: 'military_tech', shopId: 'pose:salute' },
];

export const STARTER_UNLOCKED_ITEMS: string[] = [
  'outfit:explorer',
  'outfit:academy',
  'outfit:casual',
  'outfit:adventurer',
  'outfit:pride-hoodie',
  'accessory:none',
  'accessory:pride-scarf',
  'accessory:earrings',
  'accessory:glasses',
  'accessory:backpack',
  'accessory:cap',
  'pose:idle',
  'pose:wave',
  'pose:cheer',
];

export const SHOP_ITEMS: ShopItemDefinition[] = [
  {
    id: 'outfit:chef',
    category: 'outfit',
    itemKey: 'chef',
    nameTh: 'ชุดบาริสต้าและเชฟ Cozy',
    nameEn: 'Cozy Café Apron',
    descTh: 'ผ้ากันเปื้อนสีอุ่นพร้อมเนคไทสไตล์ร้านกาแฟและตลาดสด',
    descEn: 'Warm apron outfit tailored for Cozy Café & Fresh Market.',
    price: 120,
    icon: 'restaurant',
    accentColor: '#65BEA2',
  },
  {
    id: 'outfit:stationmaster',
    category: 'outfit',
    itemKey: 'stationmaster',
    nameTh: 'ชุดนายสถานีรถไฟ',
    nameEn: 'Station Master Coat',
    descTh: 'เสื้อคลุมกระดุมทองสไตล์คลาสสิกประจำสถานี Lingua Station',
    descEn: 'Classic brass-buttoned coat inspired by Lingua Station.',
    price: 180,
    icon: 'train',
    accentColor: '#263448',
  },
  {
    id: 'outfit:doctor',
    category: 'outfit',
    itemKey: 'doctor',
    nameTh: 'เสื้อกาวน์คุณหมอใจดี',
    nameEn: 'Care Clinic Coat',
    descTh: 'ชุดกาวน์สีขาวสะอาดพร้อมป้ายประจำตัว Care Clinic',
    descEn: 'Crisp white clinic coat with Care Clinic emblem.',
    price: 220,
    icon: 'medical_services',
    accentColor: '#5799D2',
  },
  {
    id: 'outfit:streetwear',
    category: 'outfit',
    itemKey: 'streetwear',
    nameTh: 'สตรีทแจ็กเก็ต Lingua',
    nameEn: 'Lingua Street Jacket',
    descTh: 'แจ็กเก็ตทูโทนสุดเท่สำหรับเดินสำรวจเมืองยามค่ำคืน',
    descEn: 'Modern two-tone jacket built for evening town strolls.',
    price: 280,
    icon: 'styler',
    accentColor: '#7666B3',
  },
  {
    id: 'accessory:headphones',
    category: 'accessory',
    itemKey: 'headphones',
    nameTh: 'หูฟังฝึกฟัง Easy Listen',
    nameEn: 'Easy-Listen Headphones',
    descTh: 'หูฟังครอบหูสีฟ้า-ทองคู่ใจนักฝึกฟังภาษาอังกฤษ',
    descEn: 'Over-ear sky-blue studio headphones for listening pros.',
    price: 100,
    icon: 'headphones',
  },
  {
    id: 'accessory:sunglasses',
    category: 'accessory',
    itemKey: 'sunglasses',
    nameTh: 'แว่นกันแดด Sunny Park',
    nameEn: 'Sunny Park Shades',
    descTh: 'แว่นกันแดดกรอบเข้มกันแสงแดดยามเดินเล่นในสวน',
    descEn: 'Cool dark sunglasses for bright sunny afternoons.',
    price: 140,
    icon: 'wb_sunny',
  },
  {
    id: 'accessory:beret',
    category: 'accessory',
    itemKey: 'beret',
    nameTh: 'หมวกเบเรต์ศิลปิน',
    nameEn: 'Academy Artist Beret',
    descTh: 'หมวกเบเรต์ผ้ากำมะหยี่สีม่วงพร้อมเข็มกลัดทอง',
    descEn: 'Velvet story-purple beret topped with a gold badge.',
    price: 160,
    icon: 'palette',
  },
  {
    id: 'accessory:satchel',
    category: 'accessory',
    itemKey: 'satchel',
    nameTh: 'กระเป๋าจ่ายตลาดแคนวาส',
    nameEn: 'Fresh Market Satchel',
    descTh: 'กระเป๋าสะพายข้างใบกะทัดรัดสำหรับเก็บผลไม้และสมุดคำศัพท์',
    descEn: 'Compact side satchel for market goodies and wordbooks.',
    price: 150,
    icon: 'shopping_bag',
  },
  {
    id: 'accessory:crown',
    category: 'accessory',
    itemKey: 'crown',
    nameTh: 'มงกุฎทองนักผจญภัย',
    nameEn: 'Golden Star Crown',
    descTh: 'มงกุฎสีทองประดับอัญมณีสำหรับแฟชั่นสุดโดดเด่นในเมือง',
    descEn: 'Gleaming golden crown for standout Lingua Town fashion.',
    price: 320,
    icon: 'crown',
  },
  {
    id: 'pose:dance',
    category: 'pose',
    itemKey: 'dance',
    nameTh: 'ท่าเต้นจังหวะเมือง (Groove)',
    nameEn: 'Town Groove Dance',
    descTh: 'ท่าเต้นโยกตัวตามจังหวะสุดร่าเริงเมื่อยืนพักในเมือง',
    descEn: 'Lively rhythmic dance animation while idling in town.',
    price: 180,
    icon: 'music_note',
  },
  {
    id: 'pose:salute',
    category: 'pose',
    itemKey: 'salute',
    nameTh: 'ท่าพร้อมลุย (Explorer Salute)',
    nameEn: 'Explorer Salute',
    descTh: 'ท่ายกมือทำความเคารพสุดเท่ของนักผจญภัยผู้พิชิตบทเรียน',
    descEn: 'Crisp explorer salute for Lingua Town graduates.',
    price: 200,
    icon: 'military_tech',
  },
];

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  genderIdentity: 'female',
  pronouns: 'she',
  hairStyle: 'bob',
  hairColor: '#263448',
  hairLength: 65,
  bodyType: 'balanced',
  height: 100,
  faceExpression: 'smile',
  eyeStyle: 'sparkle',
  eyeColor: '#263448',
  eyebrowStyle: 'soft',
  mouthStyle: 'smile',
  cheekStyle: 'blush',
  eyelashes: true,
  skinTone: '#F2C19B',
  outfitStyle: 'explorer',
  outfitColor: '#5799D2',
  shoeStyle: 'sneakers',
  accessory: 'backpack',
  pose: 'idle',
};

export const DEFAULT_AUDIO_PREFERENCES: AudioPreferences = {
  rate: 0.85,
  accent: 'en-US',
  wordByWord: false,
  autoPlay: true,
};

export const DEFAULT_ATMOSPHERE: WorldAtmosphereSettings = {
  timeOfDay: 'morning',
  weather: 'clear',
};
