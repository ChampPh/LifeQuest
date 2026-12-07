import type {
  AccessoryId,
  AvatarPoseId,
  BodyTypeId,
  CharacterAppearance,
  FaceExpressionId,
  OutfitStyleId,
  ShoeStyleId,
  HairStyleId,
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
  { id: 'purple', hex: '#7666B3', labelTh: 'สีม่วงนิทาน', labelEn: 'Story Purple' },
  { id: 'navy', hex: '#263448', labelTh: 'สีกรมท่าเข้ม', labelEn: 'Dark Navy' },
];

export const SKIN_TONE_SWATCHES = [
  { id: 'fair', hex: '#F9D8C0', labelTh: 'ผิวสว่างอมชมพู', labelEn: 'Fair Peach' },
  { id: 'warm', hex: '#F2C19B', labelTh: 'ผิวขาวเหลือง', labelEn: 'Warm Ivory' },
  { id: 'honey', hex: '#DF9F70', labelTh: 'ผิวน้ำผึ้ง', labelEn: 'Golden Honey' },
  { id: 'caramel', hex: '#B9784E', labelTh: 'ผิวคาราเมล', labelEn: 'Warm Caramel' },
  { id: 'cocoa', hex: '#8A5438', labelTh: 'ผิวโกโก้', labelEn: 'Rich Cocoa' },
  { id: 'deep', hex: '#633B27', labelTh: 'ผิวเข้มอบอุ่น', labelEn: 'Deep Umber' },
];

export const HAIR_OPTIONS: { id: HairStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'bob', labelTh: 'บ๊อบสั้นลอน', labelEn: 'Wavy Bob', icon: 'face_3' },
  { id: 'wavy', labelTh: 'ผมหยักศกสั้น', labelEn: 'Short Waves', icon: 'face_6' },
  { id: 'twintails', labelTh: 'มัดแกละคู่', labelEn: 'Twin Tails', icon: 'face_4' },
  { id: 'ponytail', labelTh: 'หางม้าสูง', labelEn: 'High Ponytail', icon: 'face_2' },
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

export const OUTFIT_OPTIONS: { id: OutfitStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'explorer', labelTh: 'ชุดนักสำรวจ', labelEn: 'Explorer Jacket', icon: 'explore' },
  { id: 'academy', labelTh: 'ชุดนักเรียน Academy', labelEn: 'Academy Blazer', icon: 'school' },
  { id: 'casual', labelTh: 'เสื้อฮู้ดสบายๆ', labelEn: 'Cozy Hoodie', icon: 'checkroom' },
  { id: 'adventurer', labelTh: 'เสื้อคลุมผจญภัย', labelEn: 'Traveler Vest', icon: 'backpack' },
];

export const SHOE_OPTIONS: { id: ShoeStyleId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'sneakers', labelTh: 'ผ้าใบสปอร์ต', labelEn: 'Sport Sneakers', icon: 'steps' },
  { id: 'boots', labelTh: 'บูทเดินป่า', labelEn: 'Trail Boots', icon: 'hiking' },
  { id: 'loafers', labelTh: 'รองเท้านักเรียน', labelEn: 'Campus Loafers', icon: 'footprint' },
  { id: 'sandals', labelTh: 'รองเท้าลำลอง', labelEn: 'Breezy Sandals', icon: 'beach_access' },
];

export const ACCESSORY_OPTIONS: { id: AccessoryId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'none', labelTh: 'ไม่ใส่เครื่องประดับ', labelEn: 'None', icon: 'block' },
  { id: 'glasses', labelTh: 'แว่นตากลม', labelEn: 'Round Glasses', icon: 'eyeglasses' },
  { id: 'backpack', labelTh: 'เป้สะพายหลัง', labelEn: 'Quest Backpack', icon: 'backpack' },
  { id: 'cap', labelTh: 'หมวกนักสำรวจ', labelEn: 'Explorer Cap', icon: 'redeem' },
];

export const POSE_OPTIONS: { id: AvatarPoseId; labelTh: string; labelEn: string; icon: string }[] = [
  { id: 'wave', labelTh: 'ทักทาย (Wave)', labelEn: 'Wave', icon: 'waving_hand' },
  { id: 'cheer', labelTh: 'ดีใจ (Cheer)', labelEn: 'Cheer', icon: 'celebration' },
  { id: 'idle', labelTh: 'ยืนพัก (Idle)', labelEn: 'Idle', icon: 'accessibility_new' },
];

export const DEFAULT_APPEARANCE: CharacterAppearance = {
  hairStyle: 'bob',
  hairColor: '#263448',
  hairLength: 65,
  bodyType: 'balanced',
  height: 100,
  faceExpression: 'smile',
  skinTone: '#F2C19B',
  outfitStyle: 'explorer',
  outfitColor: '#5799D2',
  shoeStyle: 'sneakers',
  accessory: 'backpack',
  pose: 'idle',
};
